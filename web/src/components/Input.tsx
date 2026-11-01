import { InputHTMLAttributes, ReactNode } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  /** 'lg' — ô nhập cao hơn (py-4) + chữ to hơn (text-base) cho luồng nhạy cảm với người lớn tuổi
   *  (đăng nhập/OTP). Mặc định 'md' giữ nguyên kích thước hiện có, không đổi ở mọi nơi khác.
   *  Đặt tên `uiSize` (không phải `size`) vì `size` đã là thuộc tính HTML gốc của <input>. */
  uiSize?: 'md' | 'lg'
}

export function Input({ label, error, hint, leftIcon, rightIcon, uiSize = 'md', className = '', ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-bold text-ink ml-1">{label}</label>}
      <div className="relative flex items-center">
        {leftIcon && <span className="absolute left-5 text-ink-soft flex items-center">{leftIcon}</span>}
        <input
          className={`w-full border-2 rounded-full bg-surface text-ink placeholder:text-ink-soft transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary disabled:bg-warm-50 disabled:text-ink-soft disabled:cursor-not-allowed
            ${uiSize === 'lg' ? 'py-4 text-lg' : 'py-3 text-base'}
            ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : 'border-border hover:border-ink-soft/50'}
            ${leftIcon ? 'pl-12' : 'pl-5'}
            ${rightIcon ? 'pr-12' : 'pr-5'}
            ${className}`}
          {...props}
        />
        {rightIcon && <span className="absolute right-5 text-ink-soft flex items-center">{rightIcon}</span>}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-danger ml-1">{error}</p>}
      {hint && !error && <p className="text-sm text-ink-soft ml-1">{hint}</p>}
    </div>
  )
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string; error?: string; hint?: string
}

export function Textarea({ label, error, hint, className = '', ...props }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-bold text-ink ml-1">{label}</label>}
      <textarea
        className={`w-full border-2 rounded-2xl py-3 px-5 text-base bg-surface text-ink placeholder:text-ink-soft transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary resize-none disabled:bg-warm-50
          ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : 'border-border hover:border-ink-soft/50'} ${className}`}
        {...props}
      />
      {error && <p role="alert" className="text-sm font-semibold text-danger ml-1">{error}</p>}
      {hint && !error && <p className="text-sm text-ink-soft ml-1">{hint}</p>}
    </div>
  )
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode; error?: string; options: { value: string; label: string }[]
}

export function Select({ label, error, options, className = '', ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-bold text-ink ml-1">{label}</label>}
      <select
        className={`w-full border-2 rounded-full py-3 px-5 text-base bg-surface text-ink transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary cursor-pointer
          ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : 'border-border hover:border-ink-soft/50'} ${className}`}
        {...props}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p role="alert" className="text-sm font-semibold text-danger ml-1">{error}</p>}
    </div>
  )
}
