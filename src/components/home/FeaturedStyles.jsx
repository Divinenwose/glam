import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { StyleCard } from '../ui/StyleCard'
import { Stagger, StaggerItem } from '../motion'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { fetchHairstyles } from '../../lib/hairstyles'

/** Home page: styles with photos, featured ones first. Hidden until the catalogue has any. */
export default function FeaturedStyles({ SectionHeading }) {
  const { data } = useLiveQuery(fetchHairstyles, [], { initial: [] })
  const all = data || []
  const featured = [...all.filter((s) => s.is_featured), ...all.filter((s) => !s.is_featured)].slice(0, 12)
  if (featured.length === 0) return null

  return (
    <section className="section-alt">
      <div className="container-custom">
        <SectionHeading
          eyebrow="Find your look"
          title="Browse by Style"
          subtitle="Pick a style and see the stylists who offer it."
        />
        <Stagger className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" gap={0.06}>
          {featured.map((style) => (
            <StaggerItem key={style.id} y={30}>
              <StyleCard style={style} />
            </StaggerItem>
          ))}
        </Stagger>
        <div className="text-center mt-10">
          <Link to="/styles" className="btn-outline btn-lg inline-flex items-center gap-2">
            See all styles
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
