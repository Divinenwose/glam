import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

/** Favourite stylists of the signed-in customer. Visitors are sent to /login when they try to save one. */
export function useFavorites() {
  const { user, role } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [ids, setIds] = useState(() => new Set())

  useEffect(() => {
    if (!user) { setIds(new Set()); return }
    let cancelled = false
    supabase.from('favorites').select('stylist_id').eq('customer_id', user.id).then(({ data }) => {
      if (!cancelled) setIds(new Set((data || []).map((r) => r.stylist_id)))
    })
    return () => { cancelled = true }
  }, [user?.id])

  const toggle = useCallback(async (stylistId) => {
    if (!user) {
      navigate('/login', { state: { from: location } })
      return
    }
    if (role !== 'customer') { toast.error('Only customers can save favourites.'); return }
    const has = ids.has(stylistId)
    setIds((prev) => { const next = new Set(prev); has ? next.delete(stylistId) : next.add(stylistId); return next })
    const { error } = has
      ? await supabase.from('favorites').delete().eq('customer_id', user.id).eq('stylist_id', stylistId)
      : await supabase.from('favorites').insert({ customer_id: user.id, stylist_id: stylistId })
    if (error) {
      setIds((prev) => { const next = new Set(prev); has ? next.add(stylistId) : next.delete(stylistId); return next })
      toast.error('Could not update your favourites.')
    } else {
      toast.success(has ? 'Removed from favourites' : 'Saved to favourites')
    }
  }, [user, role, ids, navigate, location])

  return { isFavorite: (id) => ids.has(id), toggle }
}
