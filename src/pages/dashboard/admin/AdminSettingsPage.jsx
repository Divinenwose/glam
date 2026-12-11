import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Card, Button, Input } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { PageHeader, LoadingBlock, ErrorBlock, select } from './adminShared'

const load = () => select('platform_settings', 'key, value')

export default function AdminSettingsPage() {
  const { data, loading, error, refetch } = useLiveQuery(load, [])
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!data || form) return
    const m = Object.fromEntries(data.map((r) => [r.key, r.value]))
    setForm({
      platform_fee: String(m.platform_fee ?? 1500),
      contact_email: m.contact_email ?? '',
      contact_phone: m.contact_phone ?? '',
      contact_whatsapp: m.contact_whatsapp ?? '',
      contact_address: m.contact_address ?? '',
    })
  }, [data, form])

  if ((loading && !data) || (data && !form)) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = async (e) => {
    e.preventDefault()
    const fee = Number(form.platform_fee)
    if (!Number.isInteger(fee) || fee < 0 || fee > 100000) return toast.error('The platform fee must be a whole number of Naira between 0 and 100,000.')
    setSaving(true)
    const { error: err } = await supabase.from('platform_settings').upsert([
      { key: 'platform_fee', value: fee },
      { key: 'contact_email', value: form.contact_email.trim() },
      { key: 'contact_phone', value: form.contact_phone.trim() },
      { key: 'contact_whatsapp', value: form.contact_whatsapp.trim() },
      { key: 'contact_address', value: form.contact_address.trim() },
    ].map((r) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: 'key' })
    setSaving(false)
    if (err) return toast.error(err.message || 'Could not save settings')
    toast.success('Settings saved')
  }

  return (
    <form onSubmit={save} className="space-y-6 max-w-3xl">
      <PageHeader title="Settings" subtitle="Platform-wide settings." />

      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-white">Booking fee</h2>
        <Input label="Platform fee per booking (₦)" type="number" min="0" max="100000" step="1" value={form.platform_fee} onChange={set('platform_fee')} />
        <p className="text-sm text-neutral-400">Added to every booking on top of the stylist's price. Changes apply to new bookings only; existing bookings keep the fee they were paid with.</p>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-white">Contact details shown on the website</h2>
        <p className="text-sm text-neutral-400">Leave a field empty to hide it from the Contact page.</p>
        <Input label="Email" type="email" value={form.contact_email} onChange={set('contact_email')} />
        <Input label="Phone" value={form.contact_phone} onChange={set('contact_phone')} />
        <Input label="WhatsApp number (messages from the Contact page go here)" value={form.contact_whatsapp} onChange={set('contact_whatsapp')} placeholder="e.g. 0803 123 4567" />
        <Input label="Address" value={form.contact_address} onChange={set('contact_address')} />
      </Card>

      <div className="flex justify-end"><Button type="submit" loading={saving}>Save settings</Button></div>
    </form>
  )
}
