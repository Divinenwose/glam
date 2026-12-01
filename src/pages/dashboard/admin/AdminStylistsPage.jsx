import { Fragment, useState } from 'react'
import { motion } from 'framer-motion'
import { Search, Scissors, ChevronDown, ChevronUp, Check, X, Ban, RotateCcw, AlertTriangle, Landmark, Image as ImageIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Avatar, EmptyState, Textarea } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { formatCurrency } from '../../../utils/helpers'
import { PageHeader, Th, LoadingBlock, ErrorBlock, select, byId, fmtStamp } from './adminShared'

async function load() {
  const [stylists, profiles, services, payouts] = await Promise.all([
    select('stylists', '*', (q) => q.order('created_at', { ascending: false })),
    select('profiles', 'id, full_name, email, phone, avatar_url'),
    select('services', 'id, stylist_id, name, category, price, duration_minutes, is_active'),
    select('stylist_payout_accounts', 'stylist_id'),
  ])
  const pmap = byId(profiles)
  const hasPayout = new Set(payouts.map((p) => p.stylist_id))
  return stylists.map((s) => ({
    ...s,
    profile: pmap[s.user_id] || {},
    services: services.filter((v) => v.stylist_id === s.id),
    hasPayout: hasPayout.has(s.id),
  }))
}

