import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  X, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, UserPlus, MailCheck, LogIn, Search, CalendarClock, CreditCard,
  Scissors, UserRound, Store, Wallet, BadgeCheck, Users,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Logo from '../ui/Logo'

const SEEN_KEY = 'hg_welcome_seen'

const GUIDES = {
  customer: {
    label: 'Customer',
    blurb: 'Find and book a hairstylist',
    icon: UserRound,
    cta: 'Create a customer account',
    steps: [
      { icon: UserPlus, title: 'Create your account', text: 'Tap Get started, choose Customer, and fill in your name, email and a password.' },
      { icon: MailCheck, title: 'Verify your email', text: 'Open the email we send you and tap the link. Check spam if you do not see it.' },
      { icon: LogIn, title: 'Sign in', text: 'Sign in with your email and password to reach your dashboard.' },
      { icon: Search, title: 'Find your stylist', text: 'Browse Find Stylists or Styles, open a profile you like and press book.' },
      { icon: CalendarClock, title: 'Pick a time', text: 'Choose a service, a date and a time. Add your address for a home visit.' },
      { icon: CreditCard, title: 'Pay and relax', text: 'Pay securely with Paystack. The stylist confirms, and you track it in Bookings.' },
    ],
  },
  stylist: {
    label: 'Hairstylist',
    blurb: 'Offer services and grow your business',
    icon: Scissors,
    cta: 'Create a stylist account',
    steps: [
      { icon: UserPlus, title: 'Create your account', text: 'Tap Become a Stylist, choose Hairstylist, and fill in the sign-up form.' },
      { icon: MailCheck, title: 'Verify and sign in', text: 'Confirm your email, then sign in. You land on your stylist dashboard.' },
      { icon: Store, title: 'Build your profile', text: 'Add your business name, city and a short bio so clients can get to know you.' },
      { icon: Scissors, title: 'Add services and hours', text: 'Pick styles from the catalogue, set prices and durations, and set your working hours.' },
      { icon: Wallet, title: 'Add your bank account', text: 'Under Earnings, add the account where your payouts should go.' },
      { icon: BadgeCheck, title: 'Get approved and go live', text: 'Our team reviews your profile. Once approved, customers can find and book you.' },
    ],
  },
}

/** One card in the deck. Its place in the stack decides where it sits; the inner layer does the fly-out. */
function DeckCard({ step, index, pos, total, leaving, reduce }) {
  const Icon = step.icon
  const place = [
    { y: 0, scale: 1, rotate: 0, opacity: 1 },
    { y: 14, scale: 0.95, rotate: 2.5, opacity: 0.92 },
    { y: 28, scale: 0.9, rotate: -2.5, opacity: 0.75 },
  ][Math.min(pos, 3)] || { y: 40, scale: 0.86, rotate: 0, opacity: 0 }
  const target = pos > 2 ? { y: 40, scale: 0.86, rotate: 0, opacity: 0 } : place
  return (
    <motion.div
      className="absolute inset-0"
      style={{ zIndex: total - pos }}
      initial={false}
      animate={target}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24 }}
    >
      <motion.div
        className="h-full rounded-2xl border border-gold-500/30 bg-gradient-to-br from-[#3A0B1E] to-[#1B0A12] p-6 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] flex flex-col"
        animate={leaving && !reduce ? { x: [0, 230, 0], rotate: [0, 12, 0] } : { x: 0, rotate: 0 }}
        transition={leaving ? { duration: 0.55, ease: 'easeInOut' } : { duration: 0 }}
      >
        <div style={{ opacity: pos === 0 ? 1 : 0, transition: reduce ? undefined : 'opacity 0.25s' }}>
          <div className="flex items-center justify-between mb-5">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gold-500/15 text-gold-300">
              <Icon className="h-6 w-6" />
            </span>
            <span className="text-xs font-semibold tracking-widest text-gold-400/80">STEP {index + 1} OF {total}</span>
          </div>
          <h3 className="text-xl font-display font-semibold text-white mb-2">{step.title}</h3>
          <p className="text-neutral-300 leading-relaxed">{step.text}</p>
        </div>
      </motion.div>
    </motion.div>
  )
}

