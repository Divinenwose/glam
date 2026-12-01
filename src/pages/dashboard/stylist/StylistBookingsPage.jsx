import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Calendar, Clock, MapPin, Store, Home, StickyNote } from 'lucide-react'
import { Card, Badge, Avatar, EmptyState } from '../../../components/ui'
import { formatCurrency } from '../../../utils/helpers'
import { bookingStart } from '../../../lib/bookings'
import {
  useMyStylist, useMyBookings, fmtTime, fmtDay, STATUS_BADGE, PageLoading, NoStylistProfile,
  BookingActions, MessageButton,
} from './stylistShared'

const TABS = [
  { id: 'pending', label: 'Requests', match: (b) => b.status === 'pending' },
  { id: 'upcoming', label: 'Upcoming', match: (b) => ['confirmed', 'in_progress'].includes(b.status) },
  { id: 'completed', label: 'Completed', match: (b) => b.status === 'completed' },
  { id: 'cancelled', label: 'Cancelled', match: (b) => ['cancelled', 'refunded'].includes(b.status) },
]

const EMPTY = {
  pending: ['No new requests', 'When a customer pays for a booking, it appears here for you to confirm or decline.'],
  upcoming: ['No upcoming appointments', 'Confirmed bookings show up here.'],
  completed: ['No completed bookings yet', 'Finished appointments and your earnings from them are listed here.'],
  cancelled: ['No cancelled bookings', 'Declined and cancelled bookings are listed here.'],
}

export default function StylistBookingsPage() {
  const { stylist, loading } = useMyStylist()
  const { data: bookings, refetch } = useMyBookings(stylist)
  const [activeTab, setActiveTab] = useState('pending')
  const [picked, setPicked] = useState(false)

  // Open on "Requests" if there are any, otherwise "Upcoming" (once)
  useEffect(() => {
    if (picked || !bookings.length) return
    setPicked(true)
    if (!bookings.some(TABS[0].match) && bookings.some(TABS[1].match)) setActiveTab('upcoming')
  }, [picked, bookings])

  if (loading) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const current = TABS.find((t) => t.id === activeTab)
  const list = bookings
    .filter(current.match)
    .sort((a, b) => {
      const diff = bookingStart(a) - bookingStart(b)
      return activeTab === 'completed' || activeTab === 'cancelled' ? -diff : diff
    })

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Bookings</h1>
        <p className="text-neutral-400">Confirm requests, manage appointments and mark them done. Updates live.</p>
      </motion.div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const count = bookings.filter(tab.match).length
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 ${
                activeTab === tab.id ? 'bg-burgundy-600 text-white' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
              }`}
            >
              {tab.label}
              {count > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab.id === 'pending' && activeTab !== tab.id ? 'bg-gold-500 text-neutral-900' : 'bg-black/30'}`}>{count}</span>
              )}
            </button>
          )
        })}
      </div>

      {list.length === 0 ? (
        <Card><EmptyState icon={Calendar} title={EMPTY[activeTab][0]} description={EMPTY[activeTab][1]} /></Card>
      ) : (
        <div className="space-y-4">
          {list.map((b, i) => {
            const s = STATUS_BADGE[b.status] || STATUS_BADGE.pending
            return (
              <motion.div key={b.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 6) * 0.05 }}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <Avatar src={b.customer.avatar_url} alt={b.customer.full_name} size="lg" />
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-white">{b.service_name || 'Service'}</h3>
                        <Badge variant={s.variant}>{s.label}</Badge>
                      </div>
                      <p className="text-sm text-neutral-300">{b.customer.full_name || 'Customer'}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-neutral-400">
                        <span className="flex items-center gap-1"><Calendar className="w-4 h-4" />{fmtDay(b.booking_date)}</span>
                        <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{fmtTime(b.booking_time)} • {b.duration_minutes} min</span>
                        <span className="flex items-center gap-1">
                          {b.service_type === 'home' ? <Home className="w-4 h-4" /> : <Store className="w-4 h-4" />}
                          {b.service_type === 'home' ? 'Home visit' : 'At your salon'}
                        </span>
                      </div>
                      {b.service_type === 'home' && b.service_address && (
                        <p className="flex items-start gap-1 text-sm text-neutral-300 mt-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0" />{b.service_address}</p>
                      )}
                      {b.notes && (
                        <p className="flex items-start gap-1 text-sm text-neutral-400 mt-2"><StickyNote className="w-4 h-4 mt-0.5 shrink-0" />“{b.notes}”</p>
                      )}
                      {b.status === 'cancelled' && b.cancel_reason && (
                        <p className="text-sm text-red-300/80 mt-2">Reason: {b.cancel_reason}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-gold-400">{formatCurrency(b.stylist_earnings)}</p>
                      <p className="text-xs text-neutral-500">your earnings</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-neutral-800">
                    <div><BookingActions booking={b} onDone={refetch} /></div>
                    <MessageButton customerId={b.customer_id} />
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
