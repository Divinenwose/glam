import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, Trash2, Plus, Upload, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, Button, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { uploadPhoto } from '../../../lib/storage'
import { useAuth } from '../../../context/AuthContext'
import { useMyStylist, PageLoading, NoStylistProfile } from './stylistShared'

const MAX_PHOTOS = 24

export default function StylistPortfolioPage() {
  const { user } = useAuth()
  const { stylist, loading, refetch } = useMyStylist()
  const [uploading, setUploading] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [lightbox, setLightbox] = useState(null)
  const inputRef = useRef(null)

  if (loading) return <PageLoading />
  if (!stylist) return <NoStylistProfile />

  const images = stylist.portfolio_images || []

  const saveImages = async (next) => {
    const { error } = await supabase.from('stylists').update({ portfolio_images: next }).eq('id', stylist.id)
    if (error) throw error
    refetch()
  }

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return
    const room = MAX_PHOTOS - images.length
    if (room <= 0) { toast.error(`You can have up to ${MAX_PHOTOS} photos.`); return }
    const batch = files.slice(0, room)
    if (files.length > room) toast(`Only the first ${room} photo${room === 1 ? '' : 's'} will be added.`, { icon: 'ℹ️' })

    setUploading(batch.length)
    const urls = []
    for (const file of batch) {
      try {
        urls.push(await uploadPhoto('portfolio', user.id, file))
      } catch (err) {
        toast.error(`${file.name}: ${err.message}`)
      } finally {
        setUploading((n) => n - 1)
      }
    }
    if (urls.length) {
      try {
        await saveImages([...images, ...urls])
        toast.success(`${urls.length} photo${urls.length === 1 ? '' : 's'} added`)
      } catch (err) {
        toast.error(err.message || 'Could not save your photos')
      }
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleDelete = async (url) => {
    try {
      await saveImages(images.filter((u) => u !== url))
      toast.success('Photo removed')
      // best effort: also delete the stored file
      const marker = '/storage/v1/object/public/portfolio/'
      const idx = url.indexOf(marker)
      if (idx !== -1) supabase.storage.from('portfolio').remove([decodeURIComponent(url.slice(idx + marker.length))])
    } catch (err) {
      toast.error(err.message || 'Could not remove the photo')
    }
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white mb-2">Portfolio</h1>
          <p className="text-neutral-400">Showcase your best work to attract new clients.</p>
        </div>
        <Button onClick={() => inputRef.current?.click()} disabled={uploading > 0}>
          <Plus className="w-4 h-4 mr-2" />Add photos
        </Button>
      </motion.div>

      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />

      <Card
        className={`p-8 border-2 border-dashed text-center transition-colors cursor-pointer ${dragging ? 'border-gold-500 bg-burgundy-900/20' : 'border-neutral-700'}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
      >
        <Upload className="w-12 h-12 text-neutral-400 mx-auto mb-4" />
        {uploading > 0 ? (
          <p className="text-gold-400">Uploading… {uploading} left</p>
        ) : (
          <>
            <p className="text-neutral-300 mb-2">Drag and drop photos here, or click to browse</p>
            <p className="text-sm text-neutral-400">JPG, PNG or WebP, up to 8MB each • {images.length}/{MAX_PHOTOS} used</p>
          </>
        )}
      </Card>

      {images.length === 0 ? (
        <Card>
          <EmptyState icon={Camera} title="No portfolio photos yet" description="Upload your best work. Profiles with photos get far more bookings." />
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {images.map((url, index) => (
            <motion.div
              key={url}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: Math.min(index, 8) * 0.04 }}
              className="relative aspect-square rounded-xl overflow-hidden group"
            >
              <button type="button" className="w-full h-full" onClick={() => setLightbox(url)} aria-label={`Open photo ${index + 1}`}>
                <img src={url} alt={`Portfolio ${index + 1}`} loading="lazy" className="w-full h-full object-cover" />
              </button>
              <div className="absolute top-2 right-2 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="ghost" size="icon" className="bg-neutral-900/90 text-red-500" onClick={() => handleDelete(url)} aria-label="Remove photo">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
            onClick={() => setLightbox(null)}
          >
            <button className="absolute top-4 right-4 p-2 rounded-full bg-neutral-800 text-white" aria-label="Close"><X className="w-5 h-5" /></button>
            <img src={lightbox} alt="Portfolio" className="max-h-[90vh] max-w-full rounded-xl object-contain" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
