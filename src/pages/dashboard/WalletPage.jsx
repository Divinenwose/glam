import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Receipt, Banknote, Undo2 } from 'lucide-react'
import { Card, Badge, EmptyState, Button, LoadingSpinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { formatCurrency } from '../../utils/helpers'

const CHANNEL = { card: 'Card', bank_transfer: 'Bank transfer', ussd: 'USSD', mobile_money: 'Mobile money' }
const STATUS = { completed: ['success', 'Paid'], refunded: ['secondary', 'Refunded'], pending: ['warning', 'Pending'], failed: ['error', 'Failed'] }

export default function WalletPage() {
  const { user } = useAuth()
  const { data, loading, error } = useLiveQuery(
    async () => {
      const { data: rows, error: err } = await supabase
        .from('payments')
        .select('id, type, amount, status, reference, payment_method, created_at, paid_at')
        .eq('user_id', user.id)
        .in('type', ['booking_payment', 'refund'])
        .order('created_at', { ascending: false })
        .limit(200)
      if (err) throw err
      return rows || []
    },
    [user?.id],
    { enabled: !!user?.id, realtime: [{ table: 'payments', filter: `user_id=eq.${user?.id}` }] },
  )
  const payments = data || []
  // A refunded booking payment stays in the list as "Refunded"; count what was really charged
  const charged = payments.filter((p) => p.type === 'booking_payment' && ['completed', 'refunded'].includes(p.status)).reduce((s, p) => s + Number(p.amount), 0)
  const refunded = payments.filter((p) => p.type === 'refund').reduce((s, p) => s + Number(p.amount), 0)
  const visible = payments.filter((p) => !(p.type === 'booking_payment' && ['pending', 'failed'].includes(p.status)))

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Payments</h1>
        <p className="text-neutral-400">Your payment and refund history.</p>
      </motion.div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-5"><div className="flex items-center gap-2 text-neutral-400 text-sm mb-2"><Banknote className="w-4 h-4" />Total paid</div><p className="text-2xl font-bold text-white">{formatCurrency(charged)}</p></Card>
        <Card className="p-5"><div className="flex items-center gap-2 text-neutral-400 text-sm mb-2"><Undo2 className="w-4 h-4" />Total refunded</div><p className="text-2xl font-bold text-emerald-400">{formatCurrency(refunded)}</p></Card>
        <Card className="p-5"><div className="flex items-center gap-2 text-neutral-400 text-sm mb-2"><Receipt className="w-4 h-4" />Net spent</div><p className="text-2xl font-bold text-white">{formatCurrency(Math.max(0, charged - refunded))}</p></Card>
      </div>

      <Card className="p-6">
        <h2 className="font-medium text-white mb-4">Transactions</h2>
        {error ? (
          <p className="text-red-300 text-center py-6">We couldn't load your payments. Please refresh the page.</p>
        ) : loading ? (
          <div className="py-10 flex justify-center"><LoadingSpinner /></div>
        ) : visible.length === 0 ? (
          <EmptyState icon={Receipt} title="No payments yet" description="When you book a stylist, your receipts will show up here."
            action={<Link to="/stylists"><Button>Find a stylist</Button></Link>} />
        ) : (
          <div className="space-y-3">
            {visible.map((tx) => {
              const isRefund = tx.type === 'refund'
              const [variant, label] = STATUS[tx.status] || ['secondary', tx.status]
              return (
                <div key={tx.id} className="flex items-center justify-between gap-3 p-4 rounded-lg bg-neutral-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2 rounded-lg ${isRefund ? 'bg-emerald-900/30' : 'bg-neutral-700'}`}>
                      {isRefund ? <ArrowDownLeft className="w-4 h-4 text-emerald-400" /> : <ArrowUpRight className="w-4 h-4 text-neutral-400" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-white">{isRefund ? 'Refund' : 'Booking payment'}</p>
                      <p className="text-xs text-neutral-400 truncate">
                        {new Date(tx.paid_at || tx.created_at).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                        {tx.payment_method && ` · ${CHANNEL[tx.payment_method] || tx.payment_method}`}
                        {tx.reference && ` · ${tx.reference}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`font-medium ${isRefund ? 'text-emerald-400' : 'text-white'}`}>{isRefund ? '+' : ''}{formatCurrency(tx.amount)}</p>
                    {!isRefund && <Badge variant={variant} className="mt-1">{label}</Badge>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
