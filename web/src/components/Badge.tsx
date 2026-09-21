import { ReactNode } from 'react'

type Color = 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray'

interface BadgeProps { children: ReactNode; color?: Color; className?: string }

// Figma: badge "sắp tới" nền vàng #FEF3C7 chữ #B45309; badge "gấp" nền đỏ #FFDAD6 chữ #BA1A1A.
const colorStyles: Record<Color, string> = {
  blue:   'bg-primary-light text-primary',
  green:  'bg-success-light text-success',
  yellow: 'bg-secondary-light text-secondary',
  red:    'bg-danger-light text-danger',
  purple: 'bg-tint-purple text-purple-700',
  gray:   'bg-warm-50 text-ink-soft',
}

export function Badge({ children, color = 'blue', className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${colorStyles[color]} ${className}`}>
      {children}
    </span>
  )
}
