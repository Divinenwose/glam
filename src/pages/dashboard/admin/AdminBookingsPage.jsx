import { useState } from 'react'
import { motion } from 'framer-motion'
import { Search, Calendar } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Modal, Select, EmptyState, Textarea } from '../../../components/ui'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { bookingAction } from '../../../lib/bookings'
import { formatCurrency } from '../../../utils/helpers'
import { PageHeader, Th, LoadingBlock, ErrorBlock, select, byId, fmtDay, fmtTime, BOOKING_BADGE, statusLabel } from './adminShared'

async function load() {
  const [bookings, profiles, stylists] = await Promise.all([
    select('bookings', '*', (q) => q.order('created_at', { ascending: false })),
    select('profiles', 'id, full_name, email'),
    select('stylists', 'id, business_name'),
  ])
  const pm = byId(profiles), sm = byId(stylists)
  return bookings.map((b) => ({ ...b, customer: pm[b.customer_id], stylist: sm[b.stylist_id] }))
}

const STATUS_OPTIONS = [{ value: 'all', label: 'All statuses' }, ...['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'].map((s) => ({ value: s, label: statusLabel(s) }))]

export default function AdminBookingsPage() {
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['bookings'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const q = search.trim().toLowerCase()
  const rows = data.filter((b) =>
    (status === 'all' || b.status === status) &&
    (!q || [b.customer?.full_name, b.customer?.email, b.stylist?.business_name, b.service_name, b.payment_reference].some((v) => v?.toLowerCase().includes(q))))

  const cancel = async () => {
    setBusy(true)
    try {
      const res = await bookingAction(target.id, 'cancel', reason)
      toast.success(res.refund === 'initiated' ? 'Booking cancelled and refund started' : res.refund === 'failed' ? 'Cancelled, but the refund needs manual attention (see Payments)' : 'Booking cancelled')
      setTarget(null); setReason(''); refetch()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Bookings" subtitle="Every booking on the platform, live." />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input className="input pl-10" placeholder="Search customer, stylist, service or reference" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="sm:w-52"><Select value={status} onChange={(e) => setStatus(e.target.value)} options={STATUS_OPTIONS} /></div>
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Calendar} title={data.length ? 'No bookings match' : 'No bookings yet'} description={data.length ? undefined : 'Bookings appear here once customers pay.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-800">
                <tr><Th>Customer</Th><Th>Stylist</Th><Th>Service</Th><Th>When</Th><Th>Paid</Th><Th>Status</Th><Th right>Actions</Th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-700">
                {rows.map((b, i) => (
                  <motion.tr key={b.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 10) * 0.02 }} className="hover:bg-neutral-800">
                    <td className="px-6 py-4"><p className="text-white">{b.customer?.full_name || 'Customer'}</p><p className="text-xs text-neutral-500">{b.customer?.email}</p></td>
                    <td className="px-6 py-4 text-white">{b.stylist?.business_name || '—'}</td>
                    <td className="px-6 py-4 text-neutral-300">{b.service_name || '—'}<p className="text-xs text-neutral-500">{b.service_type === 'home' ? 'Home visit' : 'Salon'}</p></td>
                    <td className="px-6 py-4 text-neutral-300">{fmtDay(b.booking_date)}<p className="text-xs text-neutral-500">{fmtTime(b.booking_time)}</p></td>
                    <td className="px-6 py-4 text-white">{formatCurrency(Number(b.amount) + Number(b.platform_fee))}</td>
                    <td className="px-6 py-4"><Badge variant={BOOKING_BADGE[b.status]}>{statusLabel(b.status)}</Badge></td>
                    <td className="px-6 py-4 text-right">
                      {['pending', 'confirmed', 'in_progress'].includes(b.status) && (
                        <Button size="sm" variant="outline" onClick={() => setTarget(b)}>Cancel &amp; refund</Button>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal isOpen={!!target} onClose={() => !busy && setTarget(null)} title="Cancel this booking?">
        {target && (
          <div className="space-y-4">
            <p className="text-neutral-300 text-sm">
              {target.service_name} for {target.customer?.full_name || 'the customer'} on {fmtDay(target.booking_date)}. The customer is refunded in full
              ({formatCurrency(Number(target.amount) + Number(target.platform_fee))}) and both people are notified.
            </p>
            <Textarea label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setTarget(null)} disabled={busy}>Keep booking</Button>
              <Button variant="error" loading={busy} onClick={cancel}>Cancel booking</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
