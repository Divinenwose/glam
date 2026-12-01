import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Clock, Save, CalendarX } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Badge, Button, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { toLocalISODate } from '../../../lib/payments'
import {
  useMyStylist, useMyBookings, fmtTime, STATUS_BADGE, PageLoading, NoStylistProfile, MessageButton,
} from './stylistShared'

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const DEFAULT_HOURS = {
  monday: { start: '09:00', end: '18:00' }, tuesday: { start: '09:00', end: '18:00' },
  wednesday: { start: '09:00', end: '18:00' }, thursday: { start: '09:00', end: '18:00' },
  friday: { start: '09:00', end: '18:00' }, saturday: { start: '10:00', end: '16:00' }, sunday: null,
}
// 30-minute steps from 05:00 to 23:00
const TIME_OPTIONS = Array.from({ length: 37 }, (_, i) => {
  const mins = 5 * 60 + i * 30
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
})

function WorkingHoursEditor({ stylist }) {
  const [hours, setHours] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (stylist && hours === null) setHours({ ...DEFAULT_HOURS, ...(stylist.working_hours || {}) })
  }, [stylist, hours])

  if (!hours) return null

  const setDay = (day, value) => setHours((h) => ({ ...h, [day]: value }))

  const save = async () => {
    for (const d of DAYS) {
      const v = hours[d]
      if (v && v.start >= v.end) { toast.error(`On ${d}, closing time must be after opening time.`); return }
    }
    setSaving(true)
    const { error } = await supabase.from('stylists').update({ working_hours: hours }).eq('id', stylist.id)
    setSaving(false)
    if (error) toast.error(error.message || 'Could not save your hours')
    else toast.success('Working hours saved. Customers will only see these times.')
  }

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-1">
        <Clock className="w-5 h-5 text-gold-400" />
        <h2 className="text-lg font-semibold text-white">Working hours</h2>
      </div>
      <p className="text-sm text-neutral-400 mb-4">Customers can only book you inside these hours.</p>
      <div className="space-y-2">
        {DAYS.map((day) => {
          const v = hours[day]
          return (
            <div key={day} className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-neutral-800/60">
              <label className="flex items-center gap-2 w-36 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!v}
                  onChange={(e) => setDay(day, e.target.checked ? (DEFAULT_HOURS[day] || { start: '09:00', end: '18:00' }) : null)}
                  className="w-4 h-4 rounded border-neutral-600 text-gold-400"
                />
                <span className="capitalize text-white">{day}</span>
              </label>
              {v ? (
                <div className="flex items-center gap-2">
                  <select className="input !py-1.5 !w-auto" value={v.start} onChange={(e) => setDay(day, { ...v, start: e.target.value })}>
                    {TIME_OPTIONS.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
                  </select>
                  <span className="text-neutral-400">to</span>
                  <select className="input !py-1.5 !w-auto" value={v.end} onChange={(e) => setDay(day, { ...v, end: e.target.value })}>
                    {TIME_OPTIONS.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
                  </select>
                </div>
              ) : (
                <span className="text-sm text-neutral-500">Closed</span>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex justify-end mt-4">
        <Button type="button" onClick={save} loading={saving}><Save className="w-4 h-4 mr-2" />Save hours</Button>
      </div>
    </Card>
  )
}

export default function StylistCalendarPage() {
  const { stylist, loading } = useMyStylist()
  const { data: bookings } = useMyBookings(stylist)
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selected, setSelected] = useState(toLocalISODate(new Date()))

  const byDate = useMemo(() => {
    const map = {}
    bookings.filter((b) => ['pending', 'confirmed', 'in_progress', 'completed'].includes(b.status)).forEach((b) => {
      ;(map[b.booking_date] ||= []).push(b)
    })
    Object.values(map).forEach((list) => list.sort((a, b) => String(a.booking_time).localeCompare(String(b.booking_time))))
    return map
  }, [bookings])

  if (loading) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const startingDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const todayStr = toLocalISODate(new Date())
  const cells = [
    ...Array.from({ length: startingDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toLocalISODate(new Date(year, month, i + 1))),
  ]
  const monthYear = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const dayList = byDate[selected] || []

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Calendar</h1>
        <p className="text-neutral-400">Your appointments at a glance, plus the hours customers can book you.</p>
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white">{monthYear}</h2>
            <div className="flex gap-2">
              <button onClick={() => setCurrentDate(new Date(year, month - 1))} className="p-2 hover:bg-neutral-800 rounded-lg" aria-label="Previous month"><ChevronLeft className="w-5 h-5" /></button>
              <button onClick={() => setCurrentDate(new Date(year, month + 1))} className="p-2 hover:bg-neutral-800 rounded-lg" aria-label="Next month"><ChevronRight className="w-5 h-5" /></button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-sm font-medium text-neutral-400 py-2">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((dateStr, i) => {
              if (!dateStr) return <div key={i} />
              const list = byDate[dateStr] || []
              const hasPending = list.some((b) => b.status === 'pending')
              const isSel = dateStr === selected
              return (
                <button
                  key={dateStr}
                  onClick={() => setSelected(dateStr)}
                  className={`aspect-square p-1 text-sm rounded-lg transition-all flex flex-col items-center justify-center gap-1 ${
                    isSel ? 'bg-burgundy-600 text-white' : dateStr === todayStr ? 'border-2 border-gold-500/50 text-gold-400' : 'hover:bg-neutral-800 text-white'
                  }`}
                >
                  <span>{Number(dateStr.slice(8))}</span>
                  {list.length > 0 && (
                    <span className="flex gap-0.5">
                      {list.slice(0, 3).map((b) => (
                        <span key={b.id} className={`w-1.5 h-1.5 rounded-full ${b.status === 'pending' ? 'bg-gold-400' : b.status === 'completed' ? 'bg-neutral-400' : 'bg-emerald-400'}`} />
                      ))}
                      {hasPending && list.length > 3 && <span className="w-1.5 h-1.5 rounded-full bg-gold-400" />}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-4 mt-4 text-xs text-neutral-400">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gold-400" />Awaiting reply</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" />Confirmed</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-neutral-400" />Completed</span>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-white mb-4">
            {new Date(`${selected}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </h2>
          {dayList.length === 0 ? (
            <EmptyState icon={CalendarX} title="No bookings" description="Nothing booked for this day." />
          ) : (
            <div className="space-y-3">
              {dayList.map((b) => {
                const s = STATUS_BADGE[b.status]
                return (
                  <div key={b.id} className="p-3 rounded-lg bg-neutral-800">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-white">{fmtTime(b.booking_time)}</p>
                      <Badge variant={s.variant}>{s.label}</Badge>
                    </div>
                    <p className="text-sm text-gold-400">{b.service_name}</p>
                    <p className="text-sm text-neutral-400">{b.customer.full_name} • {b.duration_minutes} min</p>
                    <div className="mt-2"><MessageButton customerId={b.customer_id} /></div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      <WorkingHoursEditor stylist={stylist} />
    </div>
  )
}
