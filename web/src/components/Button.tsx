import { ButtonHTMLAttributes, ReactNode } from 'react'
import { motion } from 'framer-motion'

// 'dark' = nút CTA đen của màn Đăng ký/Tạo tài khoản trong Figma.
type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dark'
type Size = 'sm' | 'md' | 'lg'

type SafeButtonHTMLAttributes = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onDragEnter' | 'onDragLeave' | 'onDragOver' | 'onAnimationStart'
>

interface ButtonProps extends SafeButtonHTMLAttributes {
  variant?: Variant
  size?: Size
  loading?: boolean
  children: ReactNode
}

const variantStyles: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-dark shadow-md',
  secondary: 'bg-secondary-light text-secondary hover:brightness-95',
  outline: 'border border-primary text-primary bg-transparent hover:bg-primary-light',
  ghost:   'text-ink-soft hover:bg-primary-light hover:text-primary bg-transparent',
  danger:  'bg-danger text-white hover:brightness-110 shadow-md',
  dark:    'bg-ink text-white hover:bg-ink-soft shadow-md',
}

// Bo góc nút 16px theo Figma.
const sizeStyles: Record<Size, string> = {
  sm: 'px-4 py-2 text-xs font-semibold rounded-[12px]',
  md: 'px-5 py-2.5 text-sm font-semibold rounded-[16px]',
  lg: 'px-7 py-3.5 text-base font-semibold rounded-[16px]',
}

export function Button({ variant = 'primary', size = 'md', loading, children, disabled, className = '', ...props }: ButtonProps) {
  const isDisabled = disabled || loading
  return (
    <motion.button
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : { scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-[box-shadow,filter,opacity,background-color] duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      )}
      {children}
    </motion.button>
  )
}
