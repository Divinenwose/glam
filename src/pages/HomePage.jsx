import { useMemo, useState } from 'react'
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Shield, Clock, Star, Sparkles, CreditCard, Check,
  ChevronRight, ChevronDown, ArrowRight, Scissors, Users, MapPin, Heart,
} from 'lucide-react'
import SearchBar from '../components/ui/SearchBar'
import { StylistCard } from '../components/ui/StylistCard'
import { ReviewCard } from '../components/ui/ReviewCard'
import { EmptyState } from '../components/ui'
import { useLiveQuery, unwrap } from '../hooks/useLiveQuery'
import { useFavorites } from '../hooks/useFavorites'
import { supabase } from '../lib/supabase'
import { fetchStylists } from '../lib/stylists'
import { SERVICE_CATEGORIES } from '../constants'
import {
  Reveal, Stagger, StaggerItem, SplitWords, Counter, Marquee,
  SpotlightCard, Parallax, Float, Sparkles as SparkleField,
} from '../components/motion'

const faqs = [
  {
    question: 'How do I book a hairstylist?',
    answer: 'Simply search for stylists in your area, browse their profiles and services, select your preferred date and time, and complete the booking. You\'ll receive confirmation once the stylist accepts.',
  },
  {
    question: 'What payment methods are accepted?',
    answer: 'Payments are made securely online through Paystack: debit/credit card, bank transfer or USSD. All prices are in Naira (₦).',
  },
  {
    question: 'Can I get a refund if I\'m not satisfied?',
    answer: 'If a stylist declines or cancels, you are refunded in full automatically. If you cancel, you get a full refund when the booking is still awaiting confirmation or is more than 24 hours away.',
  },
  {
    question: 'How do stylists get verified?',
    answer: 'Every stylist is reviewed and approved by our team before they appear on GlamBook.',
  },
]

const whyChooseUs = [
  {
    icon: Shield,
    title: 'Verified Professionals',
    description: 'Every stylist is reviewed and approved by our team before customers can find and book them.',
  },
  {
    icon: Star,
    title: 'Quality Guaranteed',
    description: 'Cancelled by the stylist? You are refunded automatically. Every review comes from a completed booking.',
  },
  {
    icon: Clock,
    title: 'Easy Booking',
    description: 'Book your next appointment in minutes with real-time availability and instant confirmation.',
  },
  {
    icon: CreditCard,
    title: 'Secure Payments',
    description: 'Your payments are protected with industry-standard encryption and fraud protection.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Search & Discover',
    description: 'Browse approved hairstylists by location, service, rating, and price.',
  },
  {
    number: '02',
    title: 'Choose Your Stylist',
    description: 'View portfolios, reviews, and services to find the perfect match for your needs.',
  },
  {
    number: '03',
    title: 'Book & Pay',
    description: 'Select your preferred time, book securely, and pay with your favorite payment method.',
  },
  {
    number: '04',
    title: 'Get Styled',
    description: 'Enjoy your appointment! Rate and review to help others find great stylists.',
  },
]

const marqueeItems = [
  'Box Braids', 'Silk Press', 'Balayage', 'Locs', 'Bridal Styling', 'Fades',
  'Knotless Braids', 'Color Correction', 'Natural Hair', 'Cornrows', 'Twists', 'Updos',
]

function SectionHeading({ eyebrow, title, subtitle, align = 'center', className = '' }) {
  return (
    <Reveal className={`${align === 'center' ? 'text-center mx-auto' : ''} max-w-2xl mb-14 ${className}`}>
      {eyebrow && <span className="eyebrow mb-4">{eyebrow}</span>}
      <h2 className="text-3xl md:text-5xl font-display font-semibold text-white leading-[1.1] mt-3">{title}</h2>
      {subtitle && <p className="text-lg text-neutral-300 mt-5 leading-relaxed">{subtitle}</p>}
    </Reveal>
  )
}

