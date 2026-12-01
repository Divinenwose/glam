import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Calendar, Banknote, Star, Clock, CheckCircle, Circle, Hourglass, ShieldCheck, Ban, Inbox, Users, TrendingUp,
} from 'lucide-react'
import { StatsCard, Card, Badge, EmptyState, Avatar } from '../../../components/ui'
import { formatCurrency } from '../../../utils/helpers'
import { toLocalISODate } from '../../../lib/payments'
import { bookingStart } from '../../../lib/bookings'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { useAuth } from '../../../context/AuthContext'
import {
  useMyStylist, useMyBookings, fmtTime, fmtDay, STATUS_BADGE, PageLoading, NoStylistProfile,
  BookingActions, MessageButton,
} from './stylistShared'

function StatusBanner({ stylist }) {
  if (stylist.is_suspended) {
    return (
      <Card className="p-4 border-red-500/40">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-red-900/30"><Ban className="w-5 h-5 text-red-400" /></div>
          <div className="flex-1">
            <p className="font-medium text-white">Your account is suspended</p>
            <p className="text-sm text-neutral-400">Customers can't see or book you right now. Please contact support.</p>
          </div>
          <Badge variant="error">Suspended</Badge>
        </div>
      </Card>
    )
  }
  if (!stylist.is_verified) {
    return (
      <Card className="p-4 border-gold-500/40">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gold-900/30"><Hourglass className="w-5 h-5 text-gold-400" /></div>
          <div className="flex-1">
            <p className="font-medium text-white">Pending admin approval</p>
            <p className="text-sm text-neutral-400">
              Finish the checklist below. Once our team approves your profile, you go live and customers can book you.
            </p>
          </div>
          <Badge variant="warning">Pending</Badge>
        </div>
      </Card>
    )
  }
  return (
    <Card className="p-4 border-emerald-500/30">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-emerald-900/30"><ShieldCheck className="w-5 h-5 text-emerald-400" /></div>
        <div className="flex-1">
          <p className="font-medium text-white">Approved & live</p>
          <p className="text-sm text-neutral-400">Customers can find and book you.</p>
        </div>
        <Badge variant="success">Live</Badge>
      </div>
    </Card>
  )
}

