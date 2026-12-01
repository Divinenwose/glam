import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, CheckCheck, Calendar, MessageSquare, CreditCard, Star, Trash2, Wallet, UserCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Badge, Button, EmptyState, LoadingSpinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'

const iconMap = { booking: Calendar, message: MessageSquare, payment: CreditCard, review: Star, payout: Wallet, account: UserCheck }

export default function NotificationsPage() {
  const { user, role } = useAuth()
  const navigate = useNavigate()

  const { data, loading, error, refetch, setData } = useLiveQuery(
    async () => {
      const { data: rows, error: err } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100)
      if (err) throw err
      return rows || []
    },
    [user?.id],
    { enabled: !!user?.id, realtime: [{ table: 'notifications', filter: `user_id=eq.${user?.id}` }] },
  )
  const notifications = data || []
  const unread = notifications.filter((n) => !n.is_read).length

  const markRead = async (n) => {
    if (n.is_read) return
    setData((list) => (list || []).map((x) => (x.id === n.id ? { ...x, is_read: true } : x)))
    await supabase.from('notifications').update({ is_read: true }).eq('id', n.id)
  }

  const markAllAsRead = async () => {
    const { error: err } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false)
    if (err) return toast.error('Could not update notifications.')
    refetch()
  }

  const remove = async (n) => {
    const { error: err } = await supabase.from('notifications').delete().eq('id', n.id)
    if (err) return toast.error('Could not delete this notification.')
    refetch()
  }

  const clearAll = async () => {
    if (!window.confirm('Delete all notifications?')) return
    const { error: err } = await supabase.from('notifications').delete().eq('user_id', user.id)
    if (err) return toast.error('Could not clear notifications.')
    refetch()
  }

  const open = async (n) => {
    await markRead(n)
    if (n.data?.booking_id) {
      navigate(role === 'stylist' ? '/stylist/bookings' : role === 'admin' ? '/admin/bookings' : `/bookings/${n.data.booking_id}`)
    } else if (n.data?.payment_id && role === 'admin') {
      navigate('/admin/payments')
    } else if (n.type === 'payout' && role === 'stylist') {
      navigate('/stylist/earnings')
    } else if (n.data?.review_id && role === 'stylist') {
      navigate('/stylist/reviews')
    }
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-white mb-2">Notifications</h1>
          <p className="text-neutral-400">Stay updated on your bookings, payments and more.</p>
        </div>
        {notifications.length > 0 && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={markAllAsRead} disabled={unread === 0}><CheckCheck className="w-4 h-4 mr-2" />Mark all as read</Button>
            <Button variant="ghost" onClick={clearAll}><Trash2 className="w-4 h-4 mr-2" />Clear all</Button>
          </div>
        )}
      </motion.div>

      {error ? (
        <Card className="p-6 text-center text-red-300">We couldn't load your notifications. Please refresh the page.</Card>
      ) : loading ? (
        <div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div>
      ) : notifications.length === 0 ? (
        <Card><EmptyState icon={Bell} title="You're all caught up" description="New booking updates, payments and reviews will appear here instantly." /></Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n, index) => {
            const Icon = iconMap[n.type] || Bell
            return (
              <motion.div key={n.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.05 }}>
                <Card className={`p-4 ${!n.is_read ? 'border-l-4 border-l-burgundy-500 bg-burgundy-900/10' : ''}`}>
                  <div className="flex items-start gap-4">
                    <button onClick={() => open(n)} className="flex items-start gap-4 flex-1 text-left min-w-0">
                      <div className={`p-2 rounded-lg ${!n.is_read ? 'bg-burgundy-900/30' : 'bg-neutral-800'}`}>
                        <Icon className={`w-5 h-5 ${!n.is_read ? 'text-gold-400' : 'text-neutral-400'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h3 className={`font-medium ${!n.is_read ? 'text-white' : 'text-neutral-300'}`}>{n.title}</h3>
                            <p className="text-sm text-neutral-400">{n.message}</p>
                          </div>
                          {!n.is_read && <Badge variant="primary" className="flex-shrink-0">New</Badge>}
                        </div>
                        <p className="text-xs text-neutral-500 mt-2">{new Date(n.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                      </div>
                    </button>
                    <button onClick={() => remove(n)} className="p-2 text-neutral-500 hover:text-red-400" aria-label="Delete notification"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
