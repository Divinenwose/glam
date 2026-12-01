import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, useLocation, useSearchParams, Navigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Clock, CreditCard, Check, ChevronLeft, ChevronRight, Lock, ShieldCheck, Landmark, Smartphone, Users } from 'lucide-react'
import { Button, Card, EmptyState, LoadingSpinner } from '../../components/ui'
import { formatCurrency } from '../../utils/helpers'
import { createPayment, toLocalISODate } from '../../lib/payments'
import { fetchPlatformFee } from '../../lib/stylists'
import { supabase } from '../../lib/supabase'
import { useLiveQuery, unwrap } from '../../hooks/useLiveQuery'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'

const steps = [
  { id: 1, title: 'Select Service' },
  { id: 2, title: 'Choose Date' },
  { id: 3, title: 'Select Time' },
  { id: 4, title: 'Confirm Details' },
  { id: 5, title: 'Payment' },
]

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const toMin = (t) => { const [h, m] = String(t).split(':'); return Number(h) * 60 + Number(m) }
const pad = (n) => String(n).padStart(2, '0')
const fmt12 = (time) => {
  const [hour, minute] = time.split(':')
  const h = parseInt(hour, 10)
  return `${h % 12 || 12}:${minute} ${h >= 12 ? 'PM' : 'AM'}`
}
const lagosMs = (date, time) => Date.parse(`${date}T${time}:00+01:00`)

