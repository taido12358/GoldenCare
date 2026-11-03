import { useEffect, useState } from 'react'
import { familyTreeService, PersonBrief } from '../../services/familyTreeService'

interface PersonPickerProps {
  /** id dòng họ (family_group_id) */
  gid: string
  value: PersonBrief[]
  onChange: (v: PersonBrief[]) => void
  label?: string
  max?: number
}

/** Chọn nhiều người trên cây (tìm theo tên) — dùng khi gắn người vào kỷ niệm. */
export function PersonPicker({ gid, value, onChange, label = 'Ai có mặt trong kỷ niệm này? (tuỳ chọn)', max = 20 }: PersonPickerProps) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<PersonBrief[]>([])

  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return }
    let alive = true
    const t = setTimeout(() => {
      familyTreeService.searchPersons(gid, q.trim(), 8)
        .then(r => { if (alive) setFound(r.data.data.persons.filter(p => !value.some(v => v.id === p.id)).map(p => ({ id: p.id, display_name: p.display_name, avatar_url: p.avatar_url, is_deceased: p.is_deceased }))) })
        .catch(() => { if (alive) setFound([]) })
    }, 250)
    return () => { alive = false; clearTimeout(t) }
  }, [q, gid, value])

  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold text-ink-soft ml-0.5">{label}</label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Người đã chọn">
          {value.map(p => (
            <li key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-primary-light text-primary text-xs font-semibold pl-3 pr-1.5 py-1">
              {p.is_deceased && <span aria-hidden="true">†</span>}{p.display_name}
              <button type="button" aria-label={`Bỏ ${p.display_name}`} onClick={() => onChange(value.filter(v => v.id !== p.id))} className="w-5 h-5 rounded-full hover:bg-primary/20 hover:scale-110 transition-all duration-150">×</button>
            </li>
          ))}
        </ul>
      )}
      {value.length < max && (
        <div className="relative">
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Gõ tên người trong cây…" aria-label="Tìm người để gắn"
            className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:ring-4 focus:ring-primary/10 focus:border-primary" />
          {found.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full max-h-56 overflow-auto rounded-xl border border-border bg-surface shadow-lg">
              {found.map((p, i) => (
                <li key={p.id} className="animate-slide-up" style={{ animationDelay: `${i * 30}ms`, opacity: 0 }}><button type="button" onClick={() => { onChange([...value, p]); setQ(''); setFound([]) }} className="w-full text-left px-3 py-2 text-sm hover:bg-primary-light transition-all duration-150 hover:-translate-y-0.5">{p.display_name}</button></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
