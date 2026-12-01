// POST /functions/v1/booking-action  { bookingId, action: 'confirm'|'decline'|'complete'|'cancel', reason? }
// The ONLY way a booking changes state. The rules (who may do what, and refunds) are
// enforced here, not in the browser.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'
import { UUID_RE, lagosTimestamp } from '../_shared/catalog.ts'
import { decide, type BookingAction } from '../_shared/booking_rules.ts'
import { refundPayment } from '../_shared/paystack.ts'

const ACTIONS = new Set(['confirm', 'decline', 'complete', 'cancel'])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405)

  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!secret || !supabaseUrl || !anonKey || !serviceKey) {
    return json(req, { error: 'The service is not configured yet.' }, 500)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: userData } = await userClient.auth.getUser()
  const user = userData?.user
  if (!user) return json(req, { error: 'Please sign in.' }, 401)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json(req, { error: 'Invalid request.' }, 400)
  }
  const bookingId = String(body.bookingId ?? '')
  const action = String(body.action ?? '')
  const reason = String(body.reason ?? '').trim().slice(0, 300)
  if (!UUID_RE.test(bookingId) || !ACTIONS.has(action)) return json(req, { error: 'Invalid request.' }, 400)

  const admin = createClient(supabaseUrl, serviceKey)

  const { data: booking } = await admin
    .from('bookings')
    .select('id, customer_id, stylist_id, status, booking_date, booking_time, payment_reference')
    .eq('id', bookingId)
    .maybeSingle()
  if (!booking) return json(req, { error: 'Booking not found.' }, 404)

  const [{ data: stylist }, { data: me }] = await Promise.all([
    admin.from('stylists').select('user_id').eq('id', booking.stylist_id).maybeSingle(),
    admin.from('profiles').select('role').eq('id', user.id).maybeSingle(),
  ])

  const decision = decide({
    action: action as BookingAction,
    status: booking.status,
    isCustomerOwner: booking.customer_id === user.id,
    isStylistOwner: stylist?.user_id === user.id,
    isAdmin: me?.role === 'admin',
    startMs: lagosTimestamp(booking.booking_date, String(booking.booking_time).slice(0, 5)),
    nowMs: Date.now(),
  })
  if (!decision.ok) return json(req, { error: decision.error }, decision.code)

  // Change the status only if nobody else changed it in the meantime
  const patch: Record<string, unknown> = { status: decision.newStatus }
  if (decision.newStatus === 'cancelled') {
    patch.cancel_reason = reason || null
    patch.cancelled_by = user.id
  }
  if (decision.newStatus === 'completed') patch.completed_at = new Date().toISOString()

  const { data: updated, error: updErr } = await admin
    .from('bookings')
    .update(patch)
    .eq('id', bookingId)
    .eq('status', booking.status)
    .select('id')
    .maybeSingle()
  if (updErr) {
    console.error('booking-action: update failed', updErr.message)
    return json(req, { error: 'Could not update the booking. Please try again.' }, 500)
  }
  if (!updated) return json(req, { error: 'This booking was just changed. Please refresh.' }, 409)

  // Money back, if the rules say so
  let refund: 'none' | 'initiated' | 'failed' = 'none'
  if (decision.refund && booking.payment_reference) {
    const result = await refundPayment(admin, secret, booking.payment_reference, `booking_${action}`)
    refund = result.ok ? 'initiated' : 'failed'
    if (!result.ok) console.error('booking-action: refund failed', booking.id, result.message)
  }

  return json(req, { ok: true, status: decision.newStatus, refund })
})