const statusOf = (s) => (s.is_suspended ? 'suspended' : s.is_verified ? 'approved' : 'pending')
const BADGE = { pending: 'warning', approved: 'success', suspended: 'error' }
const TABS = [['all', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['suspended', 'Suspended']]

export default function AdminStylistsPage() {
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(null)
  const [notes, setNotes] = useState({})
  const [busy, setBusy] = useState(null)
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['stylists', 'services'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const update = async (s, patch, message) => {
    setBusy(s.id)
    const note = (notes[s.id] ?? s.approval_note ?? '').trim()
    const { error: err } = await supabase.from('stylists').update({ ...patch, approval_note: note || null }).eq('id', s.id)
    setBusy(null)
    if (err) return toast.error(err.message || 'Could not update the stylist')
    toast.success(message)
    refetch()
  }

  const q = search.trim().toLowerCase()
  const rows = data.filter((s) =>
    (tab === 'all' || statusOf(s) === tab) &&
    (!q || [s.business_name, s.profile.full_name, s.profile.email, s.city].some((v) => v?.toLowerCase().includes(q))))
  const pendingCount = data.filter((s) => statusOf(s) === 'pending').length

  return (
    <div className="space-y-6">
      <PageHeader title="Stylists" subtitle={pendingCount ? `${pendingCount} waiting for your approval.` : 'Approve stylists before customers can see and book them.'} />

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${tab === id ? 'bg-burgundy-700 border-gold-500/50 text-white' : 'border-neutral-700 text-neutral-400 hover:text-white'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input className="input pl-10" placeholder="Search stylists" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Scissors} title={data.length ? 'No stylists match' : 'No stylists yet'} description={data.length ? undefined : 'Stylists appear here after they sign up.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-800">
                <tr><Th>Stylist</Th><Th>City</Th><Th>Services</Th><Th>Rating</Th><Th>Status</Th><Th right>Details</Th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-700">
                {rows.map((s) => {
                  const st = statusOf(s)
                  const isOpen = open === s.id
                  return (
                    <Fragment key={s.id}>
                      <tr className="hover:bg-neutral-800">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar src={s.profile.avatar_url} alt={s.profile.full_name || s.business_name} size="md" />
                            <div>
                              <p className="font-medium text-white">{s.business_name}</p>
                              <p className="text-sm text-neutral-400">{s.profile.full_name} · {s.profile.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-neutral-300">{s.city || '—'}</td>
                        <td className="px-6 py-4 text-white">{s.services.filter((v) => v.is_active).length}</td>
                        <td className="px-6 py-4 text-neutral-300">{s.rating_count ? `${Number(s.rating_avg).toFixed(1)} (${s.rating_count})` : 'No reviews'}</td>
                        <td className="px-6 py-4"><Badge variant={BADGE[st]}>{st[0].toUpperCase() + st.slice(1)}</Badge></td>
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => setOpen(isOpen ? null : s.id)} className="inline-flex items-center gap-1 text-gold-400 text-sm">
                            {isOpen ? 'Hide' : 'Review'} {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-neutral-900/60">
                          <td colSpan={6} className="px-6 py-5">
                            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="grid lg:grid-cols-2 gap-6">
                              <div className="space-y-3 text-sm">
                                {s.services.filter((v) => v.is_active).length === 0 && (
                                  <p className="flex items-center gap-2 text-amber-300"><AlertTriangle className="w-4 h-4" /> No active services yet. Customers would have nothing to book.</p>
                                )}
                                <p className="text-neutral-400"><span className="text-neutral-200">Bio:</span> {s.bio || 'Not added yet'}</p>
                                <p className="text-neutral-400"><span className="text-neutral-200">Phone:</span> {s.profile.phone || '—'} · <span className="text-neutral-200">Experience:</span> {s.experience_years || 0} yrs</p>
                                <p className="text-neutral-400"><span className="text-neutral-200">Address:</span> {s.location_address || '—'}{s.city ? `, ${s.city}` : ''}</p>
                                <p className="text-neutral-400">
                                  Home visits: {s.offers_home_service ? 'Yes' : 'No'} · Salon: {s.offers_salon_service ? 'Yes' : 'No'} · Joined {fmtStamp(s.created_at)}
                                </p>
                                <p className="flex items-center gap-4 text-neutral-400">
                                  <span className="inline-flex items-center gap-1"><ImageIcon className="w-4 h-4" /> {(s.portfolio_images || []).length} portfolio photo(s)</span>
                                  <span className="inline-flex items-center gap-1"><Landmark className="w-4 h-4" /> Bank account {s.hasPayout ? 'added' : 'not added'}</span>
                                </p>
                                <div>
                                  <p className="text-neutral-200 mb-1">Services</p>
                                  {s.services.length === 0 ? <p className="text-neutral-500">None</p> : (
                                    <ul className="space-y-1">
                                      {s.services.map((v) => (
                                        <li key={v.id} className="flex justify-between text-neutral-300">
                                          <span>{v.name}{!v.is_active && ' (hidden)'} <span className="text-neutral-500">· {v.duration_minutes} min</span></span>
                                          <span>{formatCurrency(v.price)}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </div>
                              <div className="space-y-3">
                                <Textarea label="Note (optional, saved with your decision)" rows={3} className="min-h-[80px]"
                                  value={notes[s.id] ?? s.approval_note ?? ''} onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })} />
                                <div className="flex flex-wrap gap-2">
                                  {st !== 'approved' && (
                                    <Button size="sm" variant="success" loading={busy === s.id}
                                      onClick={() => update(s, { is_verified: true, is_suspended: false }, `${s.business_name} approved and now visible to customers`)}>
                                      <Check className="w-4 h-4 mr-1" /> Approve
                                    </Button>
                                  )}
                                  {st === 'approved' && (
                                    <Button size="sm" variant="outline" loading={busy === s.id}
                                      onClick={() => update(s, { is_verified: false }, `${s.business_name} removed from the public list`)}>
                                      <X className="w-4 h-4 mr-1" /> Unapprove
                                    </Button>
                                  )}
                                  {st === 'pending' && (
                                    <Button size="sm" variant="outline" loading={busy === s.id}
                                      onClick={() => update(s, { is_verified: false }, 'Note saved')}>
                                      Save note only
                                    </Button>
                                  )}
                                  {st !== 'suspended' ? (
                                    <Button size="sm" variant="error" loading={busy === s.id}
                                      onClick={() => update(s, { is_suspended: true }, `${s.business_name} suspended`)}>
                                      <Ban className="w-4 h-4 mr-1" /> Suspend
                                    </Button>
                                  ) : (
                                    <Button size="sm" variant="outline" loading={busy === s.id}
                                      onClick={() => update(s, { is_suspended: false }, `${s.business_name} reinstated`)}>
                                      <RotateCcw className="w-4 h-4 mr-1" /> Reinstate
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
