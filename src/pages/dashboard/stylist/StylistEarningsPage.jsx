import { useState } from 'react'
import { motion } from 'framer-motion'
import { Banknote, Hourglass, CalendarDays, TrendingUp, ArrowDownLeft, ArrowUpRight, Landmark, Receipt } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Modal, Input, StatsCard, EmptyState } from '../../../components/ui'
import { formatCurrency } from '../../../utils/helpers'
import { toLocalISODate } from '../../../lib/payments'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery, unwrap } from '../../../hooks/useLiveQuery'
import { useAuth } from '../../../context/AuthContext'
import { useMyStylist, fmtDay, PageLoading, NoStylistProfile } from './stylistShared'

const MIN_WITHDRAWAL = 1000

const WITHDRAWAL_STATUS = {
  pending: { variant: 'warning', label: 'Pending payout' },
  completed: { variant: 'success', label: 'Paid' },
  failed: { variant: 'error', label: 'Declined' },
}

const maskAccount = (n) => (n ? `•••• •••• ${String(n).slice(-4)}` : '')

export default function StylistEarningsPage() {
  const { user } = useAuth()
  const { stylist, loading } = useMyStylist()
  const [amount, setAmount] = useState('')
  const [withdrawing, setWithdrawing] = useState(false)
  const [showBank, setShowBank] = useState(false)
  const [bank, setBank] = useState({ bank_name: '', account_number: '', account_name: '' })
  const [bankErrors, setBankErrors] = useState({})
  const [savingBank, setSavingBank] = useState(false)

  const { data, loading: loadingData, refetch } = useLiveQuery(
    async () => {
      const [balance, bookings, withdrawals, account] = await Promise.all([
        supabase.rpc('stylist_balance'),
        supabase.from('bookings').select('id, service_name, booking_date, status, stylist_earnings, completed_at').eq('stylist_id', stylist.id).in('status', ['confirmed', 'in_progress', 'completed']).order('booking_date', { ascending: false }),
        supabase.from('payments').select('id, amount, status, created_at, metadata').eq('user_id', user.id).eq('type', 'withdrawal').order('created_at', { ascending: false }),
        supabase.from('stylist_payout_accounts').select('*').eq('stylist_id', stylist.id).maybeSingle(),
      ])
      return {
        balance: unwrap(balance) || { earned: 0, paid_out: 0, pending_withdrawals: 0, available: 0 },
        bookings: unwrap(bookings),
        withdrawals: unwrap(withdrawals),
        account: unwrap(account),
      }
    },
    [stylist?.id, user?.id],
    {
      enabled: !!stylist && !!user,
      realtime: [{ table: 'bookings', filter: `stylist_id=eq.${stylist?.id}` }, { table: 'payments', filter: `user_id=eq.${user?.id}` }],
    },
  )

  if (loading || loadingData) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  if (!data) return <Card><EmptyState icon={Receipt} title="Could not load your earnings" description="Please refresh the page and try again." /></Card>

  const { balance, bookings, withdrawals, account } = data
  const completed = bookings.filter((b) => b.status === 'completed')
  const pendingEarnings = bookings.filter((b) => b.status !== 'completed').reduce((s, b) => s + Number(b.stylist_earnings), 0)
  const monthPrefix = toLocalISODate(new Date()).slice(0, 7)
  const monthEarned = completed
    .filter((b) => (b.completed_at ? toLocalISODate(new Date(b.completed_at)) : b.booking_date).startsWith(monthPrefix))
    .reduce((s, b) => s + Number(b.stylist_earnings), 0)

  const stats = [
    { title: 'Available to withdraw', value: formatCurrency(balance.available), icon: Banknote },
    { title: 'Coming (confirmed bookings)', value: formatCurrency(pendingEarnings), icon: Hourglass },
    { title: 'Earned this month', value: formatCurrency(monthEarned), icon: CalendarDays },
    { title: 'Total earned', value: formatCurrency(balance.earned), icon: TrendingUp },
  ]

  const openBank = () => {
    setBank({ bank_name: account?.bank_name || '', account_number: account?.account_number || '', account_name: account?.account_name || '' })
    setBankErrors({})
    setShowBank(true)
  }

  const saveBank = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!bank.bank_name.trim()) errs.bank_name = 'Enter your bank name'
    if (!/^\d{10}$/.test(bank.account_number)) errs.account_number = 'Account number must be 10 digits'
    if (!bank.account_name.trim()) errs.account_name = 'Enter the name on the account'
    setBankErrors(errs)
    if (Object.keys(errs).length) return
    setSavingBank(true)
    const { error } = await supabase.from('stylist_payout_accounts').upsert({
      stylist_id: stylist.id,
      bank_name: bank.bank_name.trim(),
      account_number: bank.account_number,
      account_name: bank.account_name.trim(),
      updated_at: new Date().toISOString(),
    })
    setSavingBank(false)
    if (error) { toast.error(error.message || 'Could not save your bank details'); return }
    toast.success('Bank details saved')
    setShowBank(false)
    refetch()
  }

  const withdraw = async (e) => {
    e.preventDefault()
    const value = Number(amount)
    if (!account) { toast.error('Add your bank account first'); return }
    if (!Number.isFinite(value) || value < MIN_WITHDRAWAL) { toast.error(`The minimum withdrawal is ${formatCurrency(MIN_WITHDRAWAL)}`); return }
    if (value > balance.available) { toast.error(`You can withdraw up to ${formatCurrency(balance.available)} right now`); return }
    setWithdrawing(true)
    const { error } = await supabase.rpc('request_withdrawal', { p_amount: value })
    setWithdrawing(false)
    if (error) { toast.error(error.message || 'Could not request the withdrawal'); return }
    toast.success('Withdrawal requested. Our team will pay it out to your bank account.')
    setAmount('')
    refetch()
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Earnings</h1>
        <p className="text-neutral-400">Your income from completed bookings, and withdrawals to your bank.</p>
      </motion.div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => <StatsCard key={s.title} {...s} index={i} />)}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-semibold text-white mb-4">Withdraw money</h2>
          <div className="grid sm:grid-cols-2 gap-4 mb-5">
            <div className="p-4 rounded-xl bg-burgundy-900/20">
              <p className="text-sm text-neutral-400">Available balance</p>
              <p className="text-3xl font-bold text-gold-400">{formatCurrency(balance.available)}</p>
            </div>
            <div className="p-4 rounded-xl bg-neutral-800">
              <p className="text-sm text-neutral-400">Withdrawals pending payout</p>
              <p className="text-3xl font-bold text-white">{formatCurrency(balance.pending_withdrawals)}</p>
            </div>
          </div>
          <form onSubmit={withdraw} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[180px]">
              <Input
                label="Amount (₦)"
                type="number"
                inputMode="numeric"
                min={MIN_WITHDRAWAL}
                step="100"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Min ${MIN_WITHDRAWAL.toLocaleString()}`}
              />
            </div>
            <Button type="button" variant="outline" onClick={() => setAmount(String(Math.floor(balance.available)))} disabled={balance.available < MIN_WITHDRAWAL}>Max</Button>
            <Button type="submit" loading={withdrawing} disabled={!account || balance.available < MIN_WITHDRAWAL}>Request withdrawal</Button>
          </form>
          <p className="text-xs text-neutral-400 mt-3">
            Minimum {formatCurrency(MIN_WITHDRAWAL)}. Earnings become available once you mark a booking as completed.
            Withdrawals are reviewed and paid out manually by our team to your bank account, usually within a few business days.
          </p>
          {!account && <p className="text-sm text-gold-400 mt-3">Add your bank account on the right to withdraw.</p>}
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Landmark className="w-5 h-5 text-gold-400" />
            <h3 className="font-medium text-white">Bank account</h3>
          </div>
          {account ? (
            <div className="p-3 rounded-lg bg-neutral-800 mb-4">
              <p className="font-medium text-white">{maskAccount(account.account_number)}</p>
              <p className="text-sm text-neutral-300">{account.account_name}</p>
              <p className="text-sm text-neutral-400">{account.bank_name}</p>
            </div>
          ) : (
            <p className="text-sm text-neutral-400 mb-4">No bank account yet. We pay your withdrawals into it.</p>
          )}
          <Button variant="outline" className="w-full" onClick={openBank}>{account ? 'Update bank details' : 'Add bank account'}</Button>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-semibold text-white mb-4">Earnings from bookings</h2>
          {completed.length === 0 ? (
            <EmptyState icon={Receipt} title="No earnings yet" description="Completed bookings and what you earned from each will be listed here." />
          ) : (
            <div className="space-y-3">
              {completed.slice(0, 20).map((b) => (
                <div key={b.id} className="flex items-center justify-between p-4 rounded-lg bg-neutral-800">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-900/30"><ArrowDownLeft className="w-4 h-4 text-emerald-400" /></div>
                    <div>
                      <p className="font-medium text-white">{b.service_name}</p>
                      <p className="text-xs text-neutral-400">{fmtDay(b.booking_date)}</p>
                    </div>
                  </div>
                  <p className="font-medium text-emerald-400">+{formatCurrency(b.stylist_earnings)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="font-semibold text-white mb-4">Withdrawal history</h2>
          {withdrawals.length === 0 ? (
            <EmptyState icon={ArrowUpRight} title="No withdrawals yet" description="When you request a payout it is tracked here." />
          ) : (
            <div className="space-y-3">
              {withdrawals.map((w) => {
                const s = WITHDRAWAL_STATUS[w.status] || WITHDRAWAL_STATUS.pending
                return (
                  <div key={w.id} className="flex items-center justify-between p-4 rounded-lg bg-neutral-800 gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-gold-900/30"><ArrowUpRight className="w-4 h-4 text-gold-400" /></div>
                      <div>
                        <p className="font-medium text-white">{formatCurrency(w.amount)}</p>
                        <p className="text-xs text-neutral-400">
                          {new Date(w.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          {w.metadata?.account_number ? ` • ${maskAccount(w.metadata.account_number)}` : ''}
                        </p>
                        {w.status === 'failed' && w.metadata?.admin_note && <p className="text-xs text-red-300/80">Note: {w.metadata.admin_note}</p>}
                      </div>
                    </div>
                    <Badge variant={s.variant}>{s.label}</Badge>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      <Modal isOpen={showBank} onClose={() => !savingBank && setShowBank(false)} title="Bank account for payouts" size="md">
        <form onSubmit={saveBank} className="space-y-4">
          <Input label="Bank name" value={bank.bank_name} onChange={(e) => setBank({ ...bank, bank_name: e.target.value })} error={bankErrors.bank_name} placeholder="e.g. GTBank" />
          <Input
            label="Account number (10 digits)"
            inputMode="numeric"
            maxLength={10}
            value={bank.account_number}
            onChange={(e) => setBank({ ...bank, account_number: e.target.value.replace(/\D/g, '') })}
            error={bankErrors.account_number}
          />
          <Input label="Account name" value={bank.account_name} onChange={(e) => setBank({ ...bank, account_name: e.target.value })} error={bankErrors.account_name} placeholder="Name exactly as on the account" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowBank(false)} disabled={savingBank}>Cancel</Button>
            <Button type="submit" loading={savingBank}>Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
