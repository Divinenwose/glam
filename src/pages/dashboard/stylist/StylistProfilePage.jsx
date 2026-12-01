import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Camera, Save, Store, Home, Check, Hourglass, Ban } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Avatar, Badge } from '../../../components/ui'
import { useAuth } from '../../../context/AuthContext'
import { supabase } from '../../../lib/supabase'
import { uploadPhoto } from '../../../lib/storage'
import { SERVICE_CATEGORIES } from '../../../constants'
import { useMyStylist, PageLoading, NoStylistProfile } from './stylistShared'

function StatusCard({ stylist }) {
  const state = stylist.is_suspended
    ? { icon: Ban, tone: 'bg-red-900/30 text-red-400', title: 'Account suspended', text: 'Customers can not see or book you. Please contact support.', badge: <Badge variant="error">Suspended</Badge> }
    : stylist.is_verified
      ? { icon: Check, tone: 'bg-emerald-900/30 text-emerald-400', title: 'Approved & live', text: 'Your profile is visible to customers.', badge: <Badge variant="success">Live</Badge> }
      : { icon: Hourglass, tone: 'bg-gold-900/30 text-gold-400', title: 'Pending admin approval', text: 'Complete your profile and add a service. Our team will review it and put you live.', badge: <Badge variant="warning">Pending</Badge> }
  const Icon = state.icon
  return (
    <Card className="p-4 mb-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${state.tone.split(' ')[0]}`}><Icon className={`w-5 h-5 ${state.tone.split(' ')[1]}`} /></div>
          <div>
            <p className="font-medium text-white">{state.title}</p>
            <p className="text-sm text-neutral-400">{state.text}</p>
          </div>
        </div>
        {state.badge}
      </div>
    </Card>
  )
}

export default function StylistProfilePage() {
  const { user, profile, refreshProfile } = useAuth()
  const { stylist, loading, refetch } = useMyStylist()
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [avatar, setAvatar] = useState(null)
  const fileRef = useRef(null)

  // Fill the form once when the real data has loaded (live updates must not overwrite typing)
  useEffect(() => {
    if (form || !stylist || !profile) return
    setForm({
      fullName: profile.full_name || '',
      phone: profile.phone || '',
      businessName: stylist.business_name || '',
      address: stylist.location_address || '',
      city: stylist.city || '',
      bio: stylist.bio || '',
      experienceYears: String(stylist.experience_years ?? 0),
      specializations: stylist.specializations || [],
      offersHomeService: !!stylist.offers_home_service,
      offersSalonService: stylist.offers_salon_service !== false,
    })
  }, [form, stylist, profile])

  if (loading || (stylist && !form)) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const toggleSpec = (name) => setForm((f) => ({
    ...f,
    specializations: f.specializations.includes(name) ? f.specializations.filter((s) => s !== name) : [...f.specializations, name],
  }))

  const changePhoto = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadPhoto('avatars', user.id, file)
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id)
      if (error) throw error
      setAvatar(url)
      await refreshProfile()
      toast.success('Photo updated')
    } catch (err) {
      toast.error(err.message || 'Could not upload the photo')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.fullName.trim()) { toast.error('Please enter your full name'); return }
    if (!form.businessName.trim()) { toast.error('Please enter your business name'); return }
    if (!form.offersHomeService && !form.offersSalonService) { toast.error('Offer at least one of salon or home service'); return }
    const years = Number(form.experienceYears)
    if (!Number.isInteger(years) || years < 0 || years > 60) { toast.error('Years of experience must be between 0 and 60'); return }

    setSaving(true)
    const [p, s] = await Promise.all([
      supabase.from('profiles').update({ full_name: form.fullName.trim(), phone: form.phone.trim() || null }).eq('id', user.id),
      supabase.from('stylists').update({
        business_name: form.businessName.trim(),
        location_address: form.address.trim() || null,
        city: form.city.trim() || null,
        bio: form.bio.trim() || null,
        experience_years: years,
        specializations: form.specializations,
        offers_home_service: form.offersHomeService,
        offers_salon_service: form.offersSalonService,
      }).eq('id', stylist.id),
    ])
    setSaving(false)
    if (p.error || s.error) { toast.error((p.error || s.error).message || 'Could not save your profile'); return }
    toast.success('Profile updated')
    await refreshProfile()
    refetch()
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Stylist Profile</h1>
        <p className="text-neutral-400">Manage your business profile and how clients see you.</p>
      </motion.div>

      <form onSubmit={handleSubmit}>
        <StatusCard stylist={stylist} />

        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-white mb-4">Basic information</h2>
          <div className="flex items-center gap-6 mb-6">
            <Avatar size="xl" src={avatar || profile?.avatar_url} alt={form.fullName} />
            <div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => changePhoto(e.target.files?.[0])} />
              <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
                <Camera className="w-4 h-4 mr-2" />Change photo
              </Button>
              <p className="text-xs text-neutral-400 mt-2">JPG, PNG or WebP. Max 5MB</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Full name</label>
              <input type="text" value={form.fullName} onChange={set('fullName')} className="input" maxLength={120} />
            </div>
            <div>
              <label className="label">Business name</label>
              <input type="text" value={form.businessName} onChange={set('businessName')} className="input" maxLength={120} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" value={profile?.email || user?.email || ''} disabled className="input opacity-70" />
            </div>
            <div>
              <label className="label">Phone</label>
              <input type="tel" value={form.phone} onChange={set('phone')} className="input" placeholder="e.g. 0803 123 4567" />
            </div>
          </div>
        </Card>

        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-white mb-4">Location</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Salon / studio address (shown publicly)</label>
              <input type="text" value={form.address} onChange={set('address')} className="input" placeholder="Street, area" maxLength={300} />
            </div>
            <div>
              <label className="label">City</label>
              <input type="text" value={form.city} onChange={set('city')} className="input" placeholder="e.g. Lagos" maxLength={80} />
            </div>
          </div>
        </Card>

        <Card className="p-6 mb-6">
          <h2 className="font-semibold text-white mb-4">About & services</h2>
          <div className="space-y-4">
            <div>
              <label className="label">Bio</label>
              <textarea value={form.bio} onChange={set('bio')} className="input min-h-[120px]" maxLength={1000} placeholder="Tell clients about yourself, your style and your experience…" />
            </div>
            <div>
              <label className="label">Years of experience</label>
              <input type="number" value={form.experienceYears} onChange={set('experienceYears')} className="input w-32" min="0" max="60" />
            </div>
            <div>
              <label className="label">Specializations</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {SERVICE_CATEGORIES.map((c) => {
                  const on = form.specializations.includes(c.name)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleSpec(c.name)}
                      className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${on ? 'bg-burgundy-600 border-gold-500/60 text-white' : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:border-neutral-500'}`}
                    >
                      {c.name}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <label className="label">Service types</label>
              <div className="flex gap-6 mt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.offersSalonService} onChange={(e) => setForm({ ...form, offersSalonService: e.target.checked })} className="w-4 h-4 rounded border-neutral-600 text-gold-400" />
                  <span className="text-neutral-300 flex items-center gap-1"><Store className="w-4 h-4" />Salon service</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.offersHomeService} onChange={(e) => setForm({ ...form, offersHomeService: e.target.checked })} className="w-4 h-4 rounded border-neutral-600 text-gold-400" />
                  <span className="text-neutral-300 flex items-center gap-1"><Home className="w-4 h-4" />Home service</span>
                </label>
              </div>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={saving}><Save className="w-4 h-4 mr-2" />Save changes</Button>
        </div>
      </form>
    </div>
  )
}
