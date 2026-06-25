import { ReactNode } from 'react'

type Color = 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray'

interface BadgeProps { children: ReactNode; color?: Color; className?: string }

const colorStyles: Record<Color, string> = {
  blue:   'bg-primary-light text-primary ring-primary/15',
  green:  'bg-success-light text-success ring-success/15',
  yellow: 'bg-secondary-light text-secondary ring-secondary/20',
  red:    'bg-danger-light text-danger ring-danger/15',
  purple: 'bg-tint-purple text-purple-700 ring-purple-500/15',
  gray:   'bg-bg text-ink-soft ring-border',
}

export function Badge({ children, color = 'blue', className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${colorStyles[color]} ${className}`}>
      {children}
    </span>
  )
}
