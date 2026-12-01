import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { Clock, CheckCircle, XCircle, MessageSquare, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '../../../lib/supabase'
import { bookingAction, bookingStart } from '../../../lib/bookings'
import { useLiveQuery, unwrap } from '../../../hooks/useLiveQuery'
import { useAuth } from '../../../context/AuthContext'
import { Modal, Button, Card, EmptyState, LoadingSpinner, Textarea } from '../../../components/ui'

/** The signed-in stylist's own business row (created automatically at sign-up). */
export function useMyStylist() {
  const { user } = useAuth()
  const q = useLiveQuery(
    async () => unwrap(await supabase.from('stylists').select('*').eq('user_id', user.id).maybeSingle()),
    [user?.id],
    { enabled: !!user, realtime: [{ table: 'stylists', filter: `user_id=eq.${user?.id}` }] },
  )
  return { stylist: q.data, loading: q.loading, error: q.error, refetch: q.refetch }
}

/** Bookings of this stylist, newest first, each with `customer: { full_name, avatar_url }`. */
export async function loadBookings(stylistId) {
  const rows = unwrap(
    await supabase
      .from('bookings')
      .select('*')
      .eq('stylist_id', stylistId)
      .order('booking_date', { ascending: false })
      .order('booking_time', { ascending: false }),
  )
  const ids = [...new Set(rows.map((r) => r.customer_id))]
  const people = {}
  if (ids.length) {
    const { data } = await supabase.from('public_profiles').select('id, full_name, avatar_url').in('id', ids)
    ;(data || []).forEach((p) => { people[p.id] = p })
  }
  return rows.map((r) => ({ ...r, customer: people[r.customer_id] || { full_name: 'Customer', avatar_url: null } }))
}

export function useMyBookings(stylist) {
  return useLiveQuery(
    () => loadBookings(stylist.id),
    [stylist?.id],
    { enabled: !!stylist, realtime: [{ table: 'bookings', filter: `stylist_id=eq.${stylist?.id}` }], initial: [] },
  )
}

export function fmtTime(t) {
  if (!t) return ''
  const [h, m] = String(t).split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${suffix}`
}

export function fmtDay(dateStr, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-GB', opts)
}

export const STATUS_BADGE = {
  pending: { variant: 'warning', label: 'Awaiting your reply' },
  confirmed: { variant: 'success', label: 'Confirmed' },
  in_progress: { variant: 'primary', label: 'In progress' },
  completed: { variant: 'secondary', label: 'Completed' },
  cancelled: { variant: 'error', label: 'Cancelled' },
  refunded: { variant: 'error', label: 'Refunded' },
}

export function PageLoading() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  )
}

export function NoStylistProfile() {
  return (
    <Card>
      <EmptyState
        icon={UserRound}
        title="Setting up your stylist profile"
        description="We could not find your business profile yet. Please refresh in a moment, or sign out and back in."
      />
    </Card>
  )
}

/** Opens a conversation with a customer and jumps to Messages. */
export function useMessageCustomer() {
  const navigate = useNavigate()
  return async (customerId) => {
    const { data, error } = await supabase.rpc('start_conversation', { p_other: customerId })
    if (error) { toast.error(error.message || 'Could not open the chat'); return }
    navigate(`/messages?c=${data}`)
  }
}

export function MessageButton({ customerId }) {
  const open = useMessageCustomer()
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => open(customerId)}>
      <MessageSquare className="w-4 h-4 mr-1.5" />
      Message
    </Button>
  )
}

/**
 * Confirm / Decline / Mark completed / Cancel buttons for one booking.
 * The server decides what is allowed (and refunds the customer when needed).
 */
export function BookingActions({ booking, onDone, size = 'sm' }) {
  const [busy, setBusy] = useState(null)
  const [reasonFor, setReasonFor] = useState(null) // 'decline' | 'cancel'
  const [reason, setReason] = useState('')

  const started = Date.now() >= bookingStart(booking).getTime()

  const run = async (action, why = '') => {
    setBusy(action)
    try {
      const res = await bookingAction(booking.id, action, why)
      if (res.refund === 'initiated') toast.success('Done. The customer is being refunded in full.')
      else if (res.refund === 'failed') toast('Cancelled, but the automatic refund failed. Our team will follow up.', { icon: '⚠️', duration: 7000 })
      else toast.success({ confirm: 'Booking confirmed', complete: 'Marked as completed', decline: 'Booking declined', cancel: 'Booking cancelled' }[action])
      setReasonFor(null)
      setReason('')
      onDone?.()
    } catch (err) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setBusy(null)
    }
  }

  if (!['pending', 'confirmed', 'in_progress'].includes(booking.status)) return null

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {booking.status === 'pending' && (
          <>
            <Button type="button" variant="success" size={size} loading={busy === 'confirm'} disabled={!!busy} onClick={() => run('confirm')}>
              <CheckCircle className="w-4 h-4 mr-1.5" />Confirm
            </Button>
            <Button type="button" variant="outline" size={size} disabled={!!busy} onClick={() => setReasonFor('decline')}>
              <XCircle className="w-4 h-4 mr-1.5" />Decline
            </Button>
          </>
        )}
        {(booking.status === 'confirmed' || booking.status === 'in_progress') && (
          <>
            <Button
              type="button" variant="success" size={size} loading={busy === 'complete'}
              disabled={!!busy || !started}
              title={started ? 'Mark this appointment as done' : 'Available once the appointment has started'}
              onClick={() => run('complete')}
            >
              <CheckCircle className="w-4 h-4 mr-1.5" />Mark completed
            </Button>
            <Button type="button" variant="outline" size={size} disabled={!!busy} onClick={() => setReasonFor('cancel')}>
              Cancel
            </Button>
          </>
        )}
      </div>
      {booking.status !== 'pending' && !started && (booking.status === 'confirmed') && (
        <p className="text-xs text-neutral-500 mt-2 flex items-center gap-1">
          <Clock className="w-3 h-3" /> You can mark it completed once the appointment has started.
        </p>
      )}

      <Modal
        isOpen={!!reasonFor}
        onClose={() => !busy && setReasonFor(null)}
        title={reasonFor === 'decline' ? 'Decline this booking?' : 'Cancel this booking?'}
        size="md"
      >
        <p className="text-neutral-400 text-sm mb-4">
          The customer will be notified and refunded in full. Please tell them why (optional).
        </p>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          placeholder="e.g. I am fully booked that day"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" disabled={!!busy} onClick={() => setReasonFor(null)}>Keep booking</Button>
          <Button type="button" variant="error" loading={!!busy} onClick={() => run(reasonFor, reason)}>
            {reasonFor === 'decline' ? 'Decline & refund' : 'Cancel & refund'}
          </Button>
        </div>
      </Modal>
    </>
  )
}

/** Link-styled helper used in empty states. */
export function GoLink({ to, children }) {
  return <Link to={to} className="btn-primary inline-flex">{children}</Link>
}
