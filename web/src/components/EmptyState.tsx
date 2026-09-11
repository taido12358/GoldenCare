import { ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  message?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon = '📭', title, message, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`text-center py-16 px-6 bg-wood-soft border border-border/60 rounded-3xl shadow-card animate-fade-in ${className}`}>
      <div className="w-20 h-20 mx-auto mb-5 rounded-3xl bg-primary-light/60 flex items-center justify-center text-5xl animate-float-slow">
        {icon}
      </div>
      <h3 className="text-xl font-bold text-ink mb-1.5 tracking-tight">{title}</h3>
      {message && <p className="text-sm font-medium text-muted mb-6 max-w-sm mx-auto leading-relaxed">{message}</p>}
      {action}
    </div>
  )
}
