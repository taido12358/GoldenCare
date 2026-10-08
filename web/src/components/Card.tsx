import { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** 'glass' giữ lại để tương thích — trong thiết kế Figma mọi thẻ đều trắng đặc, không kính mờ. */
  variant?: 'white' | 'glass'
  hoverLift?: boolean
}

const paddings = { none: '', sm: 'p-4', md: 'p-5 md:p-6', lg: 'p-6 md:p-8' }

/** Thẻ trắng bo 23px, đổ bóng đúng thông số Figma (y12, blur 36.7, spread −18, đen 25%). */
export function Card({ children, padding = 'md', hoverLift = false, className = '', variant: _variant, ...props }: CardProps) {
  const hoverClass = hoverLift ? 'hover-lift' : ''
  return (
    <div
      className={`rounded-3xl bg-surface shadow-card ${hoverClass} ${paddings[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
