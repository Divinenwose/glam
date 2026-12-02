import { useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Edit2, Trash2, Scissors } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Badge, Button, Modal, Input, Select, Textarea, EmptyState } from '../../../components/ui'
import { formatCurrency } from '../../../utils/helpers'
import { SERVICE_CATEGORIES } from '../../../constants'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery, unwrap } from '../../../hooks/useLiveQuery'
import { fetchHairstyles, groupByCategory, categoryName } from '../../../lib/hairstyles'
import { useMyStylist, PageLoading, NoStylistProfile } from './stylistShared'

const EMPTY_FORM = { style_id: '', name: '', category: SERVICE_CATEGORIES[0].name, description: '', price: '', duration_minutes: '60', service_type: 'both', is_active: true }

const TYPE_OPTIONS = [
  { value: 'both', label: 'Home visit & salon' },
  { value: 'salon', label: 'Salon only' },
  { value: 'home', label: 'Home visit only' },
]

export default function StylistServicesPage() {
  const { stylist, loading } = useMyStylist()
  const { data: services, loading: loadingServices, refetch } = useLiveQuery(
    async () => unwrap(await supabase.from('services').select('*').eq('stylist_id', stylist.id).order('created_at', { ascending: false })),
    [stylist?.id],
    { enabled: !!stylist, realtime: [{ table: 'services', filter: `stylist_id=eq.${stylist?.id}` }], initial: [] },
  )
  const { data: styles } = useLiveQuery(fetchHairstyles, [], { initial: [] })
  const [editing, setEditing] = useState(null) // null | 'new' | service
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)

  if (loading || loadingServices) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const openNew = () => { setForm(EMPTY_FORM); setErrors({}); setEditing('new') }
  const openEdit = (s) => {
    setForm({
      style_id: s.style_id || '', name: s.name, category: s.category, description: s.description || '', price: String(Number(s.price)),
      duration_minutes: String(s.duration_minutes), service_type: s.service_type, is_active: s.is_active,
    })
    setErrors({})
    setEditing(s)
  }

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Give the service a name'
    const price = Number(form.price)
    if (!Number.isFinite(price) || price < 100) e.price = 'Enter a price of at least ₦100'
    if (price > 10000000) e.price = 'That price looks too high'
    const dur = Number(form.duration_minutes)
    if (!Number.isInteger(dur) || dur < 15 || dur > 720) e.duration_minutes = 'Enter 15 to 720 minutes'
    if (form.service_type === 'home' && !stylist.offers_home_service) e.service_type = 'Turn on home service in your profile first'
    if (form.service_type === 'salon' && !stylist.offers_salon_service) e.service_type = 'Turn on salon service in your profile first'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async (ev) => {
    ev.preventDefault()
    if (!validate()) return
    setSaving(true)
    const payload = {
      style_id: form.style_id || null,
      name: form.name.trim().slice(0, 100),
      category: form.category,
      description: form.description.trim() || null,
      price: Math.round(Number(form.price)),
      duration_minutes: Number(form.duration_minutes),
      service_type: form.service_type,
      is_active: form.is_active,
    }
    const { error } = editing === 'new'
      ? await supabase.from('services').insert({ ...payload, stylist_id: stylist.id })
      : await supabase.from('services').update(payload).eq('id', editing.id)
    setSaving(false)
    if (error) { toast.error(error.message || 'Could not save the service'); return }
    toast.success(editing === 'new' ? 'Service added' : 'Service updated')
    setEditing(null)
    refetch()
  }

  const toggle = async (s) => {
    const { error } = await supabase.from('services').update({ is_active: !s.is_active }).eq('id', s.id)
    if (error) toast.error(error.message)
    else { toast.success(s.is_active ? 'Service hidden from customers' : 'Service is live'); refetch() }
  }

  const remove = async () => {
    const { error } = await supabase.from('services').delete().eq('id', deleting.id)
    if (error) toast.error(error.message || 'Could not delete')
    else { toast.success('Service deleted'); refetch() }
    setDeleting(null)
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  // Choosing a catalogue style fills in the category (and the name if it is still empty / was the previous style's name)
  const pickStyle = (e) => {
    const chosen = (styles || []).find((x) => x.id === e.target.value)
    setForm((f) => {
      const prev = (styles || []).find((x) => x.id === f.style_id)
      const nameFollows = !f.name.trim() || (prev && f.name.trim() === prev.name)
      return {
        ...f,
        style_id: e.target.value,
        ...(chosen ? { category: categoryName(chosen.category), ...(nameFollows ? { name: chosen.name } : {}) } : {}),
      }
    })
  }
  const styleGroups = groupByCategory(styles || [])

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white mb-2">Services</h1>
          <p className="text-neutral-400">The services customers can book, and what they cost.</p>
        </div>
        <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" />Add service</Button>
      </motion.div>

      {services.length === 0 ? (
        <Card>
          <EmptyState
            icon={Scissors}
            title="No services yet"
            description="Add your first service so customers can book you. You need at least one to go live."
            action={<Button onClick={openNew}><Plus className="w-4 h-4 mr-2" />Add your first service</Button>}
          />
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {services.map((service) => (
            <motion.div key={service.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <Card className={`p-4 ${!service.is_active ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between mb-2 gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-white">{service.name}</h3>
                      {!service.is_active && <Badge variant="secondary">Hidden</Badge>}
                    </div>
                    <Badge variant="primary" className="mt-1">{service.category}</Badge>
                  </div>
                  <p className="text-lg font-bold text-gold-400">{formatCurrency(service.price)}</p>
                </div>
                {service.description && <p className="text-sm text-neutral-400 line-clamp-2">{service.description}</p>}
                <div className="flex items-center gap-3 text-sm text-neutral-400 mt-3">
                  <span>{service.duration_minutes} min</span>
                  <span>•</span>
                  <span>{service.service_type === 'both' ? 'Home & salon' : service.service_type === 'home' ? 'Home visit' : 'Salon'}</span>
                </div>
                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-neutral-700">
                  <Button variant="ghost" size="sm" onClick={() => toggle(service)}>{service.is_active ? 'Hide' : 'Show'}</Button>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(service)} aria-label="Edit"><Edit2 className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleting(service)} aria-label="Delete"><Trash2 className="w-4 h-4" /></Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <Modal isOpen={!!editing} onClose={() => !saving && setEditing(null)} title={editing === 'new' ? 'Add a service' : 'Edit service'} size="lg">
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="label">Hairstyle from the catalogue</label>
            <select value={form.style_id} onChange={pickStyle} className="input w-full">
              <option value="">Not in the list / other</option>
              {styleGroups.map((g) => (
                <optgroup key={g.id} label={g.name}>
                  {g.styles.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                </optgroup>
              ))}
            </select>
            <p className="text-xs text-neutral-500 mt-1">Customers searching for this style will find you.</p>
          </div>
          <Input label="Service name" value={form.name} onChange={set('name')} error={errors.name} maxLength={100} placeholder="e.g. Knotless braids (medium)" />
          <Select
            label="Category"
            value={form.category}
            onChange={set('category')}
            options={SERVICE_CATEGORIES.map((c) => ({ value: c.name, label: c.name }))}
          />
          <Textarea label="Description (optional)" value={form.description} onChange={set('description')} maxLength={500} placeholder="What's included, hair provided or not, etc." />
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Price (₦)" type="number" min="100" step="100" inputMode="numeric" value={form.price} onChange={set('price')} error={errors.price} />
            <Input label="Duration (minutes)" type="number" min="15" max="720" step="15" inputMode="numeric" value={form.duration_minutes} onChange={set('duration_minutes')} error={errors.duration_minutes} />
          </div>
          <Select label="Where is it offered?" value={form.service_type} onChange={set('service_type')} options={TYPE_OPTIONS} error={errors.service_type} />
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} className="w-4 h-4 rounded border-neutral-600 text-gold-400" />
            <span className="text-sm text-neutral-300">Visible to customers</span>
          </label>
          <p className="text-xs text-neutral-500">A small platform fee is added on top at checkout. You receive the full price you set here.</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing === 'new' ? 'Add service' : 'Save changes'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)} title="Delete this service?" size="sm">
        <p className="text-neutral-400 text-sm mb-4">
          “{deleting?.name}” will be removed. Past bookings keep their details. Consider hiding it instead if you may offer it again.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>Keep</Button>
          <Button variant="error" onClick={remove}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
