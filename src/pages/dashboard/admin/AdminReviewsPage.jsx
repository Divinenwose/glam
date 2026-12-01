import { useState } from 'react'
import { motion } from 'framer-motion'
import { Star, Eye, EyeOff, MessageSquareText } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { PageHeader, Th, LoadingBlock, ErrorBlock, select, byId, fmtStamp } from './adminShared'

async function load() {
  const [reviews, profiles, stylists] = await Promise.all([
    select('reviews', '*', (q) => q.order('created_at', { ascending: false })),
    select('profiles', 'id, full_name'),
    select('stylists', 'id, business_name'),
  ])
  const pm = byId(profiles), sm = byId(stylists)
  return reviews.map((r) => ({ ...r, customer: pm[r.customer_id]?.full_name, stylist: sm[r.stylist_id]?.business_name }))
}

export default function AdminReviewsPage() {
  const [busy, setBusy] = useState(null)
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['reviews'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const toggle = async (r) => {
    setBusy(r.id)
    const { error: err } = await supabase.from('reviews').update({ is_published: !r.is_published }).eq('id', r.id)
    setBusy(null)
    if (err) return toast.error(err.message || 'Could not update the review')
    toast.success(r.is_published ? 'Review hidden from the public' : 'Review is public again')
    refetch()
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Reviews" subtitle="Moderate what customers say about stylists. Hidden reviews don't count toward ratings." />

      <Card className="overflow-hidden">
        {data.length === 0 ? (
          <EmptyState icon={MessageSquareText} title="No reviews yet" description="Customers can review a stylist after a completed booking." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-800">
                <tr><Th>Customer</Th><Th>Stylist</Th><Th>Rating</Th><Th>Review</Th><Th>Status</Th><Th>Date</Th><Th right>Actions</Th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-700">
                {data.map((r, i) => (
                  <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 10) * 0.02 }} className="hover:bg-neutral-800 align-top">
                    <td className="px-6 py-4 text-white">{r.customer || 'Customer'}</td>
                    <td className="px-6 py-4 text-white">{r.stylist || '—'}</td>
                    <td className="px-6 py-4"><div className="flex items-center gap-1"><Star className="w-4 h-4 text-gold-500 fill-gold-500" /><span className="text-white">{r.rating}</span></div></td>
                    <td className="px-6 py-4 max-w-sm">
                      <p className="text-neutral-300 text-sm">{r.comment || <span className="text-neutral-500">No comment</span>}</p>
                      {r.stylist_reply && <p className="mt-2 text-xs text-neutral-400 border-l-2 border-gold-500/40 pl-2">Stylist reply: {r.stylist_reply}</p>}
                    </td>
                    <td className="px-6 py-4"><Badge variant={r.is_published ? 'success' : 'warning'}>{r.is_published ? 'Visible' : 'Hidden'}</Badge></td>
                    <td className="px-6 py-4 text-neutral-400">{fmtStamp(r.created_at)}</td>
                    <td className="px-6 py-4 text-right">
                      <Button size="sm" variant="outline" loading={busy === r.id} onClick={() => toggle(r)}>
                        {r.is_published ? <><EyeOff className="w-4 h-4 mr-1" /> Hide</> : <><Eye className="w-4 h-4 mr-1" /> Show</>}
                      </Button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
