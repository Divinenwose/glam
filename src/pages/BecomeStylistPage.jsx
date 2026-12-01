import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Scissors, Award, Users, CreditCard, UserPlus, ClipboardList, BadgeCheck, CalendarCheck } from 'lucide-react'
import { Card } from '../components/ui'
import { useAuth } from '../context/AuthContext'

const benefits = [
  { icon: Users, title: 'Reach New Clients', description: 'Get discovered by customers looking for a stylist near them.' },
  { icon: CreditCard, title: 'Secure Payments', description: 'Customers pay online up front. Withdraw your earnings to your bank account.' },
  { icon: Award, title: 'Build Your Reputation', description: 'Collect reviews from real, completed bookings and grow your rating.' },
]

const steps = [
  { icon: UserPlus, title: 'Create your account', description: 'Sign up and choose "Stylist".' },
  { icon: ClipboardList, title: 'Set up your profile', description: 'Add your business details, photos, opening hours and the services you offer with their prices.' },
  { icon: BadgeCheck, title: 'Get approved', description: 'Our team reviews your profile. Once approved, you appear in search.' },
  { icon: CalendarCheck, title: 'Take bookings', description: 'Customers book and pay online. You confirm, do the work, and get paid.' },
]

export default function BecomeStylistPage() {
  const { user, role } = useAuth()

  const cta =
    role === 'stylist'
      ? { to: '/stylist/profile', label: 'Complete your stylist profile' }
      : user
        ? null
        : { to: '/register', label: 'Create a stylist account' }

  return (
    <div className="min-h-screen bg-neutral-950">
      <div className="bg-neutral-900 border-b border-neutral-800">
        <div className="container-custom py-12 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Scissors className="w-10 h-10 text-gold-300 mx-auto mb-4" />
            <h1 className="text-3xl md:text-4xl font-display font-bold text-white mb-3">Become a Hairstylist</h1>
            <p className="text-neutral-400 max-w-xl mx-auto">
              Join our marketplace and start growing your business today.
            </p>
            <div className="mt-8">
              {cta ? (
                <Link to={cta.to} className="btn-primary btn-lg group">
                  {cta.label}
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              ) : (
                <p className="text-neutral-300">
                  You're signed in with a customer account. To become a stylist, sign out and create a new account with the Stylist option.
                </p>
              )}
              {!user && (
                <p className="text-sm text-neutral-400 mt-4">
                  Already have an account? <Link to="/login" className="text-gold-300 hover:underline">Sign in</Link>
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      <div className="container-custom py-12 space-y-14">
        <div className="grid md:grid-cols-3 gap-6">
          {benefits.map((b, i) => (
            <motion.div key={b.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
              <Card className="p-6 h-full">
                <div className="inline-flex p-3 rounded-xl bg-burgundy-900/30 mb-4">
                  <b.icon className="w-6 h-6 text-gold-400" />
                </div>
                <h3 className="font-semibold text-white mb-1">{b.title}</h3>
                <p className="text-sm text-neutral-400">{b.description}</p>
              </Card>
            </motion.div>
          ))}
        </div>

        <div>
          <h2 className="text-2xl font-display font-semibold text-white text-center mb-8">How it works</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st, i) => (
              <motion.div key={st.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
                <Card className="p-6 h-full">
                  <span className="text-4xl font-display font-semibold text-gradient">{String(i + 1).padStart(2, '0')}</span>
                  <div className="flex items-center gap-2 mt-3 mb-2">
                    <st.icon className="w-5 h-5 text-emerald-300" />
                    <h3 className="font-semibold text-white">{st.title}</h3>
                  </div>
                  <p className="text-sm text-neutral-400">{st.description}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
