import { ButtonHTMLAttributes, ReactNode } from 'react'

// 'dark' = nút CTA đen của màn Đăng ký/Tạo tài khoản trong Figma.
type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success' | 'dark'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  children: ReactNode
}

// Theo `01 · Components` (thiết kế đã nghiệm thu): primary cam đặc · secondary nền kem chữ cam đậm ·
// outline viền cam · ghost chữ nâu · danger đỏ đặc. Kiểu khối học từ Duolingo: nút có "môi" dưới tối hơn
// (`btn-3d` + `--lip`, token `--color-*-lip` trong index.css), bấm thì lún xuống 3px. Ghost giữ phẳng.
const variantStyles: Record<Variant, string> = {
  primary: 'btn-3d [--lip:rgb(var(--color-primary-lip))] bg-primary text-on-primary hover:bg-primary-dark',
  secondary: 'btn-3d [--lip:rgb(var(--color-primary)/0.35)] bg-primary-light text-primary-dark',
  outline: 'btn-3d [--lip:rgb(var(--color-primary)/0.35)] border-2 border-primary text-primary-dark bg-surface hover:bg-primary-light',
  ghost:   'text-ink-soft hover:bg-primary-light hover:text-primary-dark bg-transparent active:scale-95',
  danger:  'btn-3d [--lip:rgb(var(--color-danger-lip))] bg-danger text-white',
  success: 'btn-3d [--lip:rgb(var(--color-success-lip))] bg-success text-white hover:brightness-110',
  dark:    'btn-3d [--lip:rgb(var(--color-ink-lip)/0.45)] bg-ink text-surface hover:bg-ink-soft',
}

// Nút bo tròn (999) theo thiết kế; 3 cỡ cao ~40 / 48 / 56px.
const sizeStyles: Record<Size, string> = {
  sm: 'px-4 py-2 text-sm rounded-full',
  md: 'px-6 py-3 text-[15px] rounded-full',
  lg: 'px-8 py-4 text-lg rounded-full',
}

export function Button({ variant = 'primary', size = 'md', loading, children, disabled, className = '', ...props }: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-extrabold tracking-[0.02em] leading-tight transition-[transform,box-shadow,filter,opacity,background-color] duration-150 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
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
