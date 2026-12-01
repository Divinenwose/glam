import { motion } from 'framer-motion'
import { Tags } from 'lucide-react'
import { Card, Badge } from '../../../components/ui'
import { SERVICE_CATEGORIES } from '../../../constants'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { PageHeader, LoadingBlock, ErrorBlock, select } from './adminShared'

const load = () => select('services', 'id, stylist_id, category, is_active')
const norm = (v) => String(v || '').trim().toLowerCase()

export default function AdminCategoriesPage() {
  const { data, loading, error, refetch } = useLiveQuery(load, [], { realtime: ['services'] })

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  const active = data.filter((s) => s.is_active)
  const stats = SERVICE_CATEGORIES.map((c) => {
    const mine = active.filter((s) => [norm(c.id), norm(c.name)].includes(norm(s.category)))
    return { ...c, services: mine.length, stylists: new Set(mine.map((s) => s.stylist_id)).size }
  })
  const matched = stats.reduce((t, c) => t + c.services, 0)

  return (
    <div className="space-y-6">
      <PageHeader title="Service Categories" subtitle="How stylists' active services are spread across categories. The category list itself is managed in the app's code." />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
            <Card className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-white">{c.name}</h3>
                <Tags className="w-4 h-4 text-gold-400" />
              </div>
              <div className="flex gap-2">
                <Badge variant={c.services ? 'success' : 'default'}>{c.services} service{c.services === 1 ? '' : 's'}</Badge>
                <Badge variant="secondary">{c.stylists} stylist{c.stylists === 1 ? '' : 's'}</Badge>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {active.length > matched && (
        <p className="text-sm text-neutral-400">{active.length - matched} active service(s) use a category that is not in this list.</p>
      )}
    </div>
  )
}
