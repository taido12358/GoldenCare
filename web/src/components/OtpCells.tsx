import { ClipboardEvent, KeyboardEvent, useRef } from 'react'

interface OtpCellsProps {
  value: string[]
  onChange: (next: string[]) => void
  /** Gọi khi đủ ô (gõ hoặc dán). */
  onComplete?: (code: string) => void
  /** 'digits' cho mã OTP, 'alnum' cho mã mời (chữ + số, tự viết hoa). */
  mode?: 'digits' | 'alnum'
  error?: boolean
  disabled?: boolean
  label: string
  autoFocus?: boolean
}

/**
 * Hàng ô nhập mã theo <OTP Cell> của thiết kế: ô 48×56 bo 16, viền 2px, ô đang nhập viền cam, ô đã có
 * chữ nền kem. Dán cả mã vào ô bất kỳ cũng được. Luôn một hàng (thiết kế bản 400px làm rơi ô cuối
 * xuống dòng — không theo chỗ đó).
 */
export function OtpCells({ value, onChange, onComplete, mode = 'digits', error, disabled, label, autoFocus }: OtpCellsProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const len = value.length
  const clean = (s: string) => (mode === 'digits' ? s.replace(/\D/g, '') : s.replace(/[^0-9a-z]/gi, '').toUpperCase())

  const fillFrom = (start: number, chars: string) => {
    const next = [...value]
    let i = start
    for (const ch of chars) {
      if (i >= len) break
      next[i++] = ch
    }
    onChange(next)
    refs.current[Math.min(i, len - 1)]?.focus()
    if (next.every(Boolean)) onComplete?.(next.join(''))
  }

  const handleChange = (idx: number, raw: string) => {
    const chars = clean(raw)
    if (chars.length > 1) { fillFrom(idx, chars); return }
    const next = [...value]
    next[idx] = chars
    onChange(next)
    if (chars && idx < len - 1) refs.current[idx + 1]?.focus()
    if (next.every(Boolean)) onComplete?.(next.join(''))
  }

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[idx] && idx > 0) refs.current[idx - 1]?.focus()
  }

  const handlePaste = (idx: number, e: ClipboardEvent<HTMLInputElement>) => {
    const chars = clean(e.clipboardData.getData('text'))
    if (!chars) return
    e.preventDefault()
    fillFrom(idx, chars)
  }

  return (
    <div role="group" aria-label={label} className="flex gap-2 justify-between">
      {value.map((d, i) => (
        <input
          key={i}
          ref={el => { refs.current[i] = el }}
          type="text"
          inputMode={mode === 'digits' ? 'numeric' : 'text'}
          autoComplete={i === 0 && mode === 'digits' ? 'one-time-code' : 'off'}
          autoCapitalize={mode === 'alnum' ? 'characters' : 'off'}
          aria-label={`${label} — ký tự ${i + 1}`}
          maxLength={len}
          value={d}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          onPaste={e => handlePaste(i, e)}
          className={`w-full max-w-[52px] h-14 text-center text-2xl font-extrabold rounded-2xl border-2 text-ink transition-[border-color,box-shadow] focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:opacity-60 animate-bounce-in
            ${error ? 'border-danger' : d ? 'border-primary-light bg-primary-light' : 'border-border bg-surface'}`}
          style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}
        />
      ))}
    </div>
  )
}
