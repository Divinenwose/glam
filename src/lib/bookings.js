import { supabase } from './supabase'

async function friendly(error, fallback) {
  try {
    const body = await error?.context?.json?.()
    if (body?.error) return body.error
  } catch { /* ignore */ }
  if (error?.name === 'FunctionsFetchError') return 'Could not reach the server. Check your connection and try again.'
  return fallback
}

/**
 * Change a booking. The server enforces who may do what:
 *  - stylist: 'confirm' | 'decline' (refunds) | 'complete' (after the appointment starts) | 'cancel' (refunds)
 *  - customer: 'cancel' (full refund if pending or 24h+ ahead, otherwise no refund)
 *  - admin: 'cancel'
 * Resolves { ok, status, refund: 'none' | 'initiated' | 'failed' }.
 */
export async function bookingAction(bookingId, action, reason = '') {
  const { data, error } = await supabase.functions.invoke('booking-action', { body: { bookingId, action, reason } })
  if (error) throw new Error(await friendly(error, 'Could not update the booking. Please try again.'))
  return data
}

export const BOOKING_STATUS = {
  pending: { label: 'Awaiting confirmation', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  in_progress: { label: 'In progress', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'error' },
  refunded: { label: 'Refunded', tone: 'neutral' },
}

/** "2026-12-02" + "10:00:00" -> Date in the viewer's timezone (stylists work in Lagos time, UTC+1). */
export function bookingStart(booking) {
  return new Date(`${booking.booking_date}T${String(booking.booking_time).slice(0, 5)}:00+01:00`)
}
