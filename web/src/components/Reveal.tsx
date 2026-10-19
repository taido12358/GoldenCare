import { ReactNode } from 'react'
import { useReveal } from '../hooks/useReveal'

type RevealVariant = 'up' | 'fade' | 'left' | 'right' | 'scale' | 'blur-up' | 'zoom-fade'

const animClass: Record<RevealVariant, string> = {
  up:        'animate-reveal-up',
  fade:      'animate-reveal-fade',
  left:      'animate-reveal-left',
  right:     'animate-reveal-right',
  scale:     'animate-reveal-scale',
  'blur-up': 'animate-reveal-blur-up',
  'zoom-fade': 'animate-reveal-zoom-fade',
}

interface RevealProps {
  children: ReactNode
  variant?: RevealVariant
  delay?: number
  className?: string
  threshold?: number
}

export function Reveal({
  children,
  variant = 'up',
  delay = 0,
  className = '',
  threshold = 0.12,
}: RevealProps) {
  const [ref, visible] = useReveal(threshold)

  return (
    <div
      ref={ref as React.RefObject<HTMLDivElement>}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
      className={`${visible ? animClass[variant] : 'opacity-0'} ${className}`}
    >
      {children}
    </div>
  )
}