function FaqItem({ faq, open, onToggle, index }) {
  return (
    <Reveal delay={index * 0.08} y={20}>
      <div
        className={`rounded-2xl border transition-all duration-500 ${
          open ? 'border-gold-500/50 bg-white/[0.04] shadow-gold' : 'border-gold-500/15 bg-white/[0.02] hover:border-gold-500/35'
        }`}
      >
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-between gap-4 p-6 text-left"
          aria-expanded={open}
        >
          <h3 className="font-display text-lg md:text-xl text-white">{faq.question}</h3>
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.4 }}
            className={`flex-shrink-0 p-2 rounded-full border ${open ? 'border-gold-400 text-gold-300' : 'border-neutral-600 text-neutral-400'}`}
          >
            <ChevronDown className="w-4 h-4" />
          </motion.span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <p className="px-6 pb-6 text-neutral-300 leading-relaxed">{faq.answer}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Reveal>
  )
}

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState(0)
  const { scrollY } = useScroll()
  const heroY = useTransform(scrollY, [0, 600], [0, 120])
  const { isFavorite, toggle } = useFavorites()

  // Everything below is live: it updates as stylists join and reviews come in
  const { data, loading } = useLiveQuery(
    async () => {
      const [stylists, reviews, stats] = await Promise.all([
        fetchStylists(),
        supabase.from('public_reviews').select('*').gte('rating', 4).not('comment', 'is', null)
          .order('created_at', { ascending: false }).limit(3).then(unwrap),
        supabase.rpc('public_stats').then(unwrap),
      ])
      return { stylists, reviews: reviews || [], stats: stats || {} }
    },
    [],
    { realtime: ['stylists', 'reviews', 'bookings'], initial: { stylists: [], reviews: [], stats: {} } },
  )
  const stylists = data?.stylists || []
  const reviews = (data?.reviews || []).filter((r) => r.comment)
  const featured = useMemo(
    () => [...stylists].sort((a, b) => (b.rating * Math.log(2 + b.review_count)) - (a.rating * Math.log(2 + a.review_count))).slice(0, 4),
    [stylists],
  )
  const cityCount = new Set(stylists.map((st) => st.city.trim().toLowerCase()).filter(Boolean)).size
  const stats = [
    { to: Number(data?.stats?.stylists) || 0, label: 'Approved Stylists', icon: Scissors },
    { to: Number(data?.stats?.bookings) || 0, label: 'Appointments Completed', icon: Heart },
    { to: cityCount, label: 'Cities', icon: MapPin },
    { to: Number(data?.stats?.avg_rating) || 0, decimals: 1, suffix: '/5', label: 'Average Rating', icon: Star },
  ].filter((st) => st.to > 0)
  const happyClients = Number(data?.stats?.bookings) || 0

  return (
    <div className="min-h-screen overflow-x-clip">
      {/* ───────────── Hero ───────────── */}
      <section className="relative overflow-hidden gradient-luxury noise">
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div className="absolute -top-40 -right-32 w-[560px] h-[560px] rounded-full bg-burgundy-500/30 blur-[120px] animate-drift" />
          <div className="absolute -bottom-48 -left-32 w-[520px] h-[520px] rounded-full bg-gold-500/20 blur-[120px] animate-drift-slow" />
          <div className="absolute top-1/3 left-1/2 w-[380px] h-[380px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[110px] animate-drift" />
          <div className="absolute -bottom-40 -right-24 w-[460px] h-[460px] rounded-full bg-emerald-500/20 blur-[120px] animate-drift-slow" />
          <div className="absolute inset-0 bg-dots opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        </div>
        <SparkleField count={22} />

        <div className="container-custom relative">
          <motion.div style={{ y: heroY }} className="pt-20 pb-24 lg:pt-28 lg:pb-32">
            <div className="max-w-4xl mx-auto text-center">
              <motion.span
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.7 }}
                className="inline-flex max-w-full items-center gap-2 px-4 sm:px-5 py-2 rounded-full border border-gold-500/40 bg-gold-500/10 text-gold-200 text-xs sm:text-sm font-medium whitespace-nowrap mb-8 backdrop-blur-md"
              >
                <Sparkles className="w-4 h-4 shrink-0 text-gold-300" />
                {stylists.length > 0
                  ? `${stylists.length} approved ${stylists.length === 1 ? 'hairstylist' : 'hairstylists'} ready to book`
                  : 'Premium hairstylist booking, made simple'}
              </motion.span>

              <h1 className="text-5xl md:text-6xl lg:text-7xl font-display font-semibold text-white mb-7 leading-[1.05]">
                <SplitWords text="Find Your Perfect" delay={0.15} />
                <br />
                <span className="text-gradient">
                  <SplitWords text="Hairstylist Today" delay={0.5} />
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.9 }}
                className="text-lg md:text-xl text-neutral-200/90 mb-12 max-w-2xl mx-auto leading-relaxed"
              >
                Connect with verified beauty professionals in your area. Browse portfolios, read reviews, and book your next appointment with confidence.
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 1.05, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-4xl mx-auto relative"
            >
              <div className="absolute -inset-px gold-border-anim pointer-events-none" style={{ borderRadius: '1.5rem' }} aria-hidden="true" />
              <SearchBar />
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.5, duration: 0.8 }}
              className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 mt-12 text-neutral-200"
            >
              {[
                { icon: Shield, text: 'Verified Stylists', color: 'text-emerald-400' },
                { icon: Star, text: '4.8 Avg Rating', color: 'text-gold-400' },
                { icon: CreditCard, text: 'Secure Payments', color: 'text-burgundy-300' },
              ].map(({ icon: Icon, text, color }) => (
                <div key={text} className="flex items-center gap-2.5">
                  <Icon className={`w-5 h-5 ${color}`} />
                  <span className="text-sm tracking-wide">{text}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>
        </div>

        <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-gold-500/50 to-transparent" />
      </section>

      {/* ───────────── Marquee ───────────── */}
      <section className="relative py-7 bg-[#0A0508] border-b border-gold-500/10">
        <Marquee speed={45}>
          {marqueeItems.map((item, i) => (
            <span key={item} className="flex items-center gap-12 whitespace-nowrap">
              <span className="font-display text-2xl md:text-3xl text-neutral-300/80 hover:text-gold-300 transition-colors">{item}</span>
              <Sparkles className={`w-5 h-5 ${i % 2 ? 'text-emerald-400/80' : 'text-gold-500/70'}`} />
            </span>
          ))}
        </Marquee>
      </section>

      {/* ───────────── How it works ───────────── */}
      <section className="section-alt">
        <div className="container-custom">
          <SectionHeading
            eyebrow="Simple & seamless"
            title="How GlamBook Works"
            subtitle="Book your next hairstyle in four effortless steps."
          />

          <Stagger className="relative grid md:grid-cols-2 lg:grid-cols-4 gap-6" gap={0.12}>
            <div className="hidden lg:block absolute top-[3.2rem] left-[12%] right-[12%] h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent" aria-hidden="true" />
            {steps.map((step) => (
              <StaggerItem key={step.number} className="relative">
                <SpotlightCard className="card h-full p-7 group hover:border-gold-500/45 transition-colors duration-500">
                  <span className="block text-6xl font-display font-semibold text-gradient leading-none">{step.number}</span>
                  <h3 className="text-xl font-display font-semibold text-white mt-6 mb-3">{step.title}</h3>
                  <p className="text-neutral-300 leading-relaxed">{step.description}</p>
                  <div className="mt-6 h-px w-10 bg-emerald-400/70 group-hover:w-full transition-all duration-700" />
                </SpotlightCard>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───────────── Featured stylists ───────────── */}
      <section className="section">
        <div className="container-custom">
          <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12">
            <div className="max-w-xl">
              <span className="eyebrow mb-4">Handpicked talent</span>
              <h2 className="text-3xl md:text-5xl font-display font-semibold text-white mt-3 leading-[1.1]">Featured Stylists</h2>
              <p className="text-lg text-neutral-300 mt-4">Top-rated professionals on GlamBook</p>
            </div>
            <Link to="/stylists" className="btn-outline hidden md:inline-flex group">
              View All Stylists
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </Reveal>

          {!loading && featured.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Our first stylists are joining soon"
              description="Check back shortly, or join GlamBook as a stylist and be one of the first."
              action={<Link to="/register" className="btn-primary">Join as a stylist</Link>}
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {featured.map((stylist, index) => (
                <StylistCard key={stylist.id} stylist={stylist} index={index} isFavorite={isFavorite(stylist.id)} onToggleFavorite={toggle} />
              ))}
            </div>
          )}

          <div className="text-center mt-10 md:hidden">
            <Link to="/stylists" className="btn-outline">
              View All Stylists
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ───────────── Browse by style ───────────── */}
      <section className="section-alt">
        <div className="container-custom">
          <SectionHeading
            eyebrow="Find your look"
            title="Browse by Style"
            subtitle="Pick a service and see the stylists who offer it."
          />

          <Stagger className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4" gap={0.08}>
            {SERVICE_CATEGORIES.slice(0, 6).map((style, i) => (
              <StaggerItem key={style.id} y={36} className={i % 2 === 1 ? 'lg:mt-8' : ''}>
                <Link
                  to={`/stylists?service=${encodeURIComponent(style.name)}`}
                  className="group relative block overflow-hidden rounded-2xl aspect-[3/4] border border-gold-500/20 hover:border-gold-400/60 transition-colors duration-500 shadow-soft bg-gradient-to-br from-burgundy-800 via-burgundy-900 to-[#1B1016]"
                >
                  <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-emerald-500/15 blur-2xl group-hover:bg-emerald-500/30 transition-colors duration-500" aria-hidden="true" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Scissors className="w-10 h-10 text-gold-300/60 group-hover:text-gold-300 group-hover:rotate-12 transition-all duration-500" />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <h3 className="text-white font-display text-lg text-center">{style.name}</h3>
                    <div className="mx-auto mt-2 h-px w-6 bg-gold-400 group-hover:w-16 transition-all duration-500" />
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
          <div className="hidden lg:block h-8" aria-hidden="true" />
        </div>
      </section>

      {/* ───────────── Why choose us ───────────── */}
      <section className="section">
        <div className="container-custom">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <Reveal x={-30} y={0}>
                <span className="eyebrow mb-4">Why choose us</span>
                <h2 className="text-3xl md:text-5xl font-display font-semibold text-white mt-3 mb-6 leading-[1.1]">
                  The Smart Way to Find Your <span className="text-gradient">Hairstylist</span>
                </h2>
                <p className="text-lg text-neutral-300 mb-10 leading-relaxed">
                  We connect you with verified beauty professionals, ensuring quality, safety, and convenience every step of the way.
                </p>
              </Reveal>

              <Stagger className="grid sm:grid-cols-2 gap-5" gap={0.1}>
                {whyChooseUs.map((item) => (
                  <StaggerItem key={item.title}>
                    <SpotlightCard className="h-full rounded-2xl border border-gold-500/15 bg-white/[0.03] p-5 hover:border-gold-500/40 transition-colors duration-500 group">
                      <div className="inline-flex p-3 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-900 ring-1 ring-emerald-400/40 shadow-[0_8px_24px_-10px_rgba(16,185,129,0.6)] mb-4 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500">
                        <item.icon className="w-6 h-6 text-emerald-100" />
                      </div>
                      <h3 className="font-display text-lg font-semibold text-white mb-1.5">{item.title}</h3>
                      <p className="text-sm text-neutral-400 leading-relaxed">{item.description}</p>
                    </SpotlightCard>
                  </StaggerItem>
                ))}
              </Stagger>
            </div>

            <Reveal x={30} y={0} className="relative">
              <div className="absolute -inset-8 rounded-full bg-burgundy-600/25 blur-3xl" aria-hidden="true" />
              <div className="relative grid grid-cols-2 gap-4">
                <Parallax offset={24}>
                  <div className="rounded-3xl border border-gold-500/30 shadow-soft-lg h-72 flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-burgundy-700 via-burgundy-900 to-[#1B1016]">
                    <Scissors className="w-12 h-12 text-gold-300" />
                    <p className="font-display text-xl text-white text-center px-4">Approved professionals</p>
                  </div>
                </Parallax>
                <Parallax offset={-24} className="mt-12">
                  <div className="rounded-3xl border border-emerald-400/30 shadow-soft-lg h-72 flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-emerald-800 via-emerald-950 to-[#0E080B]">
                    <CreditCard className="w-12 h-12 text-emerald-200" />
                    <p className="font-display text-xl text-white text-center px-4">Secure online payment</p>
                  </div>
                </Parallax>
              </div>
              {happyClients > 0 && (
                <Float amplitude={10} className="absolute -bottom-8 -left-4 sm:-left-8">
                  <div className="glass rounded-2xl shadow-gold p-5 sm:p-6">
                    <div className="flex items-center gap-4">
                      <div className="text-4xl sm:text-5xl font-display font-semibold text-gradient">
                        <Counter to={happyClients} />
                      </div>
                      <div>
                        <p className="font-semibold text-white">{happyClients === 1 ? 'Appointment' : 'Appointments'}</p>
                        <p className="text-sm text-neutral-400">completed on GlamBook</p>
                      </div>
                    </div>
                  </div>
                </Float>
              )}
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────── Stats band ───────────── */}
      {stats.length > 0 && (
      <section className="relative py-20 gradient-beauty noise overflow-hidden border-y border-gold-500/25">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(700px_320px_at_85%_100%,rgba(16,185,129,0.22),transparent_70%),radial-gradient(500px_260px_at_8%_0%,rgba(16,185,129,0.12),transparent_70%)]" aria-hidden="true" />
        <div className="absolute inset-0 bg-dots opacity-30 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)] pointer-events-none" aria-hidden="true" />
        <div className="container-custom relative">
          <Stagger className="flex flex-wrap justify-center gap-x-16 gap-y-10" gap={0.12}>
            {stats.map((stat) => (
              <StaggerItem key={stat.label} className="text-center">
                <div className="inline-flex p-3 rounded-full border border-emerald-400/50 bg-emerald-500/10 mb-4 animate-pulse-glow-emerald">
                  <stat.icon className="w-5 h-5 text-emerald-300" />
                </div>
                <div className="text-4xl md:text-5xl font-display font-semibold text-white">
                  <Counter to={stat.to} decimals={stat.decimals || 0} suffix={stat.suffix} />
                </div>
                <p className="mt-2 text-sm uppercase tracking-[0.18em] text-gold-300/90">{stat.label}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
      )}

      {/* ───────────── Reviews ───────────── */}
      {reviews.length > 0 && (
      <section className="section-alt">
        <div className="container-custom">
          <SectionHeading
            eyebrow="Loved by clients"
            title="What Our Customers Say"
            subtitle="Reviews from customers who completed a booking."
          />
          <div className="grid md:grid-cols-3 gap-6">
            {reviews.map((review, index) => (
              <ReviewCard key={review.id} review={review} index={index} />
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ───────────── Become a stylist ───────────── */}
      <section className="section gradient-beauty noise overflow-hidden">
        <div className="absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-emerald-500/15 blur-[110px] animate-drift-slow pointer-events-none" aria-hidden="true" />
        <div className="absolute -top-24 right-0 w-[420px] h-[420px] rounded-full bg-gold-500/15 blur-3xl animate-drift pointer-events-none" aria-hidden="true" />
        <div className="container-custom relative">
          <div className="grid lg:grid-cols-2 gap-14 items-center">
            <Reveal x={-30} y={0} className="text-white">
              <span className="eyebrow mb-4">For professionals</span>
              <h2 className="text-3xl md:text-5xl font-display font-semibold mt-3 mb-6 leading-[1.1]">
                Join Our Community of <span className="text-gradient">Stylists</span>
              </h2>
              <p className="text-lg text-neutral-200/90 mb-8 leading-relaxed">
                Grow your business, reach new clients, and manage your schedule with ease. Join GlamBook and start taking bookings today.
              </p>
              <ul className="space-y-4 mb-10">
                {['Create your free profile', 'Showcase your portfolio', 'Accept bookings 24/7', 'Get paid straight to your bank account'].map((benefit, i) => (
                  <motion.li
                    key={benefit}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.15 + i * 0.1, duration: 0.6 }}
                    className="flex items-center gap-3"
                  >
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500/20 ring-1 ring-emerald-400/70">
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    </span>
                    <span className="text-neutral-100">{benefit}</span>
                  </motion.li>
                ))}
              </ul>
              <Link to="/become-stylist" className="btn-primary btn-lg group">
                Become a Stylist
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </Reveal>

            <Reveal x={30} y={0} className="hidden lg:block relative">
              <div className="absolute -inset-4 rounded-[2rem] border border-gold-500/30 rotate-3" aria-hidden="true" />
              <div className="relative rounded-[2rem] border border-gold-500/40 shadow-soft-lg h-[460px] flex flex-col items-center justify-center gap-5 bg-gradient-to-br from-burgundy-700 via-burgundy-900 to-[#1B1016] overflow-hidden">
                <div className="absolute -bottom-16 -right-16 w-64 h-64 rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true" />
                <Scissors className="relative w-16 h-16 text-gold-300" />
                <p className="relative font-display text-2xl text-white text-center px-8">Your chair, your schedule, your clients</p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────── FAQ ───────────── */}
      <section className="section">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto">
            <SectionHeading
              eyebrow="Good to know"
              title="Frequently Asked Questions"
              subtitle="Got questions? We've got answers."
            />
            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <FaqItem
                  key={faq.question}
                  faq={faq}
                  index={index}
                  open={openFaq === index}
                  onToggle={() => setOpenFaq(openFaq === index ? null : index)}
                />
              ))}
            </div>

            <Reveal className="text-center mt-12">
              <p className="text-neutral-300 mb-5">Still have questions?</p>
              <Link to="/contact" className="btn-primary">
                Contact Our Support Team
              </Link>
            </Reveal>
          </div>
        </div>
      </section>
    </div>
  )
}
