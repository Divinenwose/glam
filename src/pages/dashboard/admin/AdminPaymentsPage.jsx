import { useState } from 'react'
import { motion } from 'framer-motion'
import { CreditCard, ArrowDownLeft, ArrowUpRight, Wallet, AlertTriangle, Banknote } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Modal, Textarea, EmptyState } from '../../../components/ui'
import { StatsCard } from '../../../components/ui/StatsCard'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { formatCurrency } from '../../../utils/helpers'
import { PageHeader, Th, LoadingBlock, ErrorBlock, select, byId, fmtStamp, statusLabel } from './adminShared'

async function load() {
  const [payments, profiles] = await Promise.all([
    select('payments', '*', (q) => q.order('created_at', { ascending: false })),
    select('profiles', 'id, full_name, email'),
  ])
  const pm = byId(profiles)
  return payments.map((p) => ({ ...p, person: pm[p.user_id] }))
}

const BADGE = { completed: 'success', pending: 'warning', failed: 'error', refunded: 'default' }
const sum = (rows) => rows.reduce((t, p) => t + Number(p.amount || 0), 0)

export default function AdminPaymentsPage() {
  const [tab, setTab] = useState('payments')
  const [target, setTarget] = useState(null) // { payment, paid }
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['payments'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const money = data.filter((p) => p.type === 'booking_payment' || p.type === 'refund')
  const withdrawals = data.filter((p) => p.type === 'withdrawal')
    .sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1))
  const issues = money.filter((p) => p.metadata?.refund_error && p.status !== 'refunded')

  const received = sum(data.filter((p) => p.type === 'booking_payment' && ['completed', 'refunded'].includes(p.status)))
  const refunded = sum(data.filter((p) => p.type === 'refund' && p.status === 'completed'))
  const pendingWd = sum(withdrawals.filter((p) => p.status === 'pending'))
  const paidOut = sum(withdrawals.filter((p) => p.status === 'completed'))

  const resolve = async () => {
    setBusy(true)
    const { error: err } = await supabase.rpc('admin_resolve_withdrawal', { p_payment: target.payment.id, p_paid: target.paid, p_note: note.trim() || null })
    setBusy(false)
    if (err) return toast.error(err.message || 'Could not update the withdrawal')
    toast.success(target.paid ? 'Marked as paid. The stylist has been notified.' : 'Withdrawal declined. The money is back in their balance.')
    setTarget(null); setNote(''); refetch()
  }

  const rows = tab === 'payments' ? money : withdrawals

  return (
    <div className="space-y-6">
      <PageHeader title="Payments" subtitle="Customer payments, refunds and stylist withdrawals, live." />

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatsCard title="Received from customers" value={formatCurrency(received)} icon={ArrowDownLeft} index={0} />
        <StatsCard title="Refunded" value={formatCurrency(refunded)} icon={ArrowUpRight} index={1} />
        <StatsCard title="Withdrawals waiting" value={formatCurrency(pendingWd)} icon={Wallet} index={2} />
        <StatsCard title="Paid out to stylists" value={formatCurrency(paidOut)} icon={Banknote} index={3} />
      </div>

      {issues.length > 0 && (
        <Card className="p-4 border-red-500/40">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 shrink-0" />
            <div className="text-sm text-neutral-300">
              <p className="font-medium text-white">Refund needs attention ({issues.length})</p>
              <p>The automatic refund failed for the payments marked below. Open the transaction in your Paystack dashboard (Transactions, then search the reference) and refund it there.</p>
            </div>
          </div>
        </Card>
      )}

      <div className="flex gap-2">
        {[['payments', 'Payments & refunds'], ['withdrawals', `Withdrawals${withdrawals.some((w) => w.status === 'pending') ? ' •' : ''}`]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-sm border transition-colors ${tab === id ? 'bg-burgundy-700 border-gold-500/50 text-white' : 'border-neutral-700 text-neutral-400 hover:text-white'}`}>
            {label}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={CreditCard} title={tab === 'payments' ? 'No payments yet' : 'No withdrawal requests'} description={tab === 'payments' ? 'Payments appear here as customers pay.' : 'Requests from stylists show up here.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-800">
                <tr>
                  <Th>Reference</Th><Th>{tab === 'payments' ? 'Customer' : 'Stylist'}</Th>
                  <Th>{tab === 'payments' ? 'Type' : 'Bank details'}</Th><Th>Amount</Th><Th>Status</Th><Th>Date</Th>
                  {tab === 'withdrawals' && <Th right>Actions</Th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-700">
                {rows.map((p, i) => {
                  const flagged = p.metadata?.refund_error && p.status !== 'refunded'
                  return (
                    <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 10) * 0.02 }}
                      className={flagged ? 'bg-red-900/10' : 'hover:bg-neutral-800'}>
                      <td className="px-6 py-4 font-mono text-xs text-neutral-300">{p.reference || '—'}</td>
                      <td className="px-6 py-4"><p className="text-white">{p.person?.full_name || '—'}</p><p className="text-xs text-neutral-500">{p.person?.email}</p></td>
                      {tab === 'payments' ? (
                        <td className="px-6 py-4 text-neutral-300">
                          {p.type === 'refund' ? 'Refund' : 'Booking payment'}
                          {flagged && <p className="text-xs text-red-300 mt-1">Refund needs attention: {String(p.metadata.refund_error)}</p>}
                        </td>
                      ) : (
                        <td className="px-6 py-4 text-sm text-neutral-300">
                          <p>{p.metadata?.bank_name}</p>
                          <p className="font-mono">{p.metadata?.account_number}</p>
                          <p className="text-neutral-500">{p.metadata?.account_name}</p>
                        </td>
                      )}
                      <td className={`px-6 py-4 font-medium ${p.type === 'refund' ? 'text-emerald-400' : 'text-white'}`}>{formatCurrency(p.amount)}</td>
                      <td className="px-6 py-4"><Badge variant={BADGE[p.status]}>{tab === 'withdrawals' && p.status === 'completed' ? 'Paid' : statusLabel(p.status)}</Badge></td>
                      <td className="px-6 py-4 text-neutral-400">{fmtStamp(p.created_at)}</td>
                      {tab === 'withdrawals' && (
                        <td className="px-6 py-4 text-right">
                          {p.status === 'pending' && (
                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="success" onClick={() => setTarget({ payment: p, paid: true })}>Mark as paid</Button>
                              <Button size="sm" variant="outline" onClick={() => setTarget({ payment: p, paid: false })}>Decline</Button>
                            </div>
                          )}
                        </td>
                      )}
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal isOpen={!!target} onClose={() => !busy && setTarget(null)} title={target?.paid ? 'Mark withdrawal as paid?' : 'Decline withdrawal?'}>
        {target && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-300">
              {target.paid
                ? <>Only confirm after you have sent <b>{formatCurrency(target.payment.amount)}</b> by bank transfer to {target.payment.metadata?.account_name} ({target.payment.metadata?.bank_name} {target.payment.metadata?.account_number}).</>
                : <>The stylist will be told it was declined and the {formatCurrency(target.payment.amount)} returns to their available balance.</>}
            </p>
            <Textarea label="Note to the stylist (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setTarget(null)} disabled={busy}>Back</Button>
              <Button variant={target.paid ? 'success' : 'error'} loading={busy} onClick={resolve}>{target.paid ? 'Yes, it is paid' : 'Decline'}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
