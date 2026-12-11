import { supabase } from './supabase'

/** Shape a row from the `public_stylists` view the way the cards expect. */
export function mapStylist(row) {
  const n = Number(row.rating_count) || 0
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.business_name,
    title: row.full_name || '',
    owner_name: row.full_name || '',
    city: row.city || '',
    country: row.country || '',
    image: row.avatar_url || null,
    bio: row.bio || '',
    rating: n > 0 ? Number(row.rating_avg) || 0 : 0,
    review_count: n,
    experience_years: row.experience_years || 0,
    starting_price: row.min_price != null ? Number(row.min_price) : null,
    services_count: Number(row.services_count) || 0,
    specializations: row.specializations || [],
    offers_home_service: !!row.offers_home_service,
    offers_salon_service: !!row.offers_salon_service,
    working_hours: row.working_hours || {},
    portfolio_images: row.portfolio_images || [],
    location_address: row.location_address || '',
    is_verified: true, // the public view only contains approved stylists
  }
}

/** All approved stylists (visible to visitors too). */
export async function fetchStylists() {
  const { data, error } = await supabase.from('public_stylists').select('*')
  if (error) throw error
  return (data || []).map(mapStylist)
}

/** Platform fee in Naira, for DISPLAY only (the server recalculates the real amount). */
export async function fetchPlatformFee() {
  const { data } = await supabase.from('platform_settings').select('value').eq('key', 'platform_fee').maybeSingle()
  const n = Number(data?.value)
  return Number.isFinite(n) && n >= 0 ? n : 1500
}

/** Public contact details set by the admin. Empty ones are omitted. */
export async function fetchContactSettings() {
  const { data } = await supabase
    .from('platform_settings')
    .select('key, value')
    .in('key', ['contact_email', 'contact_phone', 'contact_address', 'contact_whatsapp'])
  const out = {}
  ;(data || []).forEach((r) => {
    if (typeof r.value === 'string' && r.value.trim()) out[r.key] = r.value.trim()
  })
  return out
}
