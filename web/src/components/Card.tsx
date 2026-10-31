import { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** 'glass' giữ lại để tương thích — trong thiết kế Figma mọi thẻ đều trắng đặc, không kính mờ. */
  variant?: 'white' | 'glass'
  hoverLift?: boolean
}

const paddings = { none: '', sm: 'p-4', md: 'p-5 md:p-6', lg: 'p-6 md:p-8' }

/** Thẻ trắng bo 24px, viền 2px và đáy 4px kiểu khối (tham khảo Duolingo) thay cho bóng mờ. */
export function Card({ children, padding = 'md', hoverLift = false, className = '', variant: _variant, ...props }: CardProps) {
  const hoverClass = hoverLift ? 'hover-lift' : ''
  return (
    <div
      className={`rounded-3xl bg-surface border-2 border-b-4 border-border ${hoverClass} ${paddings[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
