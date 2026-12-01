import { motion } from 'framer-motion'
import { AlertCircle } from 'lucide-react'
import { LoadingSpinner } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { formatDate } from '../../../utils/helpers'

export function PageHeader({ title, subtitle, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div>
        <h1 className="text-2xl font-display font-bold text-white mb-2">{title}</h1>
        {subtitle && <p className="text-neutral-400">{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  )
}

export const Th = ({ children, right }) => (
  <th className={`px-6 py-3 text-xs font-medium text-neutral-400 uppercase ${right ? 'text-right' : 'text-left'}`}>{children}</th>
)

export function LoadingBlock() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  )
}

export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="card p-6 flex items-start gap-3 text-red-300">
      <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">Could not load this page</p>
        <p className="text-sm text-neutral-400">{error?.message || 'Something went wrong.'}</p>
        {onRetry && <button onClick={onRetry} className="mt-2 text-sm text-gold-400 underline">Try again</button>}
      </div>
    </div>
  )
}

/** Fetch a table, throwing on error. */
export async function select(table, columns = '*', build) {
  let q = supabase.from(table).select(columns)
  if (build) q = build(q)
  const { data, error } = await q
  if (error) throw error
  return data ?? []
}

export const byId = (rows, key = 'id') => Object.fromEntries((rows || []).map((r) => [r[key], r]))

// Plain 'YYYY-MM-DD' dates: read at noon so no timezone can shift the day
export const fmtDay = (d) => (d ? formatDate(`${String(d).slice(0, 10)}T12:00:00`, { month: 'short' }) : '—')
export const fmtStamp = (ts) => (ts ? formatDate(ts, { month: 'short' }) : '—')
export function fmtTime(t) {
  if (!t) return ''
  const [h, m] = String(t).split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

export const BOOKING_BADGE = {
  pending: 'warning',
  confirmed: 'primary',
  in_progress: 'primary',
  completed: 'success',
  cancelled: 'error',
  refunded: 'default',
}
export const statusLabel = (s) => String(s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
