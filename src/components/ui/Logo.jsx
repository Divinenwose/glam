import { useId } from 'react'

const SIZES = {
  sm: { mark: 'h-8', name: 'text-[15px]', glam: 'text-[13px]', gap: 'gap-2.5' },
  md: { mark: 'h-11', name: 'text-xl', glam: 'text-base', gap: 'gap-3' },
  lg: { mark: 'h-14', name: 'text-3xl', glam: 'text-xl', gap: 'gap-4' },
}

/** The slim gold serif H. */
export function LogoMark({ className = 'h-10' }) {
  const id = useId()
  return (
    <svg viewBox="10 5 44 54" className={`${className} w-auto shrink-0`} role="img" aria-label="Hairlium Glam" fill={`url(#${id})`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F5DB83" />
          <stop offset="0.55" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#A8841F" />
        </linearGradient>
      </defs>
      <rect x="17" y="8" width="6" height="48" />
      <rect x="41" y="8" width="6" height="48" />
      <rect x="23" y="30" width="18" height="4" />
      <rect x="13" y="8" width="14" height="2.6" />
      <rect x="37" y="8" width="14" height="2.6" />
      <rect x="13" y="53.4" width="14" height="2.6" />
      <rect x="37" y="53.4" width="14" height="2.6" />
    </svg>
  )
}

/** Hairlium Glam logo: the H mark beside the spaced name with "glam" in italic underneath. */
export default function Logo({ size = 'md', className = '' }) {
  const s = SIZES[size] || SIZES.md
  return (
    <span className={`inline-flex items-center ${s.gap} ${className}`}>
      <LogoMark className={s.mark} />
      <span className="flex flex-col items-center leading-none">
        <span
          className={`${s.name} font-semibold tracking-[0.28em] -mr-[0.28em] text-gradient`}
          style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
        >
          HAIRLIUM
        </span>
        <span
          className={`${s.glam} italic font-medium text-gold-200 mt-0.5`}
          style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
        >
          glam
        </span>
      </span>
    </span>
  )
}
