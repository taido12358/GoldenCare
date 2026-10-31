import { ReactNode } from 'react'

type Color = 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray'

interface BadgeProps { children: ReactNode; color?: Color; className?: string }

// Thiết kế `01 · Components`: nhãn nền nhạt + chữ đậm cùng sắc; kiểu nhãn Duolingo — bo 8px, chữ hoa đậm giãn chữ. 'blue' (tên cũ) = nhãn cam thương hiệu.
const colorStyles: Record<Color, string> = {
  blue:   'bg-primary-light text-primary-dark',
  green:  'bg-success-light text-success',
  yellow: 'bg-secondary-light text-secondary',
  red:    'bg-danger-light text-danger',
  purple: 'bg-tint-purple text-ink',
  gray:   'bg-warm-50 text-ink-soft',
}

export function Badge({ children, color = 'blue', className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-[0.06em] leading-none whitespace-nowrap ${colorStyles[color]} ${className}`}>
      {children}
    </span>
  )
}
