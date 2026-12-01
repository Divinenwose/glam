import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Calendar, Search } from 'lucide-react'
import { BookingCard, Card, EmptyState, Button, LoadingSpinner } from '../../components/ui'
import { CancelBookingModal } from '../../components/ui/CancelBookingModal'
import { useAuth } from '../../context/AuthContext'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { fetchMyBookings } from '../../lib/myBookings'

const TABS = [
  { id: 'upcoming', label: 'Upcoming', match: (b) => ['pending', 'confirmed', 'in_progress'].includes(b.status) },
  { id: 'completed', label: 'Completed', match: (b) => b.status === 'completed' },
  { id: 'cancelled', label: 'Cancelled', match: (b) => ['cancelled', 'refunded'].includes(b.status) },
]

export default function BookingsPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('upcoming')
  const [cancelling, setCancelling] = useState(null)

  const { data, loading, error, refetch } = useLiveQuery(() => fetchMyBookings(user.id), [user?.id], {
    enabled: !!user?.id,
    realtime: [{ table: 'bookings', filter: `customer_id=eq.${user?.id}` }],
  })

  const bookings = data || []
  const tab = TABS.find((t) => t.id === activeTab)
  const filtered = bookings.filter(tab.match)
  const counts = Object.fromEntries(TABS.map((t) => [t.id, bookings.filter(t.match).length]))

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">My Bookings</h1>
        <p className="text-neutral-400">View and manage all your appointments.</p>
      </motion.div>

      <div className="border-b border-neutral-700">
        <div className="flex gap-8 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`pb-4 px-1 font-medium transition-colors whitespace-nowrap ${
                activeTab === t.id ? 'text-gold-400 border-b-2 border-gold-500/50' : 'text-neutral-400'
              }`}
            >
              {t.label}
              {counts[t.id] > 0 && <span className="ml-2 text-xs text-neutral-500">{counts[t.id]}</span>}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <Card className="p-6 text-center text-red-300">We couldn't load your bookings. Please refresh the page.</Card>
      ) : loading ? (
        <div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Calendar}
            title={`No ${tab.label.toLowerCase()} bookings`}
            description={activeTab === 'upcoming' ? 'Find a stylist and book your next appointment.' : 'Nothing here yet.'}
            action={activeTab === 'upcoming' && (
              <Link to="/stylists"><Button><Search className="w-4 h-4 mr-2" />Find a stylist</Button></Link>
            )}
          />
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((booking, index) => (
            <BookingCard key={booking.id} booking={booking} index={index} onCancel={setCancelling} />
          ))}
        </div>
      )}

      <CancelBookingModal booking={cancelling} onClose={() => setCancelling(null)} onDone={refetch} />
    </div>
  )
}