function Deck({ steps, reduce }) {
  const n = steps.length
  const [top, setTop] = useState(0)
  const [leaving, setLeaving] = useState(null)
  const [auto, setAuto] = useState(!reduce)
  const timer = useRef(null)

  const go = useCallback((dir) => {
    setLeaving(dir > 0 ? top : (top - 1 + n) % n)
    setTop((t) => (t + dir + n) % n)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setLeaving(null), 600)
  }, [top, n])

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!auto) return undefined
    const id = setInterval(() => go(1), 4200)
    return () => clearInterval(id)
  }, [auto, go])

  const manual = (dir) => { setAuto(false); go(dir) }

  return (
    <div onMouseEnter={() => setAuto(false)}>
      <div className="relative mx-auto h-[210px] w-full max-w-[340px] sm:h-[200px]" aria-live="polite">
        {steps.map((s, i) => (
          <DeckCard key={s.title} step={s} index={i} pos={(i - top + n) % n} total={n} leaving={leaving === i} reduce={reduce} />
        ))}
      </div>
      <div className="mt-12 flex items-center justify-center gap-4">
        <button type="button" onClick={() => manual(-1)} aria-label="Previous step" className="rounded-full border border-gold-500/30 p-2 text-gold-300 hover:bg-white/5">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="flex gap-1.5" role="tablist" aria-label="Steps">
          {steps.map((s, i) => (
            <button
              key={s.title}
              type="button"
              aria-label={`Go to step ${i + 1}`}
              onClick={() => { setAuto(false); setLeaving(null); setTop(i) }}
              className={`h-2 rounded-full transition-all ${i === top ? 'w-6 bg-gold-400' : 'w-2 bg-neutral-600 hover:bg-neutral-500'}`}
            />
          ))}
        </div>
        <button type="button" onClick={() => manual(1)} aria-label="Next step" className="rounded-full border border-gold-500/30 p-2 text-gold-300 hover:bg-white/5">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}

/** A pop-up shown once per visit to people who are not signed in: choose Customer or Stylist, then see the steps as a deck of cards. */
export default function WelcomeGuide() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState(null)

  useEffect(() => {
    if (loading || user) return undefined
    let seen = false
    try { seen = sessionStorage.getItem(SEEN_KEY) === '1' } catch { /* storage unavailable */ }
    if (seen) return undefined
    const id = setTimeout(() => setOpen(true), 900)
    return () => clearTimeout(id)
  }, [loading, user])

  const close = useCallback(() => {
    setOpen(false)
    try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  const guide = role ? GUIDES[role] : null
  const start = () => { close(); navigate(`/register?role=${role}`) }
  const signIn = () => { close(); navigate('/login') }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-label="How to get started with Hairlium Glam"
            className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border border-gold-500/30 bg-gradient-to-b from-[#2A0716] to-[#12070C] p-6 sm:p-8 shadow-2xl"
            initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          >
            <button type="button" onClick={close} aria-label="Close" className="absolute right-4 top-4 rounded-full p-2 text-neutral-400 hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 flex justify-center"><Logo size="sm" /></div>

            <AnimatePresence mode="wait" initial={false}>
              {!guide ? (
                <motion.div key="choose" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
                  <h2 className="text-center text-2xl font-display font-semibold text-white">Welcome</h2>
                  <p className="mt-1 mb-6 text-center text-neutral-400">How would you like to use Hairlium Glam?</p>
                  <div className="grid gap-3">
                    {Object.entries(GUIDES).map(([id, g]) => {
                      const Icon = g.icon
                      return (
                        <motion.button
                          key={id} type="button" onClick={() => setRole(id)}
                          whileHover={reduce ? undefined : { y: -3 }} whileTap={reduce ? undefined : { scale: 0.98 }}
                          className="flex items-center gap-4 rounded-2xl border border-gold-500/25 bg-white/5 p-4 text-left transition-colors hover:border-gold-400/60 hover:bg-white/10"
                        >
                          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold-500/15 text-gold-300"><Icon className="h-6 w-6" /></span>
                          <span className="flex-1">
                            <span className="block font-semibold text-white">I am a {g.label.toLowerCase()}</span>
                            <span className="block text-sm text-neutral-400">{g.blurb}</span>
                          </span>
                          <ArrowRight className="h-5 w-5 text-gold-400" />
                        </motion.button>
                      )
                    })}
                  </div>
                  <button type="button" onClick={close} className="mt-5 block w-full text-center text-sm text-neutral-500 hover:text-neutral-300">Skip for now</button>
                </motion.div>
              ) : (
                <motion.div key={role} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.25 }}>
                  <button type="button" onClick={() => setRole(null)} className="mb-3 inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-white">
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <h2 className="text-center text-2xl font-display font-semibold text-white">
                    {role === 'customer' ? 'Booking in 6 easy steps' : 'Going live in 6 easy steps'}
                  </h2>
                  <p className="mt-1 mb-6 text-center text-neutral-400">Tap the arrows to flip through the cards.</p>
                  <Deck steps={guide.steps} reduce={reduce} />
                  <button type="button" onClick={start} className="btn btn-primary mt-8 w-full">
                    {guide.cta} <ArrowRight className="ml-2 h-4 w-4" />
                  </button>
                  <button type="button" onClick={signIn} className="mt-3 block w-full text-center text-sm text-neutral-400 hover:text-white">
                    Already have an account? <span className="text-gold-300">Sign in</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
