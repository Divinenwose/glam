import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Search, Scissors } from 'lucide-react'
import { StyleCard } from '../components/ui/StyleCard'
import { EmptyState, LoadingSpinner } from '../components/ui'
import { useLiveQuery } from '../hooks/useLiveQuery'
import { fetchHairstyles, groupByCategory } from '../lib/hairstyles'
import { SERVICE_CATEGORIES } from '../constants'

export default function StylesPage() {
  const { data, loading } = useLiveQuery(fetchHairstyles, [], { initial: [] })
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const all = data || []

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = all.filter((s) => (category === 'all' || s.category === category) && (!q || s.name.toLowerCase().includes(q)))
    return groupByCategory(list)
  }, [all, category, query])

  const present = new Set(all.map((s) => s.category))

  return (
    <div className="min-h-screen pb-16">
      <section className="container-custom pt-12 pb-8 text-center">
        <span className="eyebrow">Style catalogue</span>
        <h1 className="text-4xl md:text-5xl font-display font-semibold text-white mt-3 mb-4">
          Trending Hairstyles in <span className="text-gradient">Lagos</span>
        </h1>
        <p className="text-neutral-300 max-w-2xl mx-auto">
          Browse the styles people are booking, then find a stylist who does it near you.
        </p>
      </section>

      <div className="container-custom">
        <div className="flex flex-col gap-4 mb-8">
          <div className="relative max-w-md mx-auto w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
            <input
              type="search"
              placeholder="Search a style, e.g. knotless"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input input-burgundy pl-10 w-full"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 justify-start md:justify-center scrollbar-hide">
            {[{ id: 'all', name: 'All styles' }, ...SERVICE_CATEGORIES.filter((c) => present.has(c.id))].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`shrink-0 px-4 py-2 rounded-full text-sm border transition-colors ${
                  category === c.id
                    ? 'bg-gradient-to-r from-gold-400 to-gold-500 text-[#2A1D05] border-transparent font-semibold'
                    : 'border-gold-500/25 text-neutral-300 hover:border-gold-400/60'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {loading && all.length === 0 ? (
          <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
        ) : groups.length === 0 ? (
          <EmptyState
            icon={Scissors}
            title={all.length === 0 ? 'Styles are coming soon' : 'No styles match that search'}
            description={all.length === 0 ? 'Our style catalogue is being prepared. Check back shortly.' : 'Try a different word or pick another category.'}
          />
        ) : (
          <div className="space-y-12">
            {groups.map((g) => (
              <motion.section key={g.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}>
                <h2 className="text-2xl font-display font-semibold text-white mb-5">{g.name}</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {g.styles.map((s) => <StyleCard key={s.id} style={s} showCategory={false} />)}
                </div>
              </motion.section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
