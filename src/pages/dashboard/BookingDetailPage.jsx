import { useState } from 'react'
import { motion } from 'framer-motion'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, MapPin, Calendar, Clock, CheckCircle2, Circle, XCircle, MessageSquare, Star, Receipt } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Avatar, EmptyState, LoadingSpinner, StarRating, Textarea } from '../../components/ui'
import { CancelBookingModal } from '../../components/ui/CancelBookingModal'
import { bookingBadge } from '../../components/ui/BookingCard'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { timeLabel } from '../../lib/myBookings'
import { formatCurrency, formatDate } from '../../utils/helpers'

async function loadBooking(id, userId) {
  const { data: booking, error } = await supabase.from('bookings').select('*').eq('id', id).eq('customer_id', userId).maybeSingle()
  if (error) throw error
  if (!booking) return null
  const [st, rev, pay] = await Promise.all([
    supabase.from('stylists').select('id, user_id, business_name, location_address, city').eq('id', booking.stylist_id).maybeSingle(),
    supabase.from('reviews').select('*').eq('booking_id', id).maybeSingle(),
    supabase.from('payments').select('reference, payment_method, paid_at, status').eq('booking_id', id).eq('type', 'booking_payment').maybeSingle(),
  ])
  const stylist = st.data
  let person = null
  if (stylist?.user_id) {
    const { data } = await supabase.from('public_profiles').select('full_name, avatar_url').eq('id', stylist.user_id).maybeSingle()
    person = data
  }
  return { booking, stylist, person, review: rev.data, payment: pay.data }
}

function Timeline({ booking }) {
  const cancelled = booking.status === 'cancelled' || booking.status === 'refunded'
  const confirmed = ['confirmed', 'in_progress', 'completed'].includes(booking.status)
  const steps = [
    { label: 'Payment received', done: true, at: booking.created_at },
    { label: 'Confirmed by stylist', done: confirmed, at: null },
    cancelled
      ? { label: 'Cancelled', done: true, cancelled: true, at: booking.updated_at }
      : { label: 'Completed', done: booking.status === 'completed', at: booking.completed_at },
  ]
  return (
    <ol className="space-y-4">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-3">
          {s.cancelled ? <XCircle className="w-5 h-5 text-red-400 mt-0.5" /> : s.done ? <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5" /> : <Circle className="w-5 h-5 text-neutral-600 mt-0.5" />}
          <div>
            <p className={s.done ? 'text-white font-medium' : 'text-neutral-500'}>{s.label}</p>
            {s.done && s.at && <p className="text-xs text-neutral-500">{new Date(s.at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function ReviewBox({ booking, review, userId, onSaved }) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)

  if (review) {
    return (
      <Card className="p-6">
        <h3 className="font-semibold text-white mb-3">Your review</h3>
        <StarRating rating={review.rating} />
        {review.comment && <p className="text-neutral-300 mt-3">{review.comment}</p>}
        {review.stylist_reply && (
          <div className="mt-4 pl-4 border-l-2 border-gold-500/40">
            <p className="text-xs text-gold-400 mb-1">Reply from the stylist</p>
            <p className="text-neutral-300 text-sm">{review.stylist_reply}</p>
          </div>
        )}
      </Card>
    )
  }
  if (booking.status !== 'completed') return null

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.from('reviews').insert({
      booking_id: booking.id, customer_id: userId, stylist_id: booking.stylist_id, rating, comment: comment.trim() || null,
    })
    setBusy(false)
    if (error) return toast.error('Could not save your review. Please try again.')
    toast.success('Thanks for your review!')
    onSaved()
  }

  return (
    <Card className="p-6">
      <h3 className="font-semibold text-white mb-1">How was your appointment?</h3>
      <p className="text-sm text-neutral-400 mb-4">Your review helps other customers.</p>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>
              <Star className={`w-8 h-8 ${n <= rating ? 'text-gold-400 fill-gold-400' : 'text-neutral-600'}`} />
            </button>
          ))}
        </div>
        <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} placeholder="Tell others about your experience (optional)" />
        <Button type="submit" loading={busy}>Submit review</Button>
      </form>
    </Card>
  )
}

