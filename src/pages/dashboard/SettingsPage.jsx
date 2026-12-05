import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, Lock, LogOut } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'

const PREFS = [
  { id: 'notify_bookings', label: 'Booking updates', description: 'Show in-app notifications when a booking is made, confirmed, completed or cancelled' },
  { id: 'notify_messages', label: 'New messages', description: 'Show an unread badge when someone sends you a message' },
]

export default function SettingsPage() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const saved = profile?.settings || {}
  const [prefs, setPrefs] = useState({ notify_bookings: saved.notify_bookings !== false, notify_messages: saved.notify_messages !== false })
  const [pw, setPw] = useState({ next: '', confirm: '' })
  const [busy, setBusy] = useState(false)

  const toggle = async (id) => {
    const next = { ...prefs, [id]: !prefs[id] }
    setPrefs(next)
    const { error } = await supabase.from('profiles').update({ settings: { ...saved, ...next } }).eq('id', user.id)
    if (error) { setPrefs(prefs); return toast.error('Could not save your setting.') }
    refreshProfile()
    toast.success('Settings saved')
  }

  const changePassword = async (e) => {
    e.preventDefault()
    if (pw.next.length < 8) return toast.error('Use at least 8 characters.')
    if (pw.next !== pw.confirm) return toast.error('The passwords do not match.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw.next })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not change your password.')
    setPw({ next: '', confirm: '' })
    toast.success('Password updated')
  }

  const handleSignOut = async () => { await signOut(); navigate('/') }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Settings</h1>
        <p className="text-neutral-400">Manage your password and what you see in the app.</p>
      </motion.div>

      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Bell className="w-5 h-5 text-gold-400" />
          <h2 className="font-semibold text-white">In-app notifications</h2>
        </div>
        <p className="text-xs text-neutral-500 mb-4">These control what appears inside Hairlium Glam. We don't send emails or texts yet.</p>
        <div className="divide-y divide-neutral-800">
          {PREFS.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="font-medium text-white">{p.label}</p>
                <p className="text-sm text-neutral-400">{p.description}</p>
              </div>
              <button
                role="switch"
                aria-checked={prefs[p.id]}
                aria-label={p.label}
                onClick={() => toggle(p.id)}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${prefs[p.id] ? 'bg-burgundy-600' : 'bg-neutral-700'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${prefs[p.id] ? 'translate-x-5' : ''}`} />
              </button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Lock className="w-5 h-5 text-gold-400" />
          <h2 className="font-semibold text-white">Change password</h2>
        </div>
        <form onSubmit={changePassword} className="space-y-4 max-w-sm">
          <div>
            <label className="label">New password</label>
            <input type="password" autoComplete="new-password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} minLength={8} required />
          </div>
          <div>
            <label className="label">Confirm new password</label>
            <input type="password" autoComplete="new-password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
          </div>
          <Button type="submit" loading={busy}>Update password</Button>
        </form>
      </Card>

      <Card className="p-6">
        <Button variant="outline" onClick={handleSignOut}><LogOut className="w-4 h-4 mr-2" />Sign out</Button>
      </Card>
    </div>
  )
}
