// Bản chụp Input/Textarea của web chính TRƯỚC redesign (mục 9.7) — chỉ dùng cho thiệp QR (hợp đồng: thiệp
// "đẹp, GIỮ NGUYÊN"). Web chính đã đổi theo thiết kế mới ở src/components/Input.tsx; KHÔNG sửa file này.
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
      {label && <label className="text-sm font-semibold text-ink-soft ml-0.5">{label}</label>}
      <div className="relative flex items-center">
        {leftIcon && <span className="absolute left-4 text-ink-faint flex items-center">{leftIcon}</span>}
        <input
          className={`w-full border rounded-2xl bg-surface/70 backdrop-blur-sm text-ink placeholder:text-ink-faint/80 transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary disabled:bg-bg disabled:cursor-not-allowed shadow-sm
            ${uiSize === 'lg' ? 'py-4 text-base' : 'py-3 text-sm'}
            ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : 'border-border hover:border-ink-faint/50'}
            ${leftIcon ? 'pl-11' : 'pl-4'}
            ${rightIcon ? 'pr-11' : 'pr-4'}
            ${className}`}
          {...props}
        />
        {rightIcon && <span className="absolute right-4 text-ink-faint flex items-center">{rightIcon}</span>}
      </div>
      {error && <p className="text-xs font-medium text-danger ml-0.5 mt-0.5">{error}</p>}
      {hint && !error && <p className="text-xs text-ink-faint ml-0.5 mt-0.5">{hint}</p>}
    </div>
  )
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string; error?: string; hint?: string
}

export function Textarea({ label, error, hint, className = '', ...props }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-semibold text-ink-soft ml-0.5">{label}</label>}
      <textarea
        className={`w-full border rounded-2xl py-3 px-4 text-sm bg-surface/70 backdrop-blur-sm text-ink placeholder:text-ink-faint/80 transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary resize-none shadow-sm
          ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : 'border-border hover:border-ink-faint/50'} ${className}`}
        {...props}
      />
      {error && <p className="text-xs font-medium text-danger ml-0.5 mt-0.5">{error}</p>}
      {hint && !error && <p className="text-xs text-ink-faint ml-0.5 mt-0.5">{hint}</p>}
    </div>
  )
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode; error?: string; options: { value: string; label: string }[]
}

export function Select({ label, error, options, className = '', ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-semibold text-ink-soft ml-0.5">{label}</label>}
      <select
        className={`w-full border rounded-2xl py-3 px-4 text-sm bg-surface/70 backdrop-blur-sm text-ink transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm cursor-pointer
          ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : 'border-border hover:border-ink-faint/50'} ${className}`}
        {...props}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="text-xs font-medium text-danger ml-0.5 mt-0.5">{error}</p>}
    </div>
  )
}
