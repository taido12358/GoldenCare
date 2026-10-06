import { useEffect, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { Spinner } from '../Spinner'
import { TreeDirection, TreePerson, familyTreeService, lifeSpan } from '../../services/familyTreeService'

interface BranchOption { id: string; name: string }

interface TreeToolbarProps {
  gid: string
  direction: TreeDirection
  onDirection: (d: TreeDirection) => void
  depth: number
  onDepth: (d: number) => void
  branches: BranchOption[]
  branchId: string | null
  onBranch: (id: string | null) => void
  onPickPerson: (p: TreePerson) => void
  onHome: () => void
  onMe?: () => void
  focusMode: boolean
}

const DIRECTIONS: Array<{ id: TreeDirection; label: string }> = [
  { id: 'descendants', label: 'Con cháu' },
  { id: 'ancestors', label: 'Tổ tiên' },
  { id: 'both', label: 'Cả hai' },
]

/** Thanh công cụ: tìm người, hướng xem, số đời, lọc nhánh, về gốc / về tôi. */
export function TreeToolbar({ gid, direction, onDirection, depth, onDepth, branches, branchId, onBranch, onPickPerson, onHome, onMe, focusMode }: TreeToolbarProps) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<TreePerson[]>([])
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    const q = text.trim()
    if (q.length < 2) { setResults([]); setBusy(false); return }
    const my = ++seq.current
    setBusy(true)
    const t = setTimeout(() => {
      familyTreeService.searchPersons(gid, q)
        .then(r => { if (seq.current === my) { setResults(r.data.data.persons); setOpen(true) } })
        .catch(() => { if (seq.current === my) setResults([]) })
        .finally(() => { if (seq.current === my) setBusy(false) })
    }, 250)
    return () => clearTimeout(t)
  }, [text, gid])

  const pick = (p: TreePerson): void => { setOpen(false); setText(''); setResults([]); onPickPerson(p) }

  return (
    <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Công cụ cây dòng họ">
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
        <input
          type="search"
          value={text}
          onChange={e => setText(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}
          placeholder="Tìm người theo tên…"
          aria-label="Tìm người trong cây"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="tree-search-results"
          className="w-full pl-9 pr-9 py-2.5 text-sm rounded-xl border border-border bg-surface text-ink placeholder:text-ink-faint/80 focus:ring-4 focus:ring-primary/10 focus:border-primary"
        />
        {busy && <span className="absolute right-3 top-1/2 -translate-y-1/2"><Spinner className="w-4 h-4" /></span>}
        {open && (
          <ul id="tree-search-results" role="listbox" className="absolute z-30 mt-1 w-full max-h-72 overflow-auto rounded-xl border border-border bg-surface shadow-lg">
            {results.length === 0 && <li className="px-3 py-2 text-sm text-muted">Không có người nào khớp</li>}
            {results.map(p => (
              <li key={p.id} role="option" aria-selected="false">
                <button type="button" onClick={() => pick(p)} className="w-full text-left px-3 py-2 hover:bg-primary-light focus:bg-primary-light focus:outline-none">
                  <span className="block text-sm font-semibold text-ink">{p.display_name}</span>
                  <span className="block text-xs text-muted">{[lifeSpan(p), p.is_deceased ? 'đã mất' : ''].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="inline-flex rounded-xl border border-border bg-surface p-0.5" role="group" aria-label="Hướng xem">
        {DIRECTIONS.map(d => (
          <button key={d.id} type="button" aria-pressed={direction === d.id} onClick={() => onDirection(d.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-[10px] ${direction === d.id ? 'bg-primary text-white' : 'text-ink-soft hover:bg-primary-light'}`}>
            {d.label}
          </button>
        ))}
      </div>

      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
        Số đời
        <select value={depth} onChange={e => onDepth(Number(e.target.value))} aria-label="Số đời hiển thị"
          className="rounded-lg border border-border bg-surface py-1.5 pl-2 pr-6 text-xs">
          {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>

      {branches.length > 1 && (
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
          Nhánh
          <select value={branchId ?? ''} onChange={e => onBranch(e.target.value || null)} aria-label="Làm nổi bật một nhánh"
            className="rounded-lg border border-border bg-surface py-1.5 pl-2 pr-6 text-xs max-w-[10rem]">
            <option value="">Tất cả</option>
            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      )}

      <div className="flex items-center gap-1.5 ml-auto">
        {onMe && <button type="button" onClick={onMe} className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-border bg-surface text-ink-soft hover:bg-primary-light">Về tôi</button>}
        <button type="button" onClick={onHome} className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-border bg-surface text-ink-soft hover:bg-primary-light">
          {focusMode ? 'Về gốc dòng họ' : 'Tải lại'}
        </button>
      </div>
    </div>
  )
}