export default function BookStylistPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { user, loading: authLoading } = useAuth()
  const [currentStep, setCurrentStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [booking, setBooking] = useState({
    serviceId: searchParams.get('service') || null,
    serviceType: 'salon',
    date: null,
    time: null,
    address: '',
    notes: '',
  })

  // The stylist, their services and the platform fee (display only; the server recalculates)
  const { data, loading: dataLoading } = useLiveQuery(
    async () => {
      const [stylist, services, fee] = await Promise.all([
        supabase.from('public_stylists').select('*').eq('id', id).maybeSingle().then(unwrap),
        supabase.from('services').select('*').eq('stylist_id', id).eq('is_active', true).order('price').then(unwrap),
        fetchPlatformFee(),
      ])
      return { stylist, services: services || [], fee }
    },
    [id],
    { realtime: ['services', 'stylists'] },
  )

  // Times already taken. Other customers' bookings are invisible to realtime, so refresh on a timer.
  const horizon = useMemo(() => {
    const from = new Date()
    const to = new Date(); to.setDate(to.getDate() + 120)
    return { from: toLocalISODate(from), to: toLocalISODate(to) }
  }, [])
  const { data: busy, refetch: refetchBusy } = useLiveQuery(
    async () => unwrap(await supabase.rpc('get_stylist_busy', { p_stylist: id, p_from: horizon.from, p_to: horizon.to })),
    [id, horizon.from],
    { initial: [] },
  )
  useEffect(() => {
    const t = setInterval(() => refetchBusy(), 30000)
    return () => clearInterval(t)
  }, [refetchBusy])
  useEffect(() => { if (currentStep === 3) refetchBusy() }, [currentStep])

  const stylist = data?.stylist
  const services = data?.services || []
  const platformFee = data?.fee ?? 1500
  const selectedService = services.find((sv) => sv.id === booking.serviceId)

  // Salon / home options depend on both the service and what the stylist offers
  const allowedTypes = useMemo(() => {
    if (!selectedService || !stylist) return []
    const types = selectedService.service_type === 'both' ? ['salon', 'home'] : [selectedService.service_type]
    return types.filter((t) => (t === 'home' ? stylist.offers_home_service : stylist.offers_salon_service))
  }, [selectedService, stylist])

  useEffect(() => {
    if (allowedTypes.length && !allowedTypes.includes(booking.serviceType)) {
      setBooking((b) => ({ ...b, serviceType: allowedTypes[0] }))
    }
  }, [allowedTypes])

  const hoursFor = (date) => stylist?.working_hours?.[DAY_NAMES[date.getDay()]] || null

  // Free 30-minute start times for the chosen date
  const timeSlots = useMemo(() => {
    if (!booking.date || !selectedService || !stylist) return []
    const hours = hoursFor(booking.date)
    if (!hours?.start || !hours?.end) return []
    const dateStr = toLocalISODate(booking.date)
    const dayBusy = (busy || []).filter((b) => b.booking_date === dateStr)
    const out = []
    for (let m = toMin(hours.start); m < toMin(hours.end); m += 30) {
      const time = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
      if (lagosMs(dateStr, time) < Date.now() + 60 * 60 * 1000) continue
      const clash = dayBusy.some((b) => m < toMin(b.booking_time) + b.duration_minutes && m + selectedService.duration_minutes > toMin(b.booking_time))
      if (!clash) out.push(time)
    }
    return out
  }, [booking.date, selectedService, stylist, busy])

  // Drop a chosen time that has just been taken
  useEffect(() => {
    if (booking.time && !timeSlots.includes(booking.time)) setBooking((b) => ({ ...b, time: null }))
  }, [timeSlots])

  const handleNext = () => {
    if (currentStep < 5) setCurrentStep(currentStep + 1)
  }

  const handlePrev = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1)
  }

  const total = Number(selectedService?.price || 0) + platformFee

  const canContinue =
    (currentStep === 1 && !!selectedService && allowedTypes.length > 0) ||
    (currentStep === 2 && !!booking.date) ||
    (currentStep === 3 && !!booking.time) ||
    (currentStep === 4 && (booking.serviceType !== 'home' || booking.address.trim().length > 0)) ||
    currentStep === 5

  // Sends the booking choices to the server, then hands the customer to Paystack's secure checkout.
  const handlePay = async () => {
    if (!user) {
      toast('Please sign in to complete your booking.')
      navigate('/login', { state: { from: location } })
      return
    }
    if (!selectedService || !booking.date || !booking.time) {
      toast.error('Please complete the earlier steps first.')
      return
    }
    setLoading(true)
    try {
      const payment = await createPayment({
        serviceId: selectedService.id,
        serviceType: booking.serviceType,
        date: toLocalISODate(booking.date),
        time: booking.time,
        address: booking.address,
        notes: booking.notes,
      })
      window.location.assign(payment.authorization_url)
    } catch (err) {
      toast.error(err.message)
      setLoading(false)
    }
  }

  const getDaysInMonth = (year, month) => {
    const days = []
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    for (let i = 0; i < firstDay.getDay(); i++) days.push({ date: null, disabled: true })

    const today = new Date()
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const limit = new Date(startOfToday); limit.setDate(limit.getDate() + 120)
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const date = new Date(year, month, d)
      const hours = hoursFor(date)
      days.push({
        date,
        disabled: date < startOfToday || date > limit || !hours?.start || !hours?.end, // closed days are greyed out
        isToday: date.toDateString() === today.toDateString(),
      })
    }
    return days
  }

  const days = getDaysInMonth(currentMonth.getFullYear(), currentMonth.getMonth())

  // ----- guards -----
  if (authLoading || dataLoading) {
    return <div className="min-h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (!stylist) {
    return (
      <div className="container-custom py-16">
        <EmptyState icon={Users} title="Stylist not found" description="This stylist isn't available for booking right now."
          action={<Link to="/stylists"><Button>Browse stylists</Button></Link>} />
      </div>
    )
  }
  if (stylist.user_id === user.id) {
    return (
      <div className="container-custom py-16">
        <EmptyState icon={Users} title="You can't book yourself" description="Use a customer account to book appointments."
          action={<Link to={`/stylists/${id}`}><Button>Back to profile</Button></Link>} />
      </div>
    )
  }

  return (
    <div className="bg-neutral-950 pb-12">
      {/* Header */}
      <div className="bg-neutral-900 border-b border-neutral-800">
        <div className="container-custom py-4">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1 text-gold-400 hover:text-gold-300 hover:underline"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
        </div>
      </div>

      <div className="container-custom mt-6">
        <h1 className="text-2xl font-display font-semibold text-white mb-1">
          Book an Appointment
        </h1>
        <p className="text-neutral-400 mb-6">with {stylist.business_name}</p>

        {/* Steps */}
        <div className="flex items-center overflow-x-auto whitespace-nowrap scrollbar-hide gap-2 mb-6 pb-2">
          {steps.map((step, index) => (
            <div
              key={step.id}
              className="flex items-center flex-shrink-0"
            >
              <div className="flex flex-col items-center min-w-[80px]">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${currentStep > step.id
                    ? 'bg-emerald-500 text-white'
                    : currentStep === step.id
                      ? 'bg-burgundy-600 text-white'
                      : 'bg-neutral-700 text-neutral-400'
                  }`}>
                  {currentStep > step.id ? <Check className="w-4 h-4" /> : step.id}
                </div>
                <p className={`text-xs mt-2 font-medium ${currentStep >= step.id ? 'text-gold-400' : 'text-neutral-400'
                  }`}>
                  {step.title}
                </p>
              </div>
              {index < steps.length - 1 && (
                <div className={`w-16 h-0.5 ${currentStep > step.id ? 'bg-emerald-500' : 'bg-neutral-700'
                  }`} />
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <Card className="p-6">
                {currentStep === 1 && (
                  <div>
                    <h2 className="text-lg font-semibold text-white mb-4">
                      Select a Service
                    </h2>
                    <div className="space-y-3">
                      {services.length === 0 && (
                        <EmptyState icon={Clock} title="No services available" description="This stylist hasn't added any services yet." />
                      )}
                      {services.map((service) => (
                        <button
                          key={service.id}
                          onClick={() => setBooking({ ...booking, serviceId: service.id })}
                          className={`w-full p-4 sm:p-5 rounded-xl border-2 text-left transition-all ${booking.serviceId === service.id
                              ? 'border-gold-500/50 bg-burgundy-900/20'
                              : 'border-neutral-700 hover:border-neutral-600'
                            }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <h3 className="font-medium text-white">{service.name}</h3>
                              <p className="text-sm text-neutral-400">{service.duration_minutes} minutes</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-gold-400">{formatCurrency(Number(service.price))}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>

                    {selectedService && (
                      <div className="mt-6">
                        <h3 className="font-medium text-white mb-3">Service Location</h3>
                        {allowedTypes.length === 0 ? (
                          <p className="text-sm text-neutral-400">This stylist isn't offering this service right now.</p>
                        ) : (
                          <div className="flex gap-4">
                            {allowedTypes.map((type) => (
                              <label key={type} className={`flex-1 p-4 rounded-xl border-2 cursor-pointer transition-all ${booking.serviceType === type
                                  ? 'border-gold-500/50 bg-burgundy-900/20'
                                  : 'border-neutral-700'
                                }`}>
                                <input
                                  type="radio"
                                  name="serviceType"
                                  value={type}
                                  checked={booking.serviceType === type}
                                  onChange={(e) => setBooking({ ...booking, serviceType: e.target.value })}
                                  className="sr-only"
                                />
                                <span className="font-medium text-white">{type === 'home' ? 'Home Service' : 'Salon Visit'}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {currentStep === 2 && (
                  <div>
                    <h2 className="text-lg font-semibold text-white mb-4">
                      Select a Date
                    </h2>
                    <p className="text-sm text-neutral-400 mb-3">Greyed-out days are when {stylist.business_name} is closed.</p>
                    <div className="bg-neutral-800 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-4">
                        <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}>
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <h3 className="font-medium text-white">
                          {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </h3>
                        <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}>
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center mb-2">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                          <div key={day} className="text-xs font-medium text-neutral-400 py-2">
                            {day}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {days.map((day, i) => (
                          <button
                            key={i}
                            disabled={day.disabled || !day.date}
                            onClick={() => day.date && setBooking({ ...booking, date: day.date })}
                            className={`aspect-square rounded-lg flex items-center justify-center text-sm transition-all ${!day.date
                                ? ''
                                : day.disabled
                                  ? 'text-neutral-600 cursor-not-allowed'
                                  : booking.date && booking.date.toDateString() === day.date.toDateString()
                                      ? 'bg-burgundy-600 text-white'
                                    : day.isToday
                                      ? 'border-2 border-gold-500/50 text-gold-400'
                                      : 'hover:bg-neutral-700'
                              }`}
                          >
                            {day.date?.getDate() || ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {currentStep === 3 && (
                  <div>
                    <h2 className="text-lg font-semibold text-white mb-4">
                      Select a Time
                    </h2>
                    {timeSlots.length === 0 ? (
                      <p className="text-neutral-400">
                        No free times on this day. Please go back and pick another date.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {timeSlots.map((time) => (
                          <button
                            key={time}
                            onClick={() => setBooking({ ...booking, time })}
                            className={`p-3 rounded-xl text-sm font-medium transition-all ${booking.time === time
                                ? 'bg-burgundy-600 text-white'
                                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                              }`}
                          >
                            {fmt12(time)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {currentStep === 4 && (
                  <div className="space-y-6">
                    <h2 className="text-lg font-semibold text-white">
                      Confirm Your Details
                    </h2>

                    {booking.serviceType === 'home' && (
                      <div>
                        <label className="label">Service Address</label>
                        <input
                          type="text"
                          value={booking.address}
                          onChange={(e) => setBooking({ ...booking, address: e.target.value })}
                          placeholder="Enter your address"
                          className="input"
                        />
                      </div>
                    )}

                    <div>
                      <label className="label">Special Notes (Optional)</label>
                      <textarea
                        value={booking.notes}
                        onChange={(e) => setBooking({ ...booking, notes: e.target.value })}
                        placeholder="Any special requests or notes for your stylist..."
                        className="input resize-none"
                        rows={3}
                      />
                    </div>

                    <div className="bg-neutral-800 rounded-xl p-4">
                      <h3 className="font-medium text-white mb-3">Booking Summary</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Service</span>
                          <span className="font-medium text-white">{selectedService?.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Date</span>
                          <span className="font-medium text-white">
                            {booking.date?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Time</span>
                          <span className="font-medium text-white">{booking.time && fmt12(booking.time)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Duration</span>
                          <span className="font-medium text-white">{selectedService?.duration_minutes} min</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {currentStep === 5 && (
                  <div className="space-y-6">
                    <h2 className="text-lg font-semibold text-white">
                      Secure Payment
                    </h2>

                    <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.07] p-5">
                      <div className="flex items-start gap-3">
                        <span className="p-2 rounded-xl bg-emerald-500/15 ring-1 ring-emerald-400/40">
                          <ShieldCheck className="w-5 h-5 text-emerald-300" />
                        </span>
                        <div>
                          <p className="font-medium text-white">Pay securely with Paystack</p>
                          <p className="text-sm text-neutral-300 mt-1">
                            You'll be taken to Paystack's encrypted checkout to complete your payment, then brought straight back here. We never see or store your card details.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-4">
                        {[
                          { icon: CreditCard, label: 'Card' },
                          { icon: Landmark, label: 'Bank transfer' },
                          { icon: Smartphone, label: 'USSD' },
                        ].map(({ icon: Icon, label }) => (
                          <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/25 bg-white/5 px-3 py-1 text-xs text-neutral-200">
                            <Icon className="w-3.5 h-3.5 text-gold-300" />
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="bg-neutral-800 rounded-xl p-4">
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Subtotal</span>
                          <span className="text-white">{formatCurrency(Number(selectedService?.price || 0))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Platform fee</span>
                          <span className="text-white">{formatCurrency(platformFee)}</span>
                        </div>
                        <div className="border-t border-neutral-700 pt-2 mt-2">
                          <div className="flex justify-between font-bold">
                            <span className="text-white">Total to pay</span>
                            <span className="text-gold-400">{formatCurrency(total)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Navigation */}
                <div className="flex items-center justify-between mt-8 pt-6 border-t border-neutral-700">
                  <Button variant="ghost" onClick={handlePrev} disabled={currentStep === 1}>
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Back
                  </Button>

                  {currentStep < 5 ? (
                    <Button onClick={handleNext} disabled={!canContinue}>Continue</Button>
                  ) : (
                    <Button onClick={handlePay} loading={loading} disabled={!canContinue}>
                      <Lock className="w-4 h-4 mr-2" />
                      Pay {formatCurrency(total)}
                    </Button>
                  )}
                </div>
              </Card>
            </motion.div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <Card className="p-6">
                <h3 className="font-semibold text-white mb-4">Booking Summary</h3>
                {selectedService && (
                  <div className="space-y-4">
                    <div>
                      <span className="text-sm text-neutral-400">Service</span>
                      <p className="font-medium text-white">{selectedService.name}</p>
                    </div>
                    <div>
                      <span className="text-sm text-neutral-400">Duration</span>
                      <p className="font-medium text-white">{selectedService.duration_minutes} minutes</p>
                    </div>
                    {booking.date && (
                      <div>
                        <span className="text-sm text-neutral-400">Date</span>
                        <p className="font-medium text-white">
                          {booking.date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                        </p>
                      </div>
                    )}
                    {booking.time && (
                      <div>
                        <span className="text-sm text-neutral-400">Time</span>
                        <p className="font-medium text-white">{fmt12(booking.time)}</p>
                      </div>
                    )}
                    <div className="border-t border-neutral-700 pt-4">
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Total</span>
                        <span className="text-xl font-bold text-gold-400">
                          {formatCurrency(total)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

