import { useState } from 'react'
import { motion } from 'framer-motion'
import { Star, MessageSquareReply } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Textarea, Avatar, StarRating, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery, unwrap } from '../../../hooks/useLiveQuery'
import { useMyStylist, PageLoading, NoStylistProfile } from './stylistShared'

function ReviewItem({ review, onReplied }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(review.stylist_reply || '')
  const [saving, setSaving] = useState(false)

  const send = async () => {
    if (!text.trim()) { toast.error('Write a reply first'); return }
    setSaving(true)
    const { error } = await supabase.rpc('reply_to_review', { p_review: review.id, p_reply: text })
    setSaving(false)
    if (error) { toast.error(error.message || 'Could not send your reply'); return }
    toast.success('Reply posted')
    setOpen(false)
    onReplied()
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <Avatar src={review.reviewer_avatar} alt={review.reviewer_name} size="md" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-white">{review.reviewer_name}</p>
            <p className="text-xs text-neutral-500">{new Date(review.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          </div>
          <StarRating rating={review.rating} className="my-1" />
          {review.comment ? <p className="text-neutral-300">{review.comment}</p> : <p className="text-neutral-500 italic">No written comment.</p>}

          {review.stylist_reply && !open && (
            <div className="mt-3 p-3 rounded-lg bg-burgundy-900/20 border border-burgundy-800/40">
              <p className="text-xs text-gold-400 mb-1">Your reply</p>
              <p className="text-sm text-neutral-300">{review.stylist_reply}</p>
            </div>
          )}

          {open ? (
            <div className="mt-3 space-y-2">
              <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Thank them or answer their feedback…" />
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
                <Button size="sm" onClick={send} loading={saving}>Post reply</Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setOpen(true)}>
              <MessageSquareReply className="w-4 h-4 mr-1.5" />{review.stylist_reply ? 'Edit reply' : 'Reply'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

export default function StylistReviewsPage() {
  const { stylist, loading } = useMyStylist()
  const { data: reviews, refetch } = useLiveQuery(
    async () => unwrap(await supabase.from('public_reviews').select('*').eq('stylist_id', stylist.id).order('created_at', { ascending: false })),
    [stylist?.id],
    { enabled: !!stylist, realtime: [{ table: 'reviews', filter: `stylist_id=eq.${stylist?.id}` }], initial: [] },
  )

  if (loading) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const total = reviews.length
  const avg = total ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Reviews</h1>
        <p className="text-neutral-400">See what clients are saying and reply to them.</p>
      </motion.div>

      {total === 0 ? (
        <Card>
          <EmptyState
            icon={Star}
            title="No reviews yet"
            description={stylist.is_verified
              ? 'Customers can review you after you mark a booking as completed.'
              : 'Reviews appear here once your profile is approved and you complete bookings.'}
          />
        </Card>
      ) : (
        <>
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-6">
              <div className="text-center">
                <p className="text-4xl font-bold text-white">{avg.toFixed(1)}</p>
                <StarRating rating={Math.round(avg)} className="justify-center mt-1" />
                <p className="text-sm text-neutral-400 mt-1">{total} review{total === 1 ? '' : 's'}</p>
              </div>
              <div className="flex-1 min-w-[200px] space-y-2">
                {[5, 4, 3, 2, 1].map((rating) => {
                  const count = reviews.filter((r) => r.rating === rating).length
                  return (
                    <div key={rating} className="flex items-center gap-2">
                      <span className="text-sm text-neutral-400 w-3">{rating}</span>
                      <div className="flex-1 h-2 bg-neutral-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gold-500 rounded-full" style={{ width: `${(count / total) * 100}%` }} />
                      </div>
                      <span className="text-sm text-neutral-400 w-6">{count}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            {reviews.map((review, index) => (
              <motion.div key={review.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 6) * 0.06 }}>
                <ReviewItem review={review} onReplied={refetch} />
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
