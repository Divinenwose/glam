import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MessageSquare } from 'lucide-react'
import { Card, EmptyState, Button, LoadingSpinner, StarRating } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'

async function loadReviews(userId) {
  const { data, error } = await supabase
    .from('reviews')
    .select('id, booking_id, rating, comment, stylist_reply, created_at, stylists(id, business_name)')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export default function ReviewsPage() {
  const { user } = useAuth()
  const { data, loading, error } = useLiveQuery(() => loadReviews(user.id), [user?.id], { enabled: !!user?.id, realtime: ['reviews'] })
  const reviews = data || []

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">My Reviews</h1>
        <p className="text-neutral-400">Reviews you've left for stylists.</p>
      </motion.div>

      {error ? (
        <Card className="p-6 text-center text-red-300">We couldn't load your reviews. Please refresh the page.</Card>
      ) : loading ? (
        <div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div>
      ) : reviews.length === 0 ? (
        <Card>
          <EmptyState
            icon={MessageSquare}
            title="No reviews yet"
            description="After a completed appointment you can review your stylist from the booking page."
            action={<Link to="/bookings"><Button>Go to my bookings</Button></Link>}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-white">{r.stylists?.business_name || 'Stylist'}</p>
                  <StarRating rating={r.rating} className="mt-1" />
                </div>
                <p className="text-xs text-neutral-500">{new Date(r.created_at).toLocaleDateString('en-NG', { dateStyle: 'medium' })}</p>
              </div>
              {r.comment && <p className="text-neutral-300 mt-3">{r.comment}</p>}
              {r.stylist_reply && (
                <div className="mt-4 pl-4 border-l-2 border-gold-500/40">
                  <p className="text-xs text-gold-400 mb-1">Reply from the stylist</p>
                  <p className="text-sm text-neutral-300">{r.stylist_reply}</p>
                </div>
              )}
              <Link to={`/bookings/${r.booking_id}`} className="inline-block text-sm text-gold-400 hover:text-gold-300 mt-3">View booking</Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
