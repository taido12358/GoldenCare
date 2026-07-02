import { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  padding?: 'none' | 'sm' | 'md' | 'lg'
  variant?: 'white' | 'glass'
  hoverLift?: boolean
}

const paddings = { none: '', sm: 'p-3', md: 'p-5', lg: 'p-7' }

export function Card({ children, padding = 'md', variant = 'white', hoverLift = false, className = '', ...props }: CardProps) {
  const cardClass = variant === 'glass' ? 'glass-card' : 'bg-surface shadow-card border border-border/70'
  const hoverClass = hoverLift ? 'hover-lift' : ''
  return (
    <div
      className={`rounded-4xl ${cardClass} ${hoverClass} ${paddings[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
