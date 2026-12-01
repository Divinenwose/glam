import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Calendar, CheckCircle2, Clock, Banknote, Search, ArrowRight, Bell } from 'lucide-react'
import { StatsCard, Card, BookingCard, EmptyState, Button, LoadingSpinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { fetchMyBookings, isUpcoming } from '../../lib/myBookings'
import { formatCurrency } from '../../utils/helpers'

async function loadDashboard(userId) {
  const [bookings, pay, notes] = await Promise.all([
    fetchMyBookings(userId),
    supabase.from('payments').select('amount').eq('user_id', userId).eq('type', 'booking_payment').eq('status', 'completed'),
    supabase.from('notifications').select('id, title, message, created_at, data').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
  ])
  if (pay.error) throw pay.error
  if (notes.error) throw notes.error
  return {
    bookings,
    spent: (pay.data || []).reduce((sum, p) => sum + Number(p.amount || 0), 0),
    notes: notes.data || [],
  }
}

export default function CustomerDashboard() {
  const { user, profile } = useAuth()
  const { data, loading, error } = useLiveQuery(() => loadDashboard(user.id), [user?.id], {
    enabled: !!user?.id,
    realtime: ['bookings', 'payments', 'notifications'],
  })

  const bookings = data?.bookings || []
  const upcoming = bookings
    .filter(isUpcoming)
    .sort((a, b) => `${a.booking_date}${a.booking_time}`.localeCompare(`${b.booking_date}${b.booking_time}`))
  const completed = bookings.filter((b) => b.status === 'completed')

  const stats = [
    { title: 'Total bookings', value: String(bookings.length), icon: Calendar },
    { title: 'Upcoming', value: String(upcoming.length), icon: Clock },
    { title: 'Completed', value: String(completed.length), icon: CheckCircle2 },
    { title: 'Total spent', value: formatCurrency(data?.spent || 0), icon: Banknote },
  ]

  const firstName = profile?.full_name?.split(' ')[0]

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">
          {firstName ? `Welcome back, ${firstName}!` : 'Welcome back!'}
        </h1>
        <p className="text-neutral-400">Here's an overview of your bookings.</p>
      </motion.div>

      {error && (
        <Card className="p-4 text-sm text-red-300">We couldn't load your dashboard. Please refresh the page.</Card>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <StatsCard key={stat.title} {...stat} index={i} />
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Upcoming bookings</h2>
            <Link to="/bookings" className="text-sm text-gold-400 hover:text-gold-300 flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center"><LoadingSpinner /></div>
          ) : upcoming.length === 0 ? (
            <Card>
              <EmptyState
                icon={Calendar}
                title="No upcoming bookings"
                description="Find a stylist you love and book your next appointment."
                action={<Link to="/stylists"><Button><Search className="w-4 h-4 mr-2" />Find a stylist</Button></Link>}
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {upcoming.slice(0, 3).map((b, i) => (
                <BookingCard key={b.id} booking={b} index={i} />
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Recent activity</h2>
            <Link to="/notifications" className="text-sm text-gold-400 hover:text-gold-300">All</Link>
          </div>
          <Card className="divide-y divide-neutral-800">
            {loading ? (
              <div className="py-8 flex justify-center"><LoadingSpinner size="sm" /></div>
            ) : (data?.notes || []).length === 0 ? (
              <div className="p-6 text-center text-sm text-neutral-400">
                <Bell className="w-6 h-6 mx-auto mb-2 text-neutral-500" />
                Nothing yet. Updates about your bookings will show up here.
              </div>
            ) : (
              data.notes.map((n) => (
                <div key={n.id} className="p-4">
                  <p className="text-sm font-medium text-white">{n.title}</p>
                  <p className="text-sm text-neutral-400 mt-0.5">{n.message}</p>
                  <p className="text-xs text-neutral-500 mt-1">{new Date(n.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
