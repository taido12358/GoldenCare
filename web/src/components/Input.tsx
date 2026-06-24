import { InputHTMLAttributes, ReactNode } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

export function Input({ label, error, hint, leftIcon, rightIcon, className = '', ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-sm font-medium text-ink">{label}</label>}
      <div className="relative flex items-center">
        {leftIcon && <span className="absolute left-3 text-ink-faint">{leftIcon}</span>}
        <input
          className={`w-full border rounded-xl py-2.5 text-sm bg-white text-ink placeholder:text-muted transition-colors focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-bg disabled:cursor-not-allowed
            ${error ? 'border-danger focus:ring-danger/20 focus:border-danger' : 'border-border'}
            ${leftIcon ? 'pl-10' : 'pl-3.5'}
            ${rightIcon ? 'pr-10' : 'pr-3.5'}
            ${className}`}
          {...props}
        />
        {rightIcon && <span className="absolute right-3 text-ink-faint">{rightIcon}</span>}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
      {hint && !error && <p className="text-xs text-ink-faint">{hint}</p>}
    </div>
  )
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string; error?: string; hint?: string
}

export function Textarea({ label, error, hint, className = '', ...props }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-sm font-medium text-ink">{label}</label>}
      <textarea
        className={`w-full border rounded-xl py-2.5 px-3.5 text-sm bg-white text-ink placeholder:text-muted transition-colors focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none
          ${error ? 'border-danger' : 'border-border'} ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      {hint && !error && <p className="text-xs text-ink-faint">{hint}</p>}
    </div>
  )
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string; error?: string; options: { value: string; label: string }[]
}

export function Select({ label, error, options, className = '', ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-sm font-medium text-ink">{label}</label>}
      <select
        className={`w-full border rounded-xl py-2.5 px-3.5 text-sm bg-white text-ink transition-colors focus:ring-2 focus:ring-primary/20 focus:border-primary
          ${error ? 'border-danger' : 'border-border'} ${className}`}
        {...props}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
}
