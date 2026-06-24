import { ReactNode } from 'react'

type Color = 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray'

interface BadgeProps { children: ReactNode; color?: Color; className?: string }

const colorStyles: Record<Color, string> = {
  blue:   'bg-primary-light text-primary',
  green:  'bg-success-light text-success',
  yellow: 'bg-secondary-light text-secondary',
  red:    'bg-danger-light text-danger',
  purple: 'bg-tint-purple text-purple-700',
  gray:   'bg-bg text-ink-soft',
}

export function Badge({ children, color = 'blue', className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${colorStyles[color]} ${className}`}>
      {children}
    </span>
  )
}
