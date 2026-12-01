import { motion } from 'framer-motion'
import { Calendar, Clock, MapPin, Scissors, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button, Avatar } from './Modal'
import { formatDate, formatCurrency } from '../../utils/helpers'
import { BOOKING_STATUS } from '../../lib/bookings'
import { timeLabel } from '../../lib/myBookings'

const tone = { warning: 'warning', success: 'success', info: 'primary', error: 'error', neutral: 'secondary' }

export function bookingBadge(status) {
  const s = BOOKING_STATUS[status] || { label: status, tone: 'neutral' }
  return { label: s.label, variant: tone[s.tone] || 'secondary' }
}

/**
 * A real booking row. Expects the shape from fetchMyBookings():
 * booking.stylist_name / stylist_avatar / service_name / booking_date / booking_time ...
 * `onCancel(booking)` shows a Cancel button for live bookings.
 */
export function BookingCard({ booking, index = 0, showActions = true, onCancel }) {
  const badge = bookingBadge(booking.status)
  const canCancel = onCancel && ['pending', 'confirmed'].includes(booking.status)
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.06 }}
    >
      <Card className="overflow-hidden">
        <div className="p-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar src={booking.stylist_avatar || booking.customer_avatar} alt={booking.stylist_name || booking.customer_name} size="md" />
              <div className="min-w-0">
                <h3 className="font-medium text-white truncate">{booking.stylist_business || booking.customer_name}</h3>
                <p className="text-sm text-neutral-400 truncate">{booking.service_name || 'Service'}</p>
              </div>
            </div>
            <Badge variant={badge.variant} className="shrink-0">{badge.label}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 py-3 border-y border-neutral-700">
            <div className="flex items-center gap-2 text-neutral-400">
              <Calendar className="w-4 h-4" />
              <span className="text-sm">{formatDate(`${booking.booking_date}T12:00:00`)}</span>
            </div>
            <div className="flex items-center gap-2 text-neutral-400">
              <Clock className="w-4 h-4" />
              <span className="text-sm">{timeLabel(booking.booking_time)}</span>
            </div>
            {booking.service_address && (
              <div className="col-span-2 flex items-center gap-2 text-neutral-400">
                <MapPin className="w-4 h-4" />
                <span className="text-sm truncate">{booking.service_address}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-3">
            <div className="flex items-center gap-2">
              <Scissors className="w-4 h-4 text-neutral-400" />
              <span className="text-sm text-neutral-400">{booking.service_type === 'home' ? 'Home Service' : 'Salon Visit'}</span>
            </div>
            <p className="text-lg font-semibold text-white">{formatCurrency(Number(booking.amount) + Number(booking.platform_fee || 0))}</p>
          </div>
        </div>

        {showActions && (
          <div className="px-4 py-3 bg-neutral-800/50 flex items-center justify-between">
            <Link to={`/bookings/${booking.id}`} className="text-sm text-gold-400 hover:text-gold-300 hover:underline flex items-center gap-1">
              View details <ChevronRight className="w-4 h-4" />
            </Link>
            {canCancel && (
              <Button variant="outline" size="sm" onClick={() => onCancel(booking)}>Cancel</Button>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  )
}
