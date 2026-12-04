import { Link } from 'react-router-dom'
import { Scissors } from 'lucide-react'
import { categoryName } from '../../lib/hairstyles'

/** A hairstyle tile: the real photo if one has been uploaded, otherwise an elegant placeholder. */
export function StyleCard({ style, className = '', showCategory = true }) {
  return (
    <Link
      to={`/stylists?style=${encodeURIComponent(style.slug)}`}
      className={`group relative block overflow-hidden rounded-2xl aspect-[3/4] border border-gold-500/20 hover:border-gold-400/60 transition-colors duration-500 shadow-soft bg-gradient-to-br from-burgundy-800 via-burgundy-900 to-[#1B1016] ${className}`}
    >
      {style.image_url ? (
        <img
          src={style.image_url}
          alt={style.name}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <>
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-emerald-500/15 blur-2xl group-hover:bg-emerald-500/30 transition-colors duration-500" aria-hidden="true" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Scissors className="w-10 h-10 text-gold-300/60 group-hover:text-gold-300 group-hover:rotate-12 transition-all duration-500" />
          </div>
        </>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 pt-12">
        {showCategory && <p className="text-[11px] uppercase tracking-widest text-gold-300/90 text-center mb-1">{categoryName(style.category)}</p>}
        <h3 className="text-white font-display text-lg text-center leading-tight">{style.name}</h3>
        <div className="mx-auto mt-2 h-px w-6 bg-gold-400 group-hover:w-16 transition-all duration-500" />
      </div>
    </Link>
  )
}
