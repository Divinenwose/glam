import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MapPin, Star, Clock, Heart, Check } from 'lucide-react'
import { Card, Badge, Button } from './Modal'
import { formatCurrency } from '../../utils/helpers'

const FALLBACK_BG = 'bg-gradient-to-br from-burgundy-800 via-burgundy-900 to-[#1B1016]'

function initials(name = '') {
  return name.split(' ').filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2) || '✦'
}

/** Profile photo, or a tasteful initials tile when the stylist has not uploaded one. */
function StylistPhoto({ stylist, className = '', imgClassName = 'w-full h-full object-cover' }) {
  return stylist.image ? (
    <img src={stylist.image} alt={stylist.name} className={imgClassName} loading="lazy" />
  ) : (
    <div className={`w-full h-full flex items-center justify-center ${FALLBACK_BG} ${className}`}>
      <span className="font-display text-4xl text-gold-300/80">{initials(stylist.name)}</span>
    </div>
  )
}

function Rating({ stylist }) {
  return (
    <div className="flex items-center gap-1 text-gold-500">
      <Star className="w-4 h-4 fill-gold-500" />
      <span className="text-sm font-medium">{stylist.review_count > 0 ? stylist.rating.toFixed(1) : 'New'}</span>
      {stylist.review_count > 0 && <span className="text-xs text-neutral-400">({stylist.review_count})</span>}
    </div>
  )
}

export function StylistCard({ stylist, index = 0, isFavorite = false, onToggleFavorite }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay: (index % 4) * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="h-full"
    >
      <Link to={`/stylists/${stylist.id}`} className="block h-full">
        <Card hover className="group h-full flex flex-col overflow-hidden border-gold-500/20">
          {/* Image */}
          <div className="relative h-56 overflow-hidden">
            <StylistPhoto stylist={stylist} imgClassName="w-full h-full object-cover group-hover:scale-110 transition-transform duration-[900ms] ease-out" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1B1016] via-[#1B1016]/20 to-transparent" />
            {onToggleFavorite && (
              <div className="absolute top-3 right-3">
                <button
                  aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
                  onClick={(e) => {
                    e.preventDefault()
                    onToggleFavorite(stylist.id)
                  }}
                  className={`p-2 rounded-full bg-black/40 backdrop-blur-md border border-white/10 hover:scale-110 transition-all ${isFavorite ? 'text-pink-400' : 'text-neutral-200 hover:text-pink-400'}`}
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-pink-400' : ''}`} />
                </button>
              </div>
            )}
            {stylist.is_verified && (
              <div className="absolute top-3 left-3">
                <Badge variant="success" className="gap-1">
                  <Check className="w-3 h-3" />
                  Verified
                </Badge>
              </div>
            )}
          </div>

          {/* Content */}
          <div className="p-4 flex flex-col flex-1">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <h3 className="font-display text-lg font-semibold text-white group-hover:text-gold-300 transition-colors">
                  {stylist.name}
                </h3>
                <p className="text-sm text-neutral-400">
                  {stylist.title}
                </p>
              </div>
              <Rating stylist={stylist} />
            </div>

            {stylist.city && (
              <div className="flex items-center gap-1 text-sm text-neutral-400 mb-3">
                <MapPin className="w-4 h-4" />
                {stylist.city}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 mb-4">
              {stylist.specializations?.slice(0, 3).map((spec) => (
                <Badge key={spec} variant="primary">
                  {spec}
                </Badge>
              ))}
              {stylist.specializations?.length > 3 && (
                <Badge variant="secondary">
                  +{stylist.specializations.length - 3} more
                </Badge>
              )}
            </div>

            <div className="mt-auto flex items-center justify-between">
              <div>
                {stylist.starting_price != null ? (
                  <>
                    <span className="text-sm text-neutral-400">From</span>
                    <p className="text-xl font-display font-semibold text-gold-300">
                      {formatCurrency(stylist.starting_price)}
                    </p>
                  </>
                ) : (
                  <span className="text-sm text-neutral-400">Prices coming soon</span>
                )}
              </div>
              <Button variant="primary" size="sm">
                Book Now
              </Button>
            </div>
          </div>
        </Card>
      </Link>
    </motion.div>
  )
}

export function StylistHorizontalCard({ stylist }) {
  return (
    <Link to={`/stylists/${stylist.id}`}>
      <Card hover className="flex flex-col gap-4 p-4 border-gold-500/20 sm:flex-row">
        {/* Image */}
        <div className="w-full h-48 sm:w-28 sm:h-28 lg:w-32 lg:h-32 rounded-xl overflow-hidden flex-shrink-0">
          <StylistPhoto stylist={stylist} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-white break-words">
                  {stylist.name}
                </h3>
                {stylist.is_verified && (
                  <Badge variant="success" className="gap-1">
                    <Check className="w-3 h-3" />
                    Verified
                  </Badge>
                )}
              </div>
              <p className="text-sm text-neutral-400">
                {stylist.title}
              </p>
            </div>
            <div className="mt-1 sm:mt-0">
              <Rating stylist={stylist} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-neutral-400">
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
          </div>

          <div className="flex flex-wrap gap-1.5 mt-2">
            {stylist.specializations?.slice(0, 4).map((spec) => (
              <Badge key={spec} variant="secondary">
                {spec}
              </Badge>
            ))}
          </div>

          <div className="flex flex-col gap-2 mt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-lg font-semibold text-gold-400">
              {stylist.starting_price != null ? `From ${formatCurrency(stylist.starting_price)}` : 'Prices coming soon'}
            </p>
          </div>
        </div>
      </Card>
    </Link>
  )
}

