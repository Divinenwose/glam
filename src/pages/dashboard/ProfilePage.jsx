import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Camera, Save, User, Phone, Mail, MapPin } from 'lucide-react'
import { Card, Button, Input } from '../../components/ui'
import { Avatar } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'
import { supabase } from '../../lib/supabase'
import { uploadPhoto } from '../../lib/storage'

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth()
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)
  const [formData, setFormData] = useState({
    fullName: profile?.full_name || '',
    email: profile?.email || '',
    phone: profile?.phone || '',
    location: profile?.location || '',
  })

  // Fill the form once the profile has loaded
  useEffect(() => {
    if (!profile) return
    setFormData({ fullName: profile.full_name || '', email: profile.email || '', phone: profile.phone || '', location: profile.location || '' })
  }, [profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.fullName.trim()) return toast.error('Please enter your name.')
    setLoading(true)
    const { error } = await supabase.from('profiles').update({
      full_name: formData.fullName.trim(),
      phone: formData.phone.trim() || null,
      location: formData.location.trim() || null,
    }).eq('id', user.id)
    setLoading(false)
    if (error) return toast.error('Could not save your profile. Please try again.')
    await refreshProfile()
    toast.success('Profile updated successfully!')
  }

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadPhoto('avatars', user.id, file)
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id)
      if (error) throw error
      await refreshProfile()
      toast.success('Photo updated')
    } catch (err) {
      toast.error(err.message || 'Could not upload the photo.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl font-display font-bold text-white mb-2">
          My Profile
        </h1>
        <p className="text-neutral-400">
          Update your personal information and preferences.
        </p>
      </motion.div>

      <Card className="p-6">
        <form onSubmit={handleSubmit}>
          {/* Avatar */}
          <div className="flex items-center gap-6 mb-8">
            <Avatar src={profile?.avatar_url} alt={profile?.full_name} size="xl" />
            <div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhoto} />
              <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
                <Camera className="w-4 h-4 mr-2" />
                Change Photo
              </Button>
              <p className="text-xs text-neutral-400 mt-2">
                JPG, PNG or WebP. Max size 5MB.
              </p>
            </div>
          </div>

          {/* Form */}
          <div className="space-y-6">
            <div>
              <label className="label">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="label">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                  type="email"
                  value={formData.email}
                  disabled
                  className="input pl-10 bg-neutral-800"
                />
              </div>
              <p className="text-xs text-neutral-400 mt-1">Email can only be changed by contacting support.</p>
            </div>

            <div>
              <label className="label">Phone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="label">Location</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="input pl-10"
                  placeholder="City, State"
                />
              </div>
            </div>

            <div className="pt-6 border-t border-neutral-700 flex gap-3">
              <Button type="submit" loading={loading}>
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  )
}

