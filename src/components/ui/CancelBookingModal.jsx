import { useState } from 'react'
import toast from 'react-hot-toast'
import { Modal, Button, Textarea } from './Modal'
import { bookingAction, bookingStart } from '../../lib/bookings'
import { refundMessage } from '../../lib/myBookings'

/** Refund the customer gets if they cancel now: 'full' or 'none' (server makes the final call). */
export function refundPreview(booking) {
  if (booking.status === 'pending') return 'full'
  const hoursAhead = (bookingStart(booking).getTime() - Date.now()) / 3600000
  return hoursAhead >= 24 ? 'full' : 'none'
}

export function CancelBookingModal({ booking, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  if (!booking) return null
  const preview = refundPreview(booking)

  const confirm = async () => {
    setBusy(true)
    try {
      const res = await bookingAction(booking.id, 'cancel', reason)
      toast.success(refundMessage(res.refund), { duration: 6000 })
      onDone?.(res)
      onClose()
    } catch (err) {
      toast.error(err.message || 'Could not cancel the booking.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal isOpen={!!booking} onClose={busy ? () => {} : onClose} title="Cancel this booking?">
      <p className="text-neutral-300 mb-3">
        {booking.service_name || 'This booking'} with {booking.stylist_business || 'your stylist'}.
      </p>
      <div className={`rounded-lg p-3 text-sm mb-4 ${preview === 'full' ? 'bg-emerald-900/20 text-emerald-300' : 'bg-amber-900/20 text-amber-300'}`}>
        {preview === 'full'
          ? 'You will get a full refund to your original payment method.'
          : 'This appointment is less than 24 hours away, so it cannot be refunded.'}
        <span className="block text-neutral-400 mt-1">
          Rule: full refund if the stylist has not confirmed yet, or if you cancel more than 24 hours ahead.
        </span>
      </div>
      <Textarea
        label="Reason (optional)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={300}
        rows={3}
        placeholder="Let the stylist know why"
      />
      <div className="flex justify-end gap-3 mt-5">
        <Button variant="outline" onClick={onClose} disabled={busy}>Keep booking</Button>
        <Button variant="error" onClick={confirm} loading={busy}>Yes, cancel</Button>
      </div>
    </Modal>
  )
}
