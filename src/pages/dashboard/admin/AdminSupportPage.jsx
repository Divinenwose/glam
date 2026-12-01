import { useState } from 'react'
import { motion } from 'framer-motion'
import { LifeBuoy, Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Select, Textarea, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { PageHeader, LoadingBlock, ErrorBlock, select, fmtStamp, statusLabel } from './adminShared'

const load = () => select('support_tickets', '*', (q) => q.order('created_at', { ascending: false }))
const STATUS_BADGE = { open: 'warning', in_progress: 'primary', resolved: 'success' }
const PRIORITY_BADGE = { low: 'default', medium: 'warning', high: 'error' }
const TABS = [['all', 'All'], ['open', 'Open'], ['in_progress', 'In progress'], ['resolved', 'Resolved']]

export default function AdminSupportPage() {
  const [tab, setTab] = useState('open')
  const [openId, setOpenId] = useState(null)
  const [edits, setEdits] = useState({})
  const [busy, setBusy] = useState(null)
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['support_tickets'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const rows = data.filter((t) => tab === 'all' || t.status === tab)
  const edit = (t) => ({ status: t.status, admin_note: t.admin_note || '', ...(edits[t.id] || {}) })
  const setEdit = (t, patch) => setEdits({ ...edits, [t.id]: { ...edit(t), ...patch } })

  const save = async (t) => {
    const e = edit(t)
    setBusy(t.id)
    const { error: err } = await supabase.from('support_tickets').update({ status: e.status, admin_note: e.admin_note.trim() || null }).eq('id', t.id)
    setBusy(null)
    if (err) return toast.error(err.message || 'Could not save')
    toast.success('Ticket updated')
    setEdits(({ [t.id]: _, ...rest }) => rest)
    refetch()
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Support" subtitle="Messages sent through the Contact page." />

      <div className="flex gap-2 flex-wrap">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-sm border transition-colors ${tab === id ? 'bg-burgundy-700 border-gold-500/50 text-white' : 'border-neutral-700 text-neutral-400 hover:text-white'}`}>
            {label}{id !== 'all' && ` (${data.filter((t) => t.status === id).length})`}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState icon={LifeBuoy} title="Nothing here" description={data.length ? 'No tickets in this view.' : 'Messages from the Contact page will appear here.'} /></Card>
      ) : (
        <div className="space-y-3">
          {rows.map((t, i) => {
            const isOpen = openId === t.id
            const e = edit(t)
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
                <Card className="overflow-hidden">
                  <button className="w-full text-left p-4 flex items-start justify-between gap-3" onClick={() => setOpenId(isOpen ? null : t.id)}>
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{t.subject}</p>
                      <p className="text-sm text-neutral-400 truncate">{t.name} · {t.email} · {fmtStamp(t.created_at)}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Badge variant={PRIORITY_BADGE[t.priority]}>{statusLabel(t.priority)}</Badge>
                      <Badge variant={STATUS_BADGE[t.status]}>{statusLabel(t.status)}</Badge>
                    </div>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 space-y-4 border-t border-neutral-800 pt-4">
                      <p className="text-neutral-200 whitespace-pre-wrap text-sm">{t.message}</p>
                      <p className="text-xs text-neutral-500">Type: {statusLabel(t.inquiry_type)}</p>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <Select label="Status" value={e.status} onChange={(ev) => setEdit(t, { status: ev.target.value })}
                          options={[{ value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }, { value: 'resolved', label: 'Resolved' }]} />
                        <Textarea label="Internal note" value={e.admin_note} onChange={(ev) => setEdit(t, { admin_note: ev.target.value })} className="min-h-[60px]" />
                      </div>
                      <div className="flex flex-wrap gap-2 justify-end">
                        <a className="btn-outline btn-sm inline-flex items-center gap-2" href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.subject}`)}`}>
                          <Mail className="w-4 h-4" /> Reply by email
                        </a>
                        <Button size="sm" loading={busy === t.id} onClick={() => save(t)}>Save</Button>
                      </div>
                    </div>
                  )}
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
