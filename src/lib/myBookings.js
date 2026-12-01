import { supabase } from './supabase'

/**
 * The signed-in customer's bookings, newest first, each with the stylist's
 * business name, name and photo attached.
 */
export async function fetchMyBookings(userId) {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, stylists(id, business_name, user_id, city)')
    .eq('customer_id', userId)
    .order('booking_date', { ascending: false })
    .order('booking_time', { ascending: false })
  if (error) throw error
  const rows = data || []
  const ids = [...new Set(rows.map((b) => b.stylists?.user_id).filter(Boolean))]
  let people = {}
  if (ids.length) {
    const { data: profs } = await supabase.from('public_profiles').select('id, full_name, avatar_url').in('id', ids)
    people = Object.fromEntries((profs || []).map((p) => [p.id, p]))
  }
  return rows.map((b) => {
    const person = people[b.stylists?.user_id] || {}
    return {
      ...b,
      stylist_business: b.stylists?.business_name || 'Stylist',
      stylist_name: person.full_name || b.stylists?.business_name || 'Stylist',
      stylist_avatar: person.avatar_url || null,
      stylist_user_id: b.stylists?.user_id || null,
    }
  })
}

export const isUpcoming = (b) => ['pending', 'confirmed', 'in_progress'].includes(b.status)
export const totalPaid = (b) => Number(b.amount || 0) + Number(b.platform_fee || 0)

export function timeLabel(t) {
  const [h, m] = String(t || '00:00').split(':').map(Number)
  const d = new Date(2000, 0, 1, h, m)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function refundMessage(refund) {
  if (refund === 'initiated') return 'Booking cancelled. Refund started, banks can take 5-10 working days.'
  if (refund === 'failed') return 'Cancelled. We could not refund automatically, our team will follow up.'
  return 'Booking cancelled (no refund within 24h).'
}
