import { useRef, useState } from 'react'
import { Camera, Images, Plus, Pencil, Trash2, Star, Eye, EyeOff, Scissors } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Badge, Button, Modal, Input, Select, Textarea, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { fetchHairstyles, groupByCategory, slugify } from '../../../lib/hairstyles'
import { SERVICE_CATEGORIES } from '../../../constants'
import { PageHeader, LoadingBlock, ErrorBlock } from './adminShared'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EMPTY = { name: '', category: SERVICE_CATEGORIES[0].id, description: '', is_featured: false }

/** Upload to the public 'styles' bucket and return its URL. Only admins are allowed to (enforced by the database). */
async function uploadStyleImage(file, slug) {
  if (!TYPES.includes(file.type)) throw new Error(`${file.name}: please use a JPG, PNG or WebP image`)
  if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name}: image is larger than 8MB`)
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${slug}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('styles').upload(path, file, { contentType: file.type })
  if (error) throw new Error(error.message || 'Upload failed')
  return supabase.storage.from('styles').getPublicUrl(path).data.publicUrl
}

export default function AdminStylesPage() {
  const { data, loading, error, refetch } = useLiveQuery(() => fetchHairstyles({ includeInactive: true }), [], { initial: null })
  const [editing, setEditing] = useState(null) // null | 'new' | style
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const fileRef = useRef(null)
  const bulkRef = useRef(null)
  const targetRef = useRef(null)

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />
  const styles = data || []
  const groups = groupByCategory(styles)
  const withPhoto = styles.filter((s) => s.image_url).length

  const patch = async (id, values, okMsg) => {
    const { error: err } = await supabase.from('hairstyles').update(values).eq('id', id)
    if (err) { toast.error(err.message || 'Could not save'); return false }
    if (okMsg) toast.success(okMsg)
    refetch()
    return true
  }

  const pickPhoto = (style) => { targetRef.current = style; fileRef.current?.click() }
  const onPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    const style = targetRef.current
    if (!file || !style) return
    setBusyId(style.id)
    try {
      const url = await uploadStyleImage(file, style.slug)
      await patch(style.id, { image_url: url }, `Photo saved for ${style.name}`)
    } catch (err) { toast.error(err.message) }
    setBusyId(null)
  }

  // Many photos at once: each file is matched to a style by its file name, e.g. knotless-braids.jpg
  const onBulk = async (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (!files.length) return
    setBulkBusy(true)
    let done = 0
    const unmatched = []
    const failed = []
    for (const file of files) {
      const base = slugify(file.name.replace(/\.[^.]+$/, ''))
      const style = styles.find((s) => s.slug === base) || styles.find((s) => base.startsWith(`${s.slug}-`) || base === slugify(s.name))
      if (!style) { unmatched.push(file.name); continue }
      try {
        const url = await uploadStyleImage(file, style.slug)
        const { error: err } = await supabase.from('hairstyles').update({ image_url: url }).eq('id', style.id)
        if (err) throw err
        done += 1
      } catch (err) { failed.push(`${file.name} (${err.message})`) }
    }
    setBulkBusy(false)
    refetch()
    if (done) toast.success(`${done} photo${done === 1 ? '' : 's'} saved`)
    if (unmatched.length) toast.error(`No style matched: ${unmatched.slice(0, 4).join(', ')}${unmatched.length > 4 ? '…' : ''}. Name files like knotless-braids.jpg`, { duration: 7000 })
    if (failed.length) toast.error(`Failed: ${failed.slice(0, 2).join('; ')}`, { duration: 7000 })
  }

  const openNew = () => { setForm(EMPTY); setEditing('new') }
  const openEdit = (s) => { setForm({ name: s.name, category: s.category, description: s.description || '', is_featured: s.is_featured }); setEditing(s) }

  const save = async (ev) => {
    ev.preventDefault()
    const name = form.name.trim()
    if (!name) { toast.error('Give the style a name'); return }
    setSaving(true)
    const values = { name, category: form.category, description: form.description.trim() || null, is_featured: form.is_featured }
    const { error: err } = editing === 'new'
      ? await supabase.from('hairstyles').insert({ ...values, slug: slugify(name), sort_order: styles.length + 1 })
      : await supabase.from('hairstyles').update(values).eq('id', editing.id)
    setSaving(false)
    if (err) { toast.error(err.code === '23505' ? 'A style with that name already exists' : err.message); return }
    toast.success(editing === 'new' ? 'Style added' : 'Style updated')
    setEditing(null)
    refetch()
  }

  const remove = async () => {
    const { error: err } = await supabase.from('hairstyles').delete().eq('id', deleting.id)
    if (err) toast.error(err.message)
    else { toast.success('Style deleted'); refetch() }
    setDeleting(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Styles & Photos" subtitle={`${withPhoto} of ${styles.length} styles have a photo. Customers see these on the home page and the Styles page.`}>
        <div className="flex gap-2 flex-wrap">
          <Button variant="secondary" onClick={() => bulkRef.current?.click()} loading={bulkBusy}>
            <Images className="w-4 h-4 mr-2" />Upload many photos
          </Button>
          <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" />Add style</Button>
        </div>
      </PageHeader>

      <Card className="p-4 text-sm text-neutral-300">
        <strong className="text-white">Tip:</strong> to upload many at once, name each photo after its style, for example{' '}
        <code className="text-gold-300">knotless-braids.jpg</code>, <code className="text-gold-300">fulani-braids.jpg</code>,{' '}
        <code className="text-gold-300">bantu-knots.png</code>, then choose them all together. Only use photos you own or have permission to use.
      </Card>

      <input ref={fileRef} type="file" accept={TYPES.join(',')} className="hidden" onChange={onPhoto} />
      <input ref={bulkRef} type="file" accept={TYPES.join(',')} multiple className="hidden" onChange={onBulk} />

      {styles.length === 0 ? (
        <Card><EmptyState icon={Scissors} title="No styles yet" description="Add your first hairstyle to start the catalogue." action={<Button onClick={openNew}>Add style</Button>} /></Card>
      ) : groups.map((g) => (
        <section key={g.id}>
          <h2 className="text-lg font-display font-semibold text-white mb-3">{g.name} <span className="text-neutral-500 text-sm font-sans">({g.styles.length})</span></h2>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {g.styles.map((s) => (
              <Card key={s.id} className={`p-0 overflow-hidden ${!s.is_active ? 'opacity-60' : ''}`}>
                <div className="relative aspect-[4/3] bg-gradient-to-br from-burgundy-800 to-[#1B1016]">
                  {s.image_url
                    ? <img src={s.image_url} alt={s.name} loading="lazy" className="h-full w-full object-cover" />
                    : <div className="h-full flex items-center justify-center"><Camera className="w-8 h-8 text-gold-300/50" /></div>}
                  <div className="absolute top-2 left-2 flex gap-1">
                    {s.is_featured && <Badge variant="primary">Featured</Badge>}
                    {!s.is_active && <Badge variant="secondary">Hidden</Badge>}
                  </div>
                </div>
                <div className="p-3">
                  <h3 className="font-semibold text-white text-sm mb-2 leading-tight">{s.name}</h3>
                  <div className="flex flex-wrap gap-1">
                    <Button size="sm" variant="secondary" onClick={() => pickPhoto(s)} loading={busyId === s.id}>
                      <Camera className="w-3.5 h-3.5 mr-1" />{s.image_url ? 'Change' : 'Add photo'}
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => openEdit(s)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={s.is_featured ? 'Remove from featured' : 'Feature on home page'} onClick={() => patch(s.id, { is_featured: !s.is_featured })}>
                      <Star className={`w-4 h-4 ${s.is_featured ? 'text-gold-400 fill-gold-400' : ''}`} />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label={s.is_active ? 'Hide' : 'Show'} onClick={() => patch(s.id, { is_active: !s.is_active })}>
                      {s.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </Button>
                    <Button size="icon" variant="ghost" className="text-red-500" aria-label="Delete" onClick={() => setDeleting(s)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ))}

      <Modal isOpen={!!editing} onClose={() => !saving && setEditing(null)} title={editing === 'new' ? 'Add a style' : 'Edit style'}>
        <form onSubmit={save} className="space-y-4">
          <Input label="Style name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
          <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={SERVICE_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} />
          <Textarea label="Short description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={300} />
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="w-4 h-4 rounded border-neutral-600 text-gold-400" />
            <span className="text-sm text-neutral-300">Show on the home page</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing === 'new' ? 'Add style' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)} title="Delete this style?">
        <p className="text-neutral-300 mb-4">
          “{deleting?.name}” will be removed from the catalogue. Stylists' services that used it keep working; they just won't be linked to a style. To hide it instead, use the eye button.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="error" onClick={remove}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
