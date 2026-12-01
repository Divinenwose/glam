import { supabase } from './supabase'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Upload a photo to the 'avatars' or 'portfolio' bucket (stored under the user's own folder)
 * and return its public URL.
 */
export async function uploadPhoto(bucket, userId, file) {
  if (!TYPES.includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.')
  const max = bucket === 'avatars' ? 5 * 1024 * 1024 : 8 * 1024 * 1024
  if (file.size > max) throw new Error(`That image is too large (max ${max / 1024 / 1024}MB).`)
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(error.message || 'Upload failed')
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
