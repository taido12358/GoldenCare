import { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const paddings = { none: '', sm: 'p-3', md: 'p-4', lg: 'p-6' }

export function Card({ children, padding = 'md', className = '', ...props }: CardProps) {
  return (
    <div className={`bg-surface rounded-2xl shadow-card border border-border ${paddings[padding]} ${className}`} {...props}>
      {children}
    </div>
  )
}
