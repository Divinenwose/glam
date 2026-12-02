import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useSearchParams } from 'react-router-dom'
import { SlidersHorizontal, MapPin, Users } from 'lucide-react'
import { StylistHorizontalCard } from '../../components/ui/StylistCard'
import { Link } from 'react-router-dom'
import { Button, EmptyState } from '../../components/ui'
import { useLiveQuery, unwrap } from '../../hooks/useLiveQuery'
import { supabase } from '../../lib/supabase'
import { fetchStylists } from '../../lib/stylists'
import { fetchHairstyles, groupByCategory } from '../../lib/hairstyles'
import { SERVICE_CATEGORIES, RATING_OPTIONS, EXPERIENCE_LEVELS, PRICE_RANGES } from '../../constants'

const norm = (v) => String(v ?? '').trim().toLowerCase()

export default function StylistsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false)
  const [sort, setSort] = useState('recommended')

  const initialFilters = () => ({
    location: searchParams.get('location') || '',
    service: searchParams.get('service') || '',
    style: searchParams.get('style') || '',
    rating: searchParams.get('rating') || '',
    experience: searchParams.get('experience') || '',
    budget: searchParams.get('budget') || '',
    homeService: searchParams.get('homeService') === 'true',
    salonService: searchParams.get('salonService') === 'true',
  })
  const [filters, setFilters] = useState(initialFilters)

  // Live: refreshes when stylists, their services or ratings change
  const { data, loading, error } = useLiveQuery(
    async () => {
      const [stylists, services] = await Promise.all([
        fetchStylists(),
        supabase.from('services').select('stylist_id, category, name, style_id').eq('is_active', true).then(unwrap),
      ])
      const byStylist = {}
      const stylesBy = {}
      ;(services || []).forEach((sv) => {
        ;(byStylist[sv.stylist_id] ||= []).push(norm(sv.category), norm(sv.name))
        if (sv.style_id) (stylesBy[sv.stylist_id] ||= []).push(sv.style_id)
      })
      return stylists.map((st) => ({ ...st, _serviceTerms: byStylist[st.id] || [], _styleIds: stylesBy[st.id] || [] }))
    },
    [],
    { realtime: ['stylists', 'services'], initial: [] },
  )
  const all = data || []
  const { data: styleList } = useLiveQuery(fetchHairstyles, [], { initial: [] })
  const styleGroups = useMemo(() => groupByCategory(styleList || []), [styleList])

  const stylists = useMemo(() => {
    let list = [...all]
    if (filters.location) {
      const q = norm(filters.location)
      list = list.filter((st) => norm(st.name).includes(q) || norm(st.owner_name).includes(q) || norm(st.city).includes(q))
    }
    if (filters.service) {
      const cat = SERVICE_CATEGORIES.find((c) => norm(c.name) === norm(filters.service) || c.id === norm(filters.service))
      const terms = new Set([norm(filters.service), ...(cat ? [norm(cat.name), cat.id] : [])])
      list = list.filter((st) =>
        st._serviceTerms.some((t) => terms.has(t) || t.includes(norm(filters.service))) ||
        st.specializations.some((sp) => terms.has(norm(sp))))
    }
    if (filters.style) {
      const chosen = (styleList || []).find((x) => x.slug === filters.style)
      // while the catalogue is still loading, don't hide everyone
      if (chosen) list = list.filter((st) => st._styleIds.includes(chosen.id))
    }
    if (filters.rating) list = list.filter((st) => st.rating >= Number(filters.rating))
    if (filters.experience) list = list.filter((st) => st.experience_years >= Number(filters.experience))
    if (filters.homeService) list = list.filter((st) => st.offers_home_service)
    if (filters.salonService) list = list.filter((st) => st.offers_salon_service)
    if (filters.budget) {
      const range = PRICE_RANGES.find((r) => r.id === filters.budget)
      if (range) list = list.filter((st) => st.starting_price != null && st.starting_price >= range.min && (range.max == null || st.starting_price < range.max))
    }
    const price = (st) => (st.starting_price == null ? Infinity : st.starting_price)
    const sorters = {
      recommended: (a, b) => (b.rating * Math.log(2 + b.review_count)) - (a.rating * Math.log(2 + a.review_count)),
      rating: (a, b) => b.rating - a.rating || b.review_count - a.review_count,
      'price-low': (a, b) => price(a) - price(b),
      'price-high': (a, b) => (b.starting_price ?? -1) - (a.starting_price ?? -1),
      experience: (a, b) => b.experience_years - a.experience_years,
    }
    return list.sort(sorters[sort] || sorters.recommended)
  }, [all, filters, sort, styleList])

  const handleFilterChange = (key, value) => {
    setFilters({ ...filters, [key]: value })
  }

  const applyFilters = () => {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    setSearchParams(params);
    setShowFilters(false);
  };

  const clearFilters = () => {
    setFilters({
      location: '',
      service: '',
      style: '',
      rating: '',
      experience: '',
      budget: '',
      homeService: false,
      salonService: false,
    })
    setSearchParams({})
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length

  return (
    <div className="min-h-screen bg-neutral-950 pb-12">
      {/* Search Header */}
      <div className="bg-neutral-900 border-b border-neutral-800">
        <div className="container-custom py-6">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            {/* Search Input */}
            <div className="flex-1">
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search by location or stylist name..."
                  value={filters.location}
                  onChange={(e) => handleFilterChange('location', e.target.value)}
                  className="input pl-10 w-full"
                />
              </div>
            </div>

            {/* Service Filter */}
            <div className="w-full xl:w-48">
              <select
                value={filters.service}
                onChange={(e) => handleFilterChange('service', e.target.value)}
                className="input w-full"
              >
                <option value="">All Services</option>
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.name}>{cat.name}</option>
                ))}
              </select>
            </div>

            {/* Style Filter */}
            <div className="w-full xl:w-56">
              <select
                value={filters.style}
                onChange={(e) => handleFilterChange('style', e.target.value)}
                className="input w-full"
              >
                <option value="">Any hairstyle</option>
                {styleGroups.map((g) => (
                  <optgroup key={g.id} label={g.name}>
                    {g.styles.map((st) => <option key={st.id} value={st.slug}>{st.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Filter Button */}
            <Button
              variant="secondary"
              onClick={() => setShowFilters(!showFilters)}
              className="w-full sm:w-auto"
            >
              <SlidersHorizontal className="w-4 h-4 mr-2" />
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-burgundy-600 text-white text-xs rounded-full">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>

          {/* Expanded Filters */}
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-6 pt-6 border-t border-neutral-700"
            >
              <div className="grid gap-4 mb-6 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label className="label">Minimum Rating</label>
                  <select
                    value={filters.rating}
                    onChange={(e) => handleFilterChange('rating', e.target.value)}
                    className="input"
                  >
                    <option value="">Any Rating</option>
                    {RATING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Experience Level</label>
                  <select
                    value={filters.experience}
                    onChange={(e) => handleFilterChange('experience', e.target.value)}
                    className="input"
                  >
                    <option value="">Any Experience</option>
                    {EXPERIENCE_LEVELS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Starting Price</label>
                  <select
                    value={filters.budget}
                    onChange={(e) => handleFilterChange('budget', e.target.value)}
                    className="input"
                  >
                    <option value="">Any budget</option>
                    {PRICE_RANGES.map((r) => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Service Type</label>
                  <div className="space-y-2 pt-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={filters.homeService}
                        onChange={(e) => handleFilterChange('homeService', e.target.checked)}
                        className="w-4 h-4 text-gold-400 border-neutral-600 rounded"
                      />
                      <span className="text-neutral-300">Home Service</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={filters.salonService}
                        onChange={(e) => handleFilterChange('salonService', e.target.checked)}
                        className="w-4 h-4 text-gold-400 border-neutral-600 rounded"
                      />
                      <span className="text-neutral-300">Salon Visit</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <Button onClick={applyFilters}>Apply Filters</Button>
                <Button variant="ghost" onClick={clearFilters}>Clear All</Button>
                <Button variant="ghost" onClick={() => setShowFilters(false)}>Cancel</Button>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="container-custom mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-display font-bold text-white">
              Find Stylists
            </h1>
            <p className="text-neutral-400">
              {loading ? 'Searching...' : `${stylists.length} ${stylists.length === 1 ? 'stylist' : 'stylists'} found`}
            </p>
          </div>

          <select className="input w-full sm:w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recommended">Recommended</option>
            <option value="rating">Highest Rated</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="experience">Most Experienced</option>
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-gold-500/50 border-t-transparent rounded-full" />
          </div>
        ) : error ? (
          <EmptyState icon={Users} title="We couldn't load stylists" description="Please check your connection and refresh the page." />
        ) : all.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No stylists yet. Check back soon!"
            description="We're welcoming our first stylists. Are you one? Create your profile and start taking bookings."
            action={<Link to="/register"><Button>Join as a stylist</Button></Link>}
          />
        ) : stylists.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No stylists match your search"
            description="Try changing or clearing your filters."
            action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
          />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {stylists.map((stylist, index) => (
              <motion.div
                key={stylist.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <StylistHorizontalCard stylist={stylist} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

