import { useState } from 'react'
import { motion } from 'framer-motion'
import { Search, Users } from 'lucide-react'
import { Card, Avatar, EmptyState } from '../../../components/ui'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { formatCurrency } from '../../../utils/helpers'
import { PageHeader, Th, LoadingBlock, ErrorBlock, select, fmtStamp } from './adminShared'

async function load() {
  const [customers, bookings] = await Promise.all([
    select('profiles', 'id, full_name, email, phone, avatar_url, created_at', (q) => q.eq('role', 'customer').order('created_at', { ascending: false })),
    select('bookings', 'customer_id, amount, platform_fee, status'),
  ])
  const stats = {}
  bookings.forEach((b) => {
    const s = (stats[b.customer_id] ||= { count: 0, spent: 0 })
    s.count += 1
    if (['pending', 'confirmed', 'in_progress', 'completed'].includes(b.status)) s.spent += Number(b.amount) + Number(b.platform_fee)
  })
  return customers.map((c) => ({ ...c, bookings: stats[c.id]?.count || 0, spent: stats[c.id]?.spent || 0 }))
}

export default function AdminCustomersPage() {
  const [search, setSearch] = useState('')
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['profiles', 'bookings'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const q = search.trim().toLowerCase()
  const rows = data.filter((c) => !q || [c.full_name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q)))

  return (
    <div className="space-y-6">
      <PageHeader title="Customers" subtitle={`${data.length} registered customer${data.length === 1 ? '' : 's'}.`} />

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
        <input className="input pl-10" placeholder="Search by name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Users} title={data.length ? 'No customers match your search' : 'No customers yet'} description={data.length ? undefined : 'Customers appear here after they sign up.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-800">
                <tr><Th>Customer</Th><Th>Phone</Th><Th>Bookings</Th><Th>Total spent</Th><Th>Joined</Th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-700">
                {rows.map((c, i) => (
                  <motion.tr key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 10) * 0.02 }} className="hover:bg-neutral-800">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar src={c.avatar_url} alt={c.full_name} size="sm" />
                        <div>
                          <p className="font-medium text-white">{c.full_name || 'Unnamed'}</p>
                          <p className="text-sm text-neutral-400">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-neutral-300">{c.phone || '—'}</td>
                    <td className="px-6 py-4 text-white">{c.bookings}</td>
                    <td className="px-6 py-4 text-white">{formatCurrency(c.spent)}</td>
                    <td className="px-6 py-4 text-neutral-400">{fmtStamp(c.created_at)}</td>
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
