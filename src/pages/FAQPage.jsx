import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Search, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Input } from '../components/ui'

const faqCategories = [
  {
    id: 'booking',
    title: 'Booking & Appointments',
    faqs: [
      {
        question: 'How do I book a hairstylist?',
        answer: 'To book a hairstylist, search for stylists using our search bar, open a profile, choose a service, pick a date and an available time, and pay securely online. The stylist then confirms your booking and you are notified.',
      },
      {
        question: 'Can I cancel or reschedule my appointment?',
        answer: 'Yes. From your Bookings page you can cancel a booking. If it is still awaiting confirmation, or the appointment is more than 24 hours away, you get a full refund. Cancelling less than 24 hours before a confirmed appointment is not refunded. To change the time, cancel and book a new slot.',
      },
      {
        question: 'What happens if the stylist cancels?',
        answer: 'If a stylist declines or cancels your appointment, you receive a full refund automatically to your original payment method.',
      },
      {
        question: 'How far in advance should I book?',
        answer: 'We recommend booking a few days ahead for regular appointments. For weddings or events, book a few weeks ahead. Bookings need at least one hour of notice.',
      },
    ],
  },
  {
    id: 'payments',
    title: 'Payments & Pricing',
    faqs: [
      {
        question: 'What payment methods are accepted?',
        answer: 'Payments are processed securely by Paystack. You can pay by debit/credit card, bank transfer or USSD. All prices are in Naira (₦).',
      },
      {
        question: 'When am I charged for the booking?',
        answer: 'You pay the full amount (service price plus the platform fee) when you book. The stylist is only paid after the service is marked completed.',
      },
      {
        question: 'Is there a platform fee?',
        answer: 'The price you see is the stylist\'s price. A small flat platform fee is added at checkout and shown before you pay. Stylists keep the full price of their service.',
      },
      {
        question: 'How do refunds work?',
        answer: 'Eligible refunds are started automatically. Banks usually take 5-10 working days to show the money in your account. If something is wrong with a service, contact our support team.',
      },
    ],
  },
  {
    id: 'stylists',
    title: 'For Stylists',
    faqs: [
      {
        question: 'How do I become a stylist on Hairlium Glam?',
        answer: 'Sign up as a stylist, complete your profile with your business details, photos, opening hours and services with prices. Our team then reviews and approves your profile before it appears in search.',
      },
      {
        question: 'What are the requirements to join?',
        answer: 'Stylists should have training or experience in hairstyling and a portfolio of their work. Our team reviews every profile before approval.',
      },
      {
        question: 'How much does it cost to use Hairlium Glam?',
        answer: 'Creating a profile is free. Customers pay a small flat platform fee on top of your price, so you keep the full price of each service.',
      },
      {
        question: 'How do I get paid?',
        answer: 'Once a booking is marked completed, the earnings are added to your balance. Add your bank account in Earnings and request a withdrawal. Our team pays it out and marks it as paid.',
      },
    ],
  },
  {
    id: 'safety',
    title: 'Safety & Trust',
    faqs: [
      {
        question: 'How are stylists verified?',
        answer: 'Every stylist is reviewed and approved by our team before appearing on Hairlium Glam. Approved stylists are the only ones customers can find and book.',
      },
      {
        question: 'Is my personal information safe?',
        answer: 'Yes. Card details are entered on Paystack\'s secure checkout and are never stored on our servers.',
      },
      {
        question: 'What if I have a bad experience?',
        answer: 'Contact our support team through the Contact page and include your booking details. We will look into it and help resolve it.',
      },
      {
        question: 'Are the reviews authentic?',
        answer: 'Yes. Only customers who have a completed booking can leave a review, and each booking can be reviewed once.',
      },
    ],
  },
  {
    id: 'services',
    title: 'Services',
    faqs: [
      {
        question: 'Do stylists offer home services?',
        answer: 'Many stylists offer home services where they come to your location. Look for the "Home Service" badge on profiles. Home services may have additional fees for travel time and expenses.',
      },
      {
        question: 'What services are available?',
        answer: 'We cover all hair services including braids, cornrows, twists, locs, wigs, hair coloring, relaxing, natural hair styling, treatments, haircuts for all hair types, hair extensions, bridal styling, and more.',
      },
      {
        question: 'Can I request a custom service?',
        answer: 'Yes, you can message a stylist directly through their profile to discuss custom requests. Many stylists offer consultations to help determine the best service for your needs.',
      },
      {
        question: 'How do I know if a stylist is right for me?',
        answer: 'Review their portfolio, read client reviews, check their specializations, and consider their experience level. Many stylists offer free phone consultations - don\'t hesitate to reach out before booking.',
      },
    ],
  },
]

export default function FAQPage() {
  const [search, setSearch] = useState('')
  const [expandedFAQ, setExpandedFAQ] = useState(null)
  const [activeCategory, setActiveCategory] = useState('booking')

  const filteredFAQs = faqCategories.find(c => c.id === activeCategory)?.faqs.filter(faq =>
    faq.question.toLowerCase().includes(search.toLowerCase()) ||
    faq.answer.toLowerCase().includes(search.toLowerCase())
  ) || []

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
              Frequently Asked Questions
            </h1>
            <p className="text-lg text-neutral-400 mb-8">
              Find answers to common questions about using Hairlium Glam.
            </p>

            {/* Search */}
            <div className="relative max-w-md mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
              <input
                type="text"
                placeholder="Search for answers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-12 w-full"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* FAQ Content */}
      <section className="section">
        <div className="container-custom">
          <div className="grid lg:grid-cols-4 gap-8">
            {/* Categories Sidebar */}
            <div className="lg:col-span-1">
              <nav className="sticky top-24 space-y-1">
                {faqCategories.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => {
                      setActiveCategory(category.id)
                      setExpandedFAQ(null)
                    }}
                    className={`w-full text-left px-4 py-3 rounded-xl transition-colors ${
                      activeCategory === category.id
                        ? 'bg-burgundy-900/20 text-burgundy-400 font-medium'
                        : 'text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    {category.title}
                  </button>
                ))}
              </nav>
            </div>

            {/* FAQ List */}
            <div className="lg:col-span-3">
              <motion.div
                key={activeCategory}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <h2 className="text-2xl font-display font-semibold text-white mb-6">
                  {faqCategories.find(c => c.id === activeCategory)?.title}
                </h2>

                {filteredFAQs.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-neutral-400">
                      No FAQs found for your search.
                    </p>
                  </div>
                ) : (
                  filteredFAQs.map((faq, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-neutral-800 rounded-xl overflow-hidden"
                    >
                      <button
                        onClick={() => setExpandedFAQ(expandedFAQ === index ? null : index)}
                        className="w-full text-left px-6 py-4 flex items-start justify-between gap-4"
                      >
                        <span className="font-medium text-white">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-neutral-400 flex-shrink-0 transition-transform ${
                            expandedFAQ === index ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      <AnimatePresence>
                        {expandedFAQ === index && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <div className="px-6 pb-4 text-neutral-400">
                              {faq.answer}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Still Need Help? */}
      <section className="section-alt">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-2xl mx-auto text-center"
          >
            <MessageCircle className="w-12 h-12 text-gold-400 mx-auto mb-4" />
            <h2 className="text-2xl font-display font-bold text-white mb-4">
              Still Have Questions?
            </h2>
            <p className="text-neutral-400 mb-6">
              Our support team is here to help. Reach out and we'll get back to you within 24 hours.
            </p>
            <Link to="/contact" className="btn-primary btn-lg">
              Contact Support
            </Link>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

