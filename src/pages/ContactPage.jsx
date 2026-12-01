import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, Phone, MapPin, Clock, Send, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card } from '../components/ui'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useLiveQuery } from '../hooks/useLiveQuery'
import { fetchContactSettings } from '../lib/stylists'
import toast from 'react-hot-toast'

const inquiryTypes = [
  { value: 'general', label: 'General Inquiry' },
  { value: 'support', label: 'Customer Support' },
  { value: 'stylist', label: 'Stylist Inquiry' },
  { value: 'partnership', label: 'Partnership Opportunity' },
  { value: 'press', label: 'Press & Media' },
]

export default function ContactPage() {
  const { user, profile } = useAuth()
  // Contact details are set by the admin (Settings). Empty ones are not shown.
  const { data: contact } = useLiveQuery(fetchContactSettings, [], { realtime: ['platform_settings'], initial: {} })
  const contactMethods = [
    contact?.contact_email && { icon: Mail, title: 'Email Us', value: contact.contact_email, href: `mailto:${contact.contact_email}`, description: 'We typically respond within 24 hours' },
    contact?.contact_phone && { icon: Phone, title: 'Call Us', value: contact.contact_phone, href: `tel:${contact.contact_phone.replace(/\s/g, '')}`, description: 'Phone support' },
    contact?.contact_address && { icon: MapPin, title: 'Visit Us', value: contact.contact_address, description: 'Our office' },
  ].filter(Boolean)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    inquiryType: 'general',
    message: '',
  })
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (user) setFormData((f) => ({ ...f, name: f.name || profile?.full_name || '', email: f.email || user.email || '' }))
  }, [user?.id, profile?.full_name])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.from('support_tickets').insert({
      user_id: user?.id ?? null,
      name: formData.name.trim(),
      email: formData.email.trim(),
      inquiry_type: formData.inquiryType,
      subject: formData.subject.trim(),
      message: formData.message.trim(),
    })
    setLoading(false)
    if (error) {
      toast.error('Sorry, we could not send your message. Please try again.')
      return
    }
    toast.success('Message sent! We\'ll get back to you soon.')
    setFormData({ name: '', email: '', subject: '', inquiryType: 'general', message: '' })
  }

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="section gradient-luxury noise overflow-hidden relative border-b border-gold-500/25">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 -right-24 w-[420px] h-[420px] rounded-full bg-burgundy-500/30 blur-[110px] animate-drift" />
          <div className="absolute -bottom-40 -left-24 w-[380px] h-[380px] rounded-full bg-gold-500/15 blur-[110px] animate-drift-slow" />
        </div>
        <div className="container-custom relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-3xl mx-auto text-center"
          >
            <h1 className="text-4xl md:text-5xl font-display font-semibold text-white mb-6">
              Get in Touch
            </h1>
            <p className="text-lg text-neutral-400">
              Have questions, feedback, or need help? We'd love to hear from you. Our team is here to assist.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Contact Methods (only the ones the admin has filled in) */}
      {contactMethods.length > 0 && (
      <section className="py-12 bg-neutral-900 border-b border-neutral-800">
        <div className="container-custom">
          <div className={`grid gap-6 ${contactMethods.length === 1 ? 'max-w-md mx-auto' : contactMethods.length === 2 ? 'md:grid-cols-2 max-w-3xl mx-auto' : 'md:grid-cols-3'}`}>
            {contactMethods.map((method, index) => (
              <motion.div
                key={method.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="p-6 text-center h-full">
                  <div className="inline-flex p-3 rounded-xl bg-burgundy-900/20 mb-4">
                    <method.icon className="w-6 h-6 text-burgundy-400" />
                  </div>
                  <h3 className="font-semibold text-white mb-1">
                    {method.title}
                  </h3>
                  <p className="text-gold-300 font-medium mb-2 break-words">
                    {method.href ? <a href={method.href} className="hover:underline">{method.value}</a> : method.value}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {method.description}
                  </p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Contact Form */}
      <section className="section">
        <div className="container-custom">
          <div className="grid lg:grid-cols-2 gap-12">
            {/* Form */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-2xl font-display font-semibold text-white mb-6">
                Send Us a Message
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Name</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Your name"
                      className="input"
                    />
                  </div>
                  <div>
                    <label className="label">Email</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="your@email.com"
                      className="input"
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Inquiry Type</label>
                  <select
                    value={formData.inquiryType}
                    onChange={(e) => setFormData({ ...formData, inquiryType: e.target.value })}
                    className="input"
                  >
                    {inquiryTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label">Subject</label>
                  <input
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="What is this about?"
                    className="input"
                  />
                </div>

                <div>
                  <label className="label">Message</label>
                  <textarea
                    required
                    rows={5}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Tell us more about your inquiry..."
                    className="input resize-none"
                  />
                </div>

                <Button type="submit" size="lg" loading={loading} className="w-full sm:w-auto">
                  <Send className="w-4 h-4 mr-2" />
                  Send Message
                </Button>
              </form>
            </motion.div>

            {/* Support Info */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <Card className="p-8 h-full bg-neutral-800/50 border-0">
                <MessageCircle className="w-12 h-12 text-gold-400 mb-6" />
                <h2 className="text-2xl font-display font-bold text-white mb-4">
                  Need Quick Help?
                </h2>
                <p className="text-neutral-400 mb-6">
                  Our help center has answers to the most commonly asked questions. You might find what you're looking for there.
                </p>

                <div className="space-y-4 mb-8">
                  <div className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-emerald-500 mt-0.5" />
                    <div>
                      <p className="font-medium text-white">Response Time</p>
                      <p className="text-sm text-neutral-400">
                        We aim to respond within 24 hours on business days.
                      </p>
                    </div>
                  </div>
                </div>

                <Link to="/faq">
                  <Button variant="outline" className="w-full">
                    Visit Help Center
                  </Button>
                </Link>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  )
}

