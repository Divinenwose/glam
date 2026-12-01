// Who may change a booking, and what happens to the money. Pure logic so it can be unit tested.
export type BookingAction = 'confirm' | 'decline' | 'complete' | 'cancel'

export interface DecideInput {
  action: BookingAction
  status: string
  isCustomerOwner: boolean
  isStylistOwner: boolean
  isAdmin: boolean
  startMs: number // appointment start (epoch ms)
  nowMs: number
}

export type Decision =
  | { ok: true; newStatus: 'confirmed' | 'cancelled' | 'completed'; refund: boolean }
  | { ok: false; error: string; code: number }

const HOURS_24 = 24 * 60 * 60 * 1000

export function decide(i: DecideInput): Decision {
  const fail = (error: string, code = 400): Decision => ({ ok: false, error, code })
  if (!i.isCustomerOwner && !i.isStylistOwner && !i.isAdmin) return fail('Booking not found.', 404)

  switch (i.action) {
    case 'confirm':
      if (!i.isStylistOwner) return fail('Only the stylist can confirm a booking.', 403)
      if (i.status !== 'pending') return fail('This booking is not waiting for confirmation.', 409)
      return { ok: true, newStatus: 'confirmed', refund: false }

    case 'decline':
      if (!i.isStylistOwner && !i.isAdmin) return fail('Only the stylist can decline a booking.', 403)
      if (i.status !== 'pending') return fail('This booking is not waiting for confirmation.', 409)
      return { ok: true, newStatus: 'cancelled', refund: true }

    case 'complete':
      if (!i.isStylistOwner) return fail('Only the stylist can mark a booking as completed.', 403)
      if (i.status !== 'confirmed' && i.status !== 'in_progress') return fail('Only confirmed bookings can be completed.', 409)
      if (i.nowMs < i.startMs) return fail('You can mark this completed once the appointment has started.', 409)
      return { ok: true, newStatus: 'completed', refund: false }

    case 'cancel': {
      const live = ['pending', 'confirmed', 'in_progress']
      if (!live.includes(i.status)) return fail('This booking can no longer be cancelled.', 409)
      // Stylist or admin cancelling: the customer always gets everything back.
      if (i.isStylistOwner || i.isAdmin) return { ok: true, newStatus: 'cancelled', refund: true }
      // Customer cancelling
      if (i.status === 'in_progress') return fail('This appointment is already in progress.', 409)
      if (i.status === 'pending') return { ok: true, newStatus: 'cancelled', refund: true }
      return { ok: true, newStatus: 'cancelled', refund: i.startMs - i.nowMs >= HOURS_24 }
    }

    default:
      return fail('Unknown action.')
  }
}
