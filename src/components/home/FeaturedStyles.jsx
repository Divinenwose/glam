import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { StyleCard } from '../ui/StyleCard'
import { Stagger, StaggerItem } from '../motion'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { fetchHairstyles, groupByCategory } from '../../lib/hairstyles'

/** Takes styles from each category in turn (featured first within a category) so no one category dominates. */
function mixCategories(styles, limit) {
  const lists = groupByCategory(styles).map((g) => [...g.styles.filter((s) => s.is_featured), ...g.styles.filter((s) => !s.is_featured)])
  const out = []
  for (let i = 0; out.length < limit && lists.some((l) => i < l.length); i += 1) {
    for (const l of lists) if (i < l.length && out.length < limit) out.push(l[i])
  }
  return out
}

/** Home page: styles with photos, mixed across categories. Hidden until the catalogue has any. */
export default function FeaturedStyles({ SectionHeading }) {
  const { data } = useLiveQuery(fetchHairstyles, [], { initial: [] })
  const featured = mixCategories(data || [], 12)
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
