import { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  children: ReactNode
}

const variantStyles: Record<Variant, string> = {
  primary: 'bg-gradient-to-r from-primary to-primary-mid text-white hover:brightness-105 active:scale-95 shadow-md hover:shadow-premium',
  secondary: 'bg-gradient-to-r from-secondary to-amber-500 text-white hover:brightness-105 active:scale-95 shadow-md hover:shadow-gold',
  outline: 'border-2 border-primary text-primary bg-surface/50 hover:bg-primary-light active:scale-95',
  ghost:   'text-ink-soft hover:bg-primary-light hover:text-primary bg-transparent active:scale-95',
  danger:  'bg-gradient-to-r from-danger to-red-500 text-white hover:brightness-105 active:scale-95 shadow-md',
}

const sizeStyles: Record<Size, string> = {
  sm: 'px-4 py-2 text-xs font-semibold rounded-xl',
  md: 'px-5 py-2.5 text-sm font-semibold rounded-2xl',
  lg: 'px-7 py-3.5 text-base font-bold rounded-2xl',
}

export function Button({ variant = 'primary', size = 'md', loading, children, disabled, className = '', ...props }: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-[transform,box-shadow,filter,opacity] duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      )}
      {children}
    </button>
  )
}
