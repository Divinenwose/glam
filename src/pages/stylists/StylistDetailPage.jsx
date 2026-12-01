import { useState } from 'react'
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'
import { motion } from 'framer-motion'
import {
  MapPin, Star, Clock, Award, Home, Store,
  Heart, MessageSquare, Calendar, Share2, Check,
  ChevronLeft, ChevronRight, Users
} from 'lucide-react'
import { Button, Card, Badge, ReviewCard, EmptyState, LoadingSpinner } from '../../components/ui'
import { useLiveQuery, unwrap } from '../../hooks/useLiveQuery'
import { useFavorites } from '../../hooks/useFavorites'
import { supabase } from '../../lib/supabase'
import { mapStylist } from '../../lib/stylists'
import { formatCurrency } from '../../utils/helpers'
import { useAuth } from '../../context/AuthContext'

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const initialsOf = (name = '') => name.split(' ').filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2) || '✦'

export default function StylistDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, role } = useAuth()
  const { isFavorite, toggle } = useFavorites()
  const [activeTab, setActiveTab] = useState('services')
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [messaging, setMessaging] = useState(false)

  // Live: the stylist, their services and reviews update without a refresh
  const { data, loading, error } = useLiveQuery(
    async () => {
      const [row, services, reviews] = await Promise.all([
        supabase.from('public_stylists').select('*').eq('id', id).maybeSingle().then(unwrap),
        supabase.from('services').select('*').eq('stylist_id', id).eq('is_active', true).order('price').then(unwrap),
        supabase.from('public_reviews').select('*').eq('stylist_id', id).order('created_at', { ascending: false }).then(unwrap),
      ])
      if (!row) return { missing: true }
      return { stylist: { ...mapStylist(row), certifications: row.certifications || [] }, services: services || [], reviews: reviews || [] }
    },
    [id],
    { realtime: ['stylists', 'services', 'reviews'] },
  )

  if (loading && !data) {
    return <div className="min-h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>
  }
  if (error || !data || data.missing) {
    return (
      <div className="container-custom py-16">
        <EmptyState
          icon={Users}
          title={error ? "We couldn't load this stylist" : 'Stylist not found'}
          description="This profile may have been removed or is not available right now."
          action={<Link to="/stylists"><Button>Browse stylists</Button></Link>}
        />
      </div>
    )
  }

  const { stylist, services, reviews } = data
  const gallery = stylist.portfolio_images
  const isOwnProfile = user && user.id === stylist.user_id
  const canBook = !isOwnProfile && services.length > 0

  const handleBookNow = (serviceId) => {
    navigate(`/stylists/${id}/book${serviceId ? `?service=${serviceId}` : ''}`)
  }

  const handleContact = async () => {
    if (!user) { navigate('/login', { state: { from: location } }); return }
    setMessaging(true)
    const { data: convo, error: err } = await supabase.rpc('start_conversation', { p_other: stylist.user_id })
    setMessaging(false)
    if (err) { toast.error(err.message || 'Could not open the chat.'); return }
    navigate(`/messages?c=${convo}`)
  }

  const handleShare = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: stylist.name, url })
      else { await navigator.clipboard.writeText(url); toast.success('Link copied') }
    } catch { /* cancelled */ }
  }

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % gallery.length)
  }

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + gallery.length) % gallery.length)
  }

  return (
    <div className="bg-neutral-950 pb-12">
      {/* Header */}
      <div className="bg-neutral-900 border-b border-neutral-800">
        <div className="container-custom p-6">
          <Link to="/stylists" className="flex items-center gap-1 text-gold-400 hover:text-gold-300 hover:underline">
            <ChevronLeft className="w-4 h-4" />
            Back to stylists
          </Link>
        </div>
      </div>

      <div className="container-custom mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Left - Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card className="overflow-hidden">
                <div className="flex flex-col lg:flex-row">
                  {/* Image Slider */}
                  <div className="w-full lg:w-1/3 relative">
                    <div className="h-72 sm:aspect-square overflow-hidden">
                      {gallery[currentImageIndex] || stylist.image ? (
                        <img
                          src={gallery[currentImageIndex] || stylist.image}
                          alt={stylist.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-burgundy-800 via-burgundy-900 to-[#1B1016]">
                          <span className="font-display text-6xl text-gold-300/80">{initialsOf(stylist.name)}</span>
                        </div>
                      )}
                    </div>
                    {gallery.length > 1 && (
                      <>
                        <button
                          onClick={prevImage}
                          className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-neutral-900/90 rounded-full shadow"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={nextImage}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-neutral-900/90 rounded-full shadow"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                          {gallery.map((_, i) => (
                            <div
                              key={i}
                              className={`w-2 h-2 rounded-full ${i === currentImageIndex ? 'bg-neutral-900' : 'bg-neutral-900/50'}`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Info */}
                  <div className="w-full lg:w-2/3 p-4 sm:p-9">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h1 className="text-xl sm:text-2xl lg:text-3xl font-display font-bold text-white">
                            {stylist.name}
                          </h1>
                          {stylist.is_verified && (
                            <Badge variant="success" className="gap-1">
                              <Check className="w-3 h-3" />
                              Verified
                            </Badge>
                          )}
                        </div>
                        <p className="text-neutral-400">
                          {stylist.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-gold-500">
                        <Star className="w-5 h-5 fill-gold-500" />
                        <span className="text-lg font-semibold">{stylist.review_count > 0 ? stylist.rating.toFixed(1) : 'New'}</span>
                        {stylist.review_count > 0 && <span className="text-sm text-neutral-400">({stylist.review_count})</span>}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4 text-neutral-400 mb-4">
                      {stylist.city && (
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          {stylist.city}
                        </div>
                      )}
                      {stylist.experience_years > 0 && (
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {stylist.experience_years}+ years
                        </div>
                      )}
                      {stylist.certifications.length > 0 && (
                        <div className="flex items-center gap-1">
                          <Award className="w-4 h-4" />
                          {stylist.certifications.length} {stylist.certifications.length === 1 ? 'certification' : 'certifications'}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 mb-6">
                      {stylist.specializations.slice(0, 4).map((spec) => (
                        <Badge key={spec} variant="primary">{spec}</Badge>
                      ))}
                      {stylist.specializations.length > 4 && (
                        <Badge variant="secondary">+{stylist.specializations.length - 4}</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {stylist.offers_home_service && (
                        <Badge variant="primary" className="gap-1">
                          <Home className="w-3 h-3" />
                          Home Service
                        </Badge>
                      )}
                      {stylist.offers_salon_service && (
                        <Badge variant="secondary" className="gap-1">
                          <Store className="w-3 h-3" />
                          Salon Visit
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>

            {/* Tabs */}
            <div className="border-b border-neutral-700">
              <div className="flex gap-6 overflow-x-auto whitespace-nowrap scrollbar-hide">
                {['services', 'portfolio', 'reviews', 'about'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`pb-4 px-2 shrink-0 capitalize font-medium transition-colors ${activeTab === tab
                      ? 'text-gold-400 border-b-2 border-gold-500/50'
                      : 'text-neutral-400 hover:text-white'
                      }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {activeTab === 'services' && (
                <div className="space-y-4">
                  {services.length === 0 && (
                    <EmptyState icon={Clock} title="No services listed yet" description="This stylist hasn't added their services. Check back soon." />
                  )}
                  {services.map((service) => (
                    <Card key={service.id} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-white">{service.name}</h3>
                          {service.description && (
                            <p className="text-sm text-neutral-400 mt-1">{service.description}</p>
                          )}
                          <div className="flex items-center gap-4 mt-2 text-sm text-neutral-400">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {service.duration_minutes} min
                            </span>
                            {service.service_type === 'home' && (
                              <span className="flex items-center gap-1">
                                <Home className="w-4 h-4" />
                                Home
                              </span>
                            )}
                            {service.service_type === 'salon' && (
                              <span className="flex items-center gap-1">
                                <Store className="w-4 h-4" />
                                Salon
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="sm:text-right">
                          <p className="text-xl font-bold text-gold-400">{formatCurrency(service.price)}</p>
                          {!isOwnProfile && (
                            <Button
                              size="sm"
                              onClick={() => handleBookNow(service.id)}
                              className="mt-2 w-full sm:w-auto"
                            >
                              Book
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {activeTab === 'portfolio' && (
                gallery.length === 0 ? (
                  <EmptyState icon={Star} title="No photos yet" description="This stylist hasn't uploaded their portfolio." />
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    {gallery.map((img, index) => (
                      <div key={index} className="aspect-square rounded-xl overflow-hidden">
                        <img src={img} alt="" loading="lazy" className="w-full h-full object-cover hover:scale-105 transition-transform" />
                      </div>
                    ))}
                  </div>
                )
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-4">
                  {reviews.length === 0 && (
                    <EmptyState icon={Star} title="No reviews yet" description="Reviews appear here after customers complete a booking." />
                  )}
                  {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}
                </div>
              )}

              {activeTab === 'about' && (
                <Card className="p-6">
                  <h3 className="font-semibold text-white mb-4">About</h3>
                  <p className="text-neutral-400 mb-6">{stylist.bio || 'This stylist has not written a bio yet.'}</p>

                  {stylist.certifications.length > 0 && (
                    <>
                      <h4 className="font-medium text-white mb-3">Certifications</h4>
                      <div className="flex flex-wrap gap-2 mb-6">
                        {stylist.certifications.map((cert) => (
                          <Badge key={cert} variant="secondary">{cert}</Badge>
                        ))}
                      </div>
                    </>
                  )}

                  {(stylist.location_address || stylist.city) && (
                    <>
                      <h4 className="font-medium text-white mb-3">Location</h4>
                      <p className="text-neutral-400 flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        {[stylist.location_address, stylist.city].filter(Boolean).join(', ')}
                      </p>
                    </>
                  )}
                </Card>
              )}
            </motion.div>
          </div>

          {/* Right - Sidebar */}
          <div className="lg:col-span-1">
            <div className="space-y-4 lg:sticky lg:top-24">
              {/* Booking Card */}
              <Card className="p-6">
                {stylist.starting_price != null && (
                  <div className="mb-4">
                    <span className="text-sm text-neutral-400">Starting at</span>
                    <p className="text-3xl font-bold text-white">
                      {formatCurrency(stylist.starting_price)}
                    </p>
                  </div>
                )}

                {isOwnProfile ? (
                  <p className="text-sm text-neutral-400 mb-2">This is how customers see your profile.</p>
                ) : (
                  <div className="space-y-3 mb-6">
                    <Button onClick={() => handleBookNow()} disabled={!canBook} className="w-full">
                      <Calendar className="w-4 h-4 mr-2" />
                      {canBook ? 'Book Now' : 'No services yet'}
                    </Button>
                    <Button variant="outline" onClick={handleContact} loading={messaging} className="w-full">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Message
                    </Button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {role !== 'stylist' && role !== 'admin' && !isOwnProfile ? (
                    <Button variant="ghost" size="icon" className="flex-1" aria-label="Save to favourites" onClick={() => toggle(stylist.id)}>
                      <Heart className={`w-4 h-4 ${isFavorite(stylist.id) ? 'fill-pink-400 text-pink-400' : ''}`} />
                    </Button>
                  ) : <span />}
                  <Button variant="ghost" size="icon" className="flex-1" aria-label="Share" onClick={handleShare}>
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
              </Card>

              {/* Working Hours */}
              <Card className="p-6">
                <h3 className="font-semibold text-white mb-4">Working Hours</h3>
                <div className="space-y-3 text-sm">
                  {DAYS.map((day) => {
                    const hours = stylist.working_hours?.[day]
                    return (
                      <div key={day} className="flex items-center justify-between">
                        <span className="capitalize text-neutral-400">{day}</span>
                        <span className="text-white">
                          {hours?.start && hours?.end ? `${hours.start} - ${hours.end}` : 'Closed'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

