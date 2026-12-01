// POST /functions/v1/paystack-init
// Starts a payment for a REAL stylist service. The browser sends only a service id,
// service type, date, time, address and notes. Everything else (price, stylist,
// duration, fee) is read from the database here, never trusted from the browser.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { allowedOrigins, corsHeaders, json } from '../_shared/cors.ts'
import {
  DATE_RE,
  DEFAULT_PLATFORM_FEE,
  lagosTimestamp,
  overlaps,
  TIME_RE,
  toMinutes,
  UUID_RE,
  withinWorkingHours,
} from '../_shared/catalog.ts'
import { paystackRequest } from '../_shared/paystack.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405)

  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!secret || !supabaseUrl || !anonKey || !serviceKey) {
    console.error('paystack-init: missing environment configuration')
    return json(req, { error: 'Payments are not configured yet.' }, 500)
  }

  // 1. Who is paying?
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: userData } = await userClient.auth.getUser()
  const user = userData?.user
  if (!user || !user.email) return json(req, { error: 'Please sign in to pay.' }, 401)

  // 2. Validate input
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json(req, { error: 'Invalid request.' }, 400)
  }
  const serviceId = String(body.serviceId ?? '')
  const serviceType = body.serviceType
  const date = String(body.date ?? '')
  const time = String(body.time ?? '')
  const address = String(body.address ?? '').trim().slice(0, 300)
  const notes = String(body.notes ?? '').trim().slice(0, 500)

  if (!UUID_RE.test(serviceId)) return json(req, { error: 'Unknown service.' }, 400)
  if (serviceType !== 'salon' && serviceType !== 'home') return json(req, { error: 'Invalid service type.' }, 400)
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) return json(req, { error: 'Invalid date.' }, 400)
  if (!TIME_RE.test(time)) return json(req, { error: 'Invalid time slot.' }, 400)
  if (serviceType === 'home' && !address) return json(req, { error: 'Please add your address for a home service.' }, 400)
  // at least one hour from now (Lagos time)
  if (lagosTimestamp(date, time) < Date.now() + 60 * 60 * 1000) {
    return json(req, { error: 'Please choose a time at least an hour from now.' }, 400)
  }

  // 3. Load the service + stylist from the database
  const admin = createClient(supabaseUrl, serviceKey)
  const { data: service } = await admin
    .from('services')
    .select('id, stylist_id, name, price, duration_minutes, service_type, is_active')
    .eq('id', serviceId)
    .maybeSingle()
  if (!service || !service.is_active) return json(req, { error: 'This service is no longer available.' }, 404)

  const { data: stylist } = await admin
    .from('stylists')
    .select('id, user_id, business_name, working_hours, offers_home_service, offers_salon_service, is_verified, is_active, is_suspended')
    .eq('id', service.stylist_id)
    .maybeSingle()
  if (!stylist || !stylist.is_verified || !stylist.is_active || stylist.is_suspended) {
    return json(req, { error: 'This stylist is not taking bookings right now.' }, 404)
  }
  if (stylist.user_id === user.id) return json(req, { error: "You can't book your own service." }, 400)

  if (service.service_type !== 'both' && service.service_type !== serviceType) {
    return json(req, { error: `This service is only offered as ${service.service_type === 'home' ? 'a home visit' : 'a salon visit'}.` }, 400)
  }
  if (serviceType === 'home' && !stylist.offers_home_service) return json(req, { error: 'This stylist does not offer home visits.' }, 400)
  if (serviceType === 'salon' && !stylist.offers_salon_service) return json(req, { error: 'This stylist does not take salon visits.' }, 400)

  if (!withinWorkingHours(stylist.working_hours, date, time)) {
    return json(req, { error: 'The stylist is not available at that time. Please pick another slot.' }, 400)
  }

  // 4. Is the slot free?
  const { data: taken } = await admin
    .from('bookings')
    .select('booking_time, duration_minutes')
    .eq('stylist_id', stylist.id)
    .eq('booking_date', date)
    .in('status', ['pending', 'confirmed', 'in_progress'])
  const start = toMinutes(time)
  if ((taken ?? []).some((b: { booking_time: string; duration_minutes: number }) =>
    overlaps(start, service.duration_minutes, toMinutes(b.booking_time), b.duration_minutes))) {
    return json(req, { error: 'That time was just taken. Please choose another slot.' }, 409)
  }

  // 5. Price is decided by the server
  const { data: feeRow } = await admin.from('platform_settings').select('value').eq('key', 'platform_fee').maybeSingle()
  const feeValue = Number(feeRow?.value)
  const platformFee = Number.isFinite(feeValue) && feeValue >= 0 && feeValue <= 100000 ? Math.round(feeValue) : DEFAULT_PLATFORM_FEE
  const subtotal = Math.round(Number(service.price))
  const total = subtotal + platformFee
  const amountKobo = total * 100
  const reference = `GB-${crypto.randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`

  const origins = allowedOrigins()
  const reqOrigin = (req.headers.get('origin') ?? '').replace(/\/$/, '')
  const base = origins.includes(reqOrigin) ? reqOrigin : origins[0]
  if (!base) {
    console.error('paystack-init: ALLOWED_ORIGINS is not set')
    return json(req, { error: 'Payments are not configured yet.' }, 500)
  }

  const booking = {
    stylist_id: stylist.id,
    stylist_name: stylist.business_name,
    service_id: service.id,
    service_name: service.name,
    service_type: serviceType,
    date,
    time,
    duration_minutes: service.duration_minutes,
    address: address || null,
    notes: notes || null,
    subtotal,
    platform_fee: platformFee,
  }

  // 6. Record the pending payment first, then call Paystack
  const { error: insertError } = await admin.from('payments').insert({
    user_id: user.id,
    amount: total,
    currency: 'NGN',
    type: 'booking_payment',
    status: 'pending',
    gateway: 'paystack',
    reference,
    metadata: { booking },
  })
  if (insertError) {
    console.error('paystack-init: insert failed', insertError.message)
    return json(req, { error: 'Could not start the payment. Please try again.' }, 500)
  }

  const init = await paystackRequest('/transaction/initialize', secret, {
    method: 'POST',
    body: JSON.stringify({
      email: user.email,
      amount: amountKobo,
      currency: 'NGN',
      reference,
      callback_url: `${base}/payment/callback`,
      channels: ['card', 'bank', 'ussd', 'bank_transfer'],
      metadata: {
        user_id: user.id,
        service: service.name,
        booking_date: date,
        booking_time: time,
        custom_fields: [
          { display_name: 'Service', variable_name: 'service', value: service.name },
          { display_name: 'Stylist', variable_name: 'stylist', value: stylist.business_name },
          { display_name: 'Appointment', variable_name: 'appointment', value: `${date} ${time}` },
        ],
      },
    }),
  })

  if (!init.ok || !init.body?.status || !init.body?.data?.authorization_url) {
    console.error('paystack-init: initialize failed', init.status, init.body?.message)
    await admin.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('reference', reference)
    return json(req, { error: 'The payment provider could not start the payment. Please try again.' }, 502)
  }

  return json(req, {
    reference,
    authorization_url: init.body.data.authorization_url,
    access_code: init.body.data.access_code,
    amount: total,
    currency: 'NGN',
  })
})
