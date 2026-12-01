import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Heart, MapPin, Star, Search, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, Avatar, EmptyState, LoadingSpinner, Badge } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { formatCurrency } from '../../utils/helpers'

async function loadFavorites(userId) {
  const { data: favs, error } = await supabase.from('favorites').select('id, stylist_id, created_at').eq('customer_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  if (!favs?.length) return []
  const { data: stylists, error: e2 } = await supabase.from('public_stylists').select('*').in('id', favs.map((f) => f.stylist_id))
  if (e2) throw e2
  const byId = Object.fromEntries((stylists || []).map((s) => [s.id, s]))
  // Stylists who are no longer listed are hidden from the grid
  return favs.map((f) => ({ ...f, stylist: byId[f.stylist_id] })).filter((f) => f.stylist)
}

export default function FavoritesPage() {
  const { user } = useAuth()
  const { data, loading, error, refetch } = useLiveQuery(() => loadFavorites(user.id), [user?.id], {
    enabled: !!user?.id,
    realtime: [{ table: 'favorites', filter: `customer_id=eq.${user?.id}` }],
  })
  const favorites = data || []

  const remove = async (fav) => {
    const { error: err } = await supabase.from('favorites').delete().eq('id', fav.id)
    if (err) return toast.error('Could not remove this favorite. Please try again.')
    toast.success('Removed from favorites')
    refetch()
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-display font-bold text-white mb-2">Favorite Stylists</h1>
        <p className="text-neutral-400">Stylists you've saved for easy access.</p>
      </motion.div>

      {error ? (
        <Card className="p-6 text-center text-red-300">We couldn't load your favorites. Please refresh the page.</Card>
      ) : loading ? (
        <div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div>
      ) : favorites.length === 0 ? (
        <Card>
          <EmptyState
            icon={Heart}
            title="No favorites yet"
            description="Tap the heart on a stylist to save them here."
            action={<Link to="/stylists"><Button><Search className="w-4 h-4 mr-2" />Find a stylist</Button></Link>}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {favorites.map(({ id, stylist: s }, index) => (
            <motion.div key={id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.06 }}>
              <Card className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <Avatar src={s.avatar_url} alt={s.business_name} size="xl" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-white truncate">{s.business_name}</h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-400 mt-1">
                    {s.city && <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{s.city}</span>}
                    <span className="flex items-center gap-1 text-gold-400">
                      <Star className="w-4 h-4 fill-gold-400" />
                      {s.rating_count > 0 ? `${Number(s.rating_avg).toFixed(1)} (${s.rating_count})` : 'New'}
                    </span>
                    {s.min_price != null && <span>From {formatCurrency(s.min_price)}</span>}
                  </div>
                  {s.specializations?.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {s.specializations.slice(0, 4).map((sp) => <Badge key={sp} variant="secondary">{sp}</Badge>)}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Link to={`/stylists/${s.id}`}><Button size="sm">View &amp; book</Button></Link>
                  <Button variant="outline" size="sm" onClick={() => remove({ id })} aria-label="Remove from favorites"><Trash2 className="w-4 h-4" /></Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
