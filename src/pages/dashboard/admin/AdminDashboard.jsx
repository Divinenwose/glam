import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Users, Scissors, Calendar, Banknote, Wallet, LifeBuoy, AlertTriangle, UserCheck, ArrowRight, TrendingUp } from 'lucide-react'
import { Card, Badge, EmptyState } from '../../../components/ui'
import { StatsCard, DashboardChartCard } from '../../../components/ui/StatsCard'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { formatCurrency } from '../../../utils/helpers'
import { PageHeader, LoadingBlock, ErrorBlock, select, byId, fmtDay, fmtTime, BOOKING_BADGE, statusLabel } from './adminShared'

async function load() {
  const [profiles, stylists, bookings, payments, tickets] = await Promise.all([
    select('profiles', 'id, full_name, role, created_at'),
    select('stylists', 'id, user_id, business_name, is_verified, is_suspended, created_at'),
    select('bookings', 'id, customer_id, stylist_id, service_name, booking_date, booking_time, status, amount, platform_fee, created_at', (q) => q.order('created_at', { ascending: false })),
    select('payments', 'id, user_id, type, status, amount, reference, metadata, created_at'),
    select('support_tickets', 'id, subject, status, created_at'),
  ])
  return { profiles, stylists, bookings, payments, tickets }
}

function monthBuckets(bookings) {
  const now = new Date()
  const months = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en-US', { month: 'short' }), count: 0 })
  }
  bookings.forEach((b) => {
    const d = new Date(b.created_at)
    const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`)
    if (m) m.count += 1
  })
  return months
}

export default function AdminDashboard() {
  const { data, loading, error, refetch } = useLiveQuery(load, [], {
    realtime: ['bookings', 'payments', 'stylists', 'support_tickets', 'profiles'],
  })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const { profiles, stylists, bookings, payments, tickets } = data
  const pmap = byId(profiles)
  const smap = byId(stylists)

  const customers = profiles.filter((p) => p.role === 'customer').length
  const approved = stylists.filter((s) => s.is_verified && !s.is_suspended)
  const pending = stylists.filter((s) => !s.is_verified && !s.is_suspended)
  const completed = bookings.filter((b) => b.status === 'completed')
  const fees = completed.reduce((t, b) => t + Number(b.platform_fee || 0), 0)
  const gross = completed.reduce((t, b) => t + Number(b.amount || 0) + Number(b.platform_fee || 0), 0)
  const openBookings = bookings.filter((b) => ['pending', 'confirmed', 'in_progress'].includes(b.status)).length
  const pendingWd = payments.filter((p) => p.type === 'withdrawal' && p.status === 'pending')
  const refundIssues = payments.filter((p) => p.metadata?.refund_error && p.status !== 'refunded')
  const openTickets = tickets.filter((t) => t.status !== 'resolved')
  const months = monthBuckets(bookings)
  const maxMonth = Math.max(...months.map((m) => m.count), 0)

  const stats = [
    { title: 'Customers', value: customers, icon: Users },
    { title: 'Approved stylists', value: approved.length, icon: Scissors },
    { title: 'Active bookings', value: openBookings, icon: Calendar },
    { title: 'Platform fees earned', value: formatCurrency(fees), icon: Banknote },
    { title: 'Completed volume', value: formatCurrency(gross), icon: TrendingUp },
    { title: 'Pending withdrawals', value: formatCurrency(pendingWd.reduce((t, p) => t + Number(p.amount), 0)), icon: Wallet },
  ]

  const attention = [
    ...pending.map((s) => ({ key: `s${s.id}`, icon: UserCheck, text: `${s.business_name} is waiting for approval`, to: '/admin/stylists' })),
    ...pendingWd.map((p) => ({ key: `w${p.id}`, icon: Wallet, text: `${pmap[p.user_id]?.full_name || 'A stylist'} requested a ${formatCurrency(p.amount)} withdrawal`, to: '/admin/payments' })),
    ...refundIssues.map((p) => ({ key: `r${p.id}`, icon: AlertTriangle, text: `Refund needs attention (${p.reference})`, to: '/admin/payments' })),
    ...openTickets.map((t) => ({ key: `t${t.id}`, icon: LifeBuoy, text: `Support: ${t.subject}`, to: '/admin/support' })),
  ]

  const recent = bookings.slice(0, 6)

  return (
    <div className="space-y-6">
      <PageHeader title="Admin Dashboard" subtitle="Live overview of Hairlium Glam." />

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {stats.map((s, i) => <StatsCard key={s.title} {...s} index={i} />)}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
            <h3 className="font-semibold text-white">Recent bookings</h3>
            <Link to="/admin/bookings" className="text-sm text-gold-400 flex items-center gap-1">View all <ArrowRight className="w-4 h-4" /></Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState icon={Calendar} title="No bookings yet" description="Bookings appear here as soon as customers pay." />
          ) : (
            <div className="divide-y divide-neutral-800">
              {recent.map((b) => (
                <div key={b.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">{b.service_name || 'Service'} · {smap[b.stylist_id]?.business_name || 'Stylist'}</p>
                    <p className="text-sm text-neutral-400 truncate">{pmap[b.customer_id]?.full_name || 'Customer'} · {fmtDay(b.booking_date)} {fmtTime(b.booking_time)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-white font-medium">{formatCurrency(Number(b.amount) + Number(b.platform_fee))}</p>
                    <Badge variant={BOOKING_BADGE[b.status]}>{statusLabel(b.status)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="p-4 border-b border-neutral-800"><h3 className="font-semibold text-white">Needs your attention</h3></div>
          {attention.length === 0 ? (
            <p className="p-6 text-neutral-400 text-sm">All clear. Nothing is waiting for you.</p>
          ) : (
            <div className="divide-y divide-neutral-800 max-h-96 overflow-y-auto">
              {attention.map((a, i) => (
                <motion.div key={a.key} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
                  <Link to={a.to} className="flex items-start gap-3 p-4 hover:bg-neutral-800/60">
                    <a.icon className="w-4 h-4 mt-1 text-gold-400 shrink-0" />
                    <span className="text-sm text-neutral-200">{a.text}</span>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {maxMonth > 0 && (
        <DashboardChartCard title="Bookings per month (last 6 months)">
          <div className="flex items-end gap-3 h-40">
            {months.map((m) => (
              <div key={m.key} className="flex-1 flex flex-col items-center justify-end gap-2 h-full">
                <span className="text-xs text-neutral-300">{m.count}</span>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${(m.count / maxMonth) * 100}%` }}
                  className="w-full rounded-t-lg bg-gradient-to-t from-burgundy-700 to-gold-400 min-h-[2px]"
                />
                <span className="text-xs text-neutral-400">{m.label}</span>
              </div>
            ))}
          </div>
        </DashboardChartCard>
      )}
    </div>
  )
}
