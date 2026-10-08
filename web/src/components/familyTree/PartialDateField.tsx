import { useId } from 'react'
import type { DateParts } from '../../utils/dateInput'

interface PartialDateFieldProps {
  label: string
  value: DateParts
  onChange: (v: DateParts) => void
  hint?: string
}

const cls = 'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:ring-4 focus:ring-primary/10 focus:border-primary'

/** Ngày không đầy đủ: chỉ cần năm; tháng/ngày để trống nếu không nhớ. */
export function PartialDateField({ label, value, onChange, hint }: PartialDateFieldProps) {
  const id = useId()
  const set = (k: keyof DateParts) => (e: React.ChangeEvent<HTMLInputElement>): void => onChange({ ...value, [k]: e.target.value.replace(/\D/g, '') })
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-semibold text-ink-soft ml-0.5">{label}</legend>
      <div className="grid grid-cols-[1fr,1fr,1.4fr] gap-2">
        <label className="sr-only" htmlFor={`${id}-d`}>Ngày</label>
        <input id={`${id}-d`} inputMode="numeric" maxLength={2} placeholder="Ngày" value={value.d} onChange={set('d')} className={cls} />
        <label className="sr-only" htmlFor={`${id}-m`}>Tháng</label>
        <input id={`${id}-m`} inputMode="numeric" maxLength={2} placeholder="Tháng" value={value.m} onChange={set('m')} className={cls} />
        <label className="sr-only" htmlFor={`${id}-y`}>Năm</label>
        <input id={`${id}-y`} inputMode="numeric" maxLength={4} placeholder="Năm (bắt buộc nếu nhập)" value={value.y} onChange={set('y')} className={cls} />
      </div>
      <p className="text-xs text-muted ml-0.5">{hint ?? 'Chỉ nhớ năm cũng được — để trống tháng và ngày.'}</p>
    </fieldset>
  )
}