export default function BookingDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [cancelling, setCancelling] = useState(null)
  const [opening, setOpening] = useState(false)

  const { data, loading, error, refetch } = useLiveQuery(() => loadBooking(id, user.id), [id, user?.id], {
    enabled: !!user?.id,
    realtime: [{ table: 'bookings', filter: `id=eq.${id}` }],
  })

  if (loading) return <div className="py-24 flex justify-center"><LoadingSpinner size="lg" /></div>
  if (error || !data) {
    return (
      <Card>
        <EmptyState
          title="Booking not found"
          description="This booking doesn't exist or isn't yours."
          action={<Link to="/bookings"><Button>Back to bookings</Button></Link>}
        />
      </Card>
    )
  }

  const { booking, stylist, person, review, payment } = data
  const badge = bookingBadge(booking.status)
  const total = Number(booking.amount) + Number(booking.platform_fee || 0)
  const stylistName = person?.full_name || stylist?.business_name || 'Your stylist'
  const view = { ...booking, stylist_business: stylist?.business_name }

  const messageStylist = async () => {
    if (!stylist?.user_id) return
    setOpening(true)
    const { data: convId, error: err } = await supabase.rpc('start_conversation', { p_other: stylist.user_id })
    setOpening(false)
    if (err) return toast.error('Could not open the chat. Please try again.')
    navigate(`/messages?c=${convId}`)
  }

  return (
    <div className="space-y-6">
      <Link to="/bookings" className="flex items-center gap-1 text-gold-400 hover:text-gold-300 hover:underline">
        <ChevronLeft className="w-4 h-4" /> Back to bookings
      </Link>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-white mb-2">{booking.service_name || 'Service'}</h1>
                <p className="text-neutral-400">with {stylist?.business_name || stylistName}</p>
              </div>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </div>

            <div className="grid sm:grid-cols-2 gap-6 py-4 border-y border-neutral-700">
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5 text-neutral-400" />
                <div>
                  <p className="text-sm text-neutral-400">Date</p>
                  <p className="font-medium text-white">{formatDate(`${booking.booking_date}T12:00:00`)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-neutral-400" />
                <div>
                  <p className="text-sm text-neutral-400">Time</p>
                  <p className="font-medium text-white">{timeLabel(booking.booking_time)} · {booking.duration_minutes} min</p>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:col-span-2">
                <MapPin className="w-5 h-5 text-neutral-400" />
                <div>
                  <p className="text-sm text-neutral-400">{booking.service_type === 'home' ? 'Home visit at' : 'Salon'}</p>
                  <p className="font-medium text-white">
                    {booking.service_type === 'home'
                      ? booking.service_address || 'Your address'
                      : [stylist?.location_address, stylist?.city].filter(Boolean).join(', ') || 'Address shared by your stylist'}
                  </p>
                </div>
              </div>
            </div>

            {booking.notes && (
              <div className="mt-4">
                <p className="text-sm text-neutral-400 mb-1">Your notes</p>
                <p className="text-neutral-200">{booking.notes}</p>
              </div>
            )}
            {booking.cancel_reason && (
              <div className="mt-4">
                <p className="text-sm text-neutral-400 mb-1">Cancellation reason</p>
                <p className="text-neutral-200">{booking.cancel_reason}</p>
              </div>
            )}
          </Card>

          <ReviewBox booking={booking} review={review} userId={user.id} onSaved={refetch} />

          <Card className="p-6">
            <h3 className="font-semibold text-white mb-4">Progress</h3>
            <Timeline booking={booking} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <Avatar src={person?.avatar_url} alt={stylistName} size="lg" />
              <div>
                <p className="font-medium text-white">{stylistName}</p>
                <p className="text-sm text-neutral-400">{stylist?.business_name}</p>
              </div>
            </div>
            <Button variant="outline" className="w-full" onClick={messageStylist} loading={opening} disabled={!stylist?.user_id}>
              <MessageSquare className="w-4 h-4 mr-2" /> Message stylist
            </Button>
            {stylist?.id && (
              <Link to={`/stylists/${stylist.id}`} className="block text-center text-sm text-gold-400 hover:text-gold-300 mt-3">View profile</Link>
            )}
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><Receipt className="w-4 h-4" /> Payment</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-neutral-400">Service</span><span className="text-white">{formatCurrency(booking.amount)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Platform fee</span><span className="text-white">{formatCurrency(booking.platform_fee || 0)}</span></div>
              <div className="flex justify-between pt-2 border-t border-neutral-700 font-semibold"><span className="text-white">Total paid</span><span className="text-gold-400">{formatCurrency(total)}</span></div>
              {payment?.reference && <p className="text-xs text-neutral-500 pt-2 break-all">Ref: {payment.reference}{payment.status === 'refunded' ? ' · refunded' : ''}</p>}
            </div>
          </Card>

          {['pending', 'confirmed'].includes(booking.status) && (
            <Button variant="outline" className="w-full" onClick={() => setCancelling(view)}>Cancel booking</Button>
          )}
        </div>
      </motion.div>

      <CancelBookingModal booking={cancelling} onClose={() => setCancelling(null)} onDone={refetch} />
    </div>
  )
}
