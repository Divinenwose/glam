import { supabase } from './supabase'
import { SERVICE_CATEGORIES } from '../constants'

export const slugify = (v) =>
  String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export const categoryName = (id) => SERVICE_CATEGORIES.find((c) => c.id === id)?.name || id

/**
 * Active hairstyles that have a photo, in catalogue order. A style without a photo is not shown
 * to the public until one is added. Admins pass includeInactive to see every style.
 */
export async function fetchHairstyles({ includeInactive = false } = {}) {
  let q = supabase.from('hairstyles').select('*').order('sort_order', { ascending: true }).order('name')
  if (!includeInactive) q = q.eq('is_active', true).not('image_url', 'is', null)
  const { data, error } = await q
  if (error) throw error
  return data || []
}

/** Styles grouped by category, in the order of SERVICE_CATEGORIES. */
export function groupByCategory(styles) {
  const groups = SERVICE_CATEGORIES.map((c) => ({ ...c, styles: styles.filter((s) => s.category === c.id) }))
  const known = new Set(SERVICE_CATEGORIES.map((c) => c.id))
  const rest = styles.filter((s) => !known.has(s.category))
  if (rest.length) groups.push({ id: 'other', name: 'Other', styles: rest })
  return groups.filter((g) => g.styles.length > 0)
}