function Checklist({ items }) {
  const done = items.filter((i) => i.done).length
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-white">Get ready to go live</h3>
        <span className="text-sm text-neutral-400">{done}/{items.length}</span>
      </div>
      <div className="h-2 bg-neutral-800 rounded-full overflow-hidden mb-4">
        <div className="h-full bg-burgundy-600 rounded-full transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.label}>
            <Link to={item.to} className="flex items-center gap-3 p-3 rounded-lg bg-neutral-800/60 hover:bg-neutral-800 transition-colors">
              {item.done
                ? <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                : <Circle className="w-5 h-5 text-neutral-500 shrink-0" />}
              <span className={item.done ? 'text-neutral-400 line-through' : 'text-white'}>{item.label}</span>
              {item.optional && !item.done && <span className="ml-auto text-xs text-neutral-500">Optional</span>}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default function StylistDashboard() {
  const { profile } = useAuth()
  const { stylist, loading } = useMyStylist()
  const { data: bookings } = useMyBookings(stylist)

  const extras = useLiveQuery(
    async () => {
      const [services, payout, reviews] = await Promise.all([
        supabase.from('services').select('id', { count: 'exact', head: true }).eq('stylist_id', stylist.id).eq('is_active', true),
        supabase.from('stylist_payout_accounts').select('stylist_id').eq('stylist_id', stylist.id).maybeSingle(),
        supabase.from('public_reviews').select('id, rating, comment, reviewer_name, created_at').eq('stylist_id', stylist.id).order('created_at', { ascending: false }).limit(3),
      ])
      return { services: services.count || 0, hasPayout: !!payout.data, reviews: reviews.data || [] }
    },
    [stylist?.id],
    { enabled: !!stylist, realtime: [{ table: 'bookings', filter: `stylist_id=eq.${stylist?.id}` }] },
  )

  if (loading) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const now = new Date()
  const today = toLocalISODate(now)
  const monthPrefix = today.slice(0, 7)

  const pending = bookings.filter((b) => b.status === 'pending')
  const upcoming = bookings.filter((b) => ['confirmed', 'in_progress'].includes(b.status) && bookingStart(b) >= new Date(now.getTime() - 6 * 3600 * 1000))
  const completed = bookings.filter((b) => b.status === 'completed')
  const monthEarnings = completed
    .filter((b) => (b.completed_at ? toLocalISODate(new Date(b.completed_at)) : b.booking_date).startsWith(monthPrefix))
    .reduce((sum, b) => sum + Number(b.stylist_earnings || 0), 0)
  const todays = bookings
    .filter((b) => b.booking_date === today && ['pending', 'confirmed', 'in_progress'].includes(b.status))
    .sort((a, b) => String(a.booking_time).localeCompare(String(b.booking_time)))
  const customers = new Set(completed.map((b) => b.customer_id)).size

  const profileDone = !!(stylist.business_name && stylist.city && stylist.bio)
  const checklist = [
    { label: 'Complete your business profile (name, city, bio)', done: profileDone, to: '/stylist/profile' },
    { label: 'Add at least one service', done: (extras.data?.services || 0) > 0, to: '/stylist/services' },
    { label: 'Set your working hours', done: !!stylist.working_hours && Object.values(stylist.working_hours).some(Boolean), to: '/stylist/calendar' },
    { label: 'Add your bank account for payouts', done: !!extras.data?.hasPayout, to: '/stylist/earnings' },
    { label: 'Upload portfolio photos', done: (stylist.portfolio_images || []).length > 0, to: '/stylist/portfolio', optional: true },
  ]
  const showChecklist = !stylist.is_verified || checklist.some((c) => !c.done && !c.optional)

  const stats = [
    { title: 'New requests', value: String(pending.length), icon: Inbox },
    { title: 'Upcoming', value: String(upcoming.length), icon: Calendar },
    { title: 'Earned this month', value: formatCurrency(monthEarnings), icon: Banknote },
    {
      title: stylist.rating_count ? `Rating (${stylist.rating_count} review${stylist.rating_count === 1 ? '' : 's'})` : 'Rating',
      value: stylist.rating_count ? Number(stylist.rating_avg).toFixed(1) : '—',
      icon: Star,
    },
  ]

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">
          Welcome back{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!
        </h1>
        <p className="text-neutral-400">Here's how your business is doing. This page updates live.</p>
      </motion.div>

      <StatusBanner stylist={stylist} />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => <StatsCard key={stat.title} {...stat} index={i} />)}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Requests */}
          <Card>
            <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
              <h2 className="font-semibold text-white">New booking requests</h2>
              <Link to="/stylist/bookings" className="text-sm text-gold-400 hover:text-gold-300 hover:underline">View all</Link>
            </div>
            <div className="p-4 space-y-3">
              {pending.length === 0 && (
                <EmptyState icon={Inbox} title="No new requests" description="When a customer pays for a booking, it shows up here for you to confirm." />
              )}
              {pending.slice(0, 5).map((b) => (
                <div key={b.id} className="p-4 rounded-xl bg-gold-900/10 border border-gold-800">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar src={b.customer.avatar_url} alt={b.customer.full_name} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">{b.customer.full_name || 'Customer'}</p>
                      <p className="text-sm text-neutral-400">
                        {b.service_name} • {fmtDay(b.booking_date)} at {fmtTime(b.booking_time)}
                      </p>
                    </div>
                    <p className="font-semibold text-gold-400">{formatCurrency(b.stylist_earnings)}</p>
                  </div>
                  <BookingActions booking={b} />
                </div>
              ))}
            </div>
          </Card>

          {/* Today */}
          <Card>
            <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
              <h2 className="font-semibold text-white">Today's appointments</h2>
              <Link to="/stylist/calendar" className="text-sm text-gold-400 hover:text-gold-300 hover:underline">Calendar</Link>
            </div>
            <div className="p-4 space-y-3">
              {todays.length === 0 && (
                <EmptyState icon={Clock} title="Nothing scheduled for today" description="Enjoy the quiet, or share your profile to get more bookings." />
              )}
              {todays.map((b) => {
                const s = STATUS_BADGE[b.status]
                return (
                  <div key={b.id} className="flex items-center gap-4 p-4 rounded-xl bg-neutral-800">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">{b.service_name}</p>
                      <p className="text-sm text-neutral-400 truncate">{b.customer.full_name} • {fmtTime(b.booking_time)} • {b.duration_minutes} min</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-semibold text-gold-400">{formatCurrency(b.stylist_earnings)}</p>
                      <Badge variant={s.variant}>{s.label}</Badge>
                    </div>
                    <MessageButton customerId={b.customer_id} />
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {showChecklist && extras.data && <Checklist items={checklist} />}

          <Card className="p-6">
            <h3 className="font-semibold text-white mb-4">At a glance</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-neutral-400 flex items-center gap-2"><CheckCircle className="w-4 h-4" />Completed bookings</span><span className="text-white font-medium">{completed.length}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400 flex items-center gap-2"><Users className="w-4 h-4" />Customers served</span><span className="text-white font-medium">{customers}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400 flex items-center gap-2"><TrendingUp className="w-4 h-4" />Active services</span><span className="text-white font-medium">{extras.data?.services ?? '—'}</span></div>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold text-white mb-4">Latest reviews</h3>
            {(extras.data?.reviews || []).length === 0 ? (
              <p className="text-sm text-neutral-400">No reviews yet. They appear after customers complete a booking with you.</p>
            ) : (
              <div className="space-y-3">
                {extras.data.reviews.map((r) => (
                  <div key={r.id} className="p-3 rounded-lg bg-neutral-800">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-white">{r.reviewer_name}</p>
                      <span className="text-gold-400 text-sm">{'★'.repeat(r.rating)}<span className="text-neutral-600">{'★'.repeat(5 - r.rating)}</span></span>
                    </div>
                    {r.comment && <p className="text-sm text-neutral-400 mt-1 line-clamp-2">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
