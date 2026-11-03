import { useEffect, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { Spinner } from '../Spinner'
import { TreeDirection, TreePerson, familyTreeService } from '../../services/familyTreeService'
import { lifeText } from '../../utils/lifeText'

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
  /** về lại cả gia đình (chỉ hiện khi đang xem quanh một người) / tải lại cây */
  onHome: () => void
  onMe?: () => void
  focusMode: boolean
  /** mở hộp "Cách dùng & chú giải" */
  onHelp?: () => void
}

const DIRECTIONS: Array<{ id: TreeDirection; label: string; hint: string }> = [
  { id: 'descendants', label: 'Con cháu', hint: 'Xem các đời sau: con, cháu, chắt…' },
  { id: 'ancestors', label: 'Tổ tiên', hint: 'Xem ngược lên: cha mẹ, ông bà, cụ…' },
  { id: 'both', label: 'Cả hai phía', hint: 'Xem cả tổ tiên lẫn con cháu quanh một người' },
]

const btn = 'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 whitespace-nowrap text-sm font-semibold rounded-xl border border-border bg-surface text-ink-soft hover:bg-primary-light hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'

/**
 * Thanh công cụ gọn: ô tìm người + "Tôi" + "Tuỳ chọn". Hướng xem, số đời, làm nổi bật nhánh nằm trong "Tuỳ chọn" (mặc định thu gọn);
 * nút "← Xem cả gia đình" chỉ xuất hiện khi đang xem quanh một người (một nút một nghĩa).
 */
export function TreeToolbar({ gid, direction, onDirection, depth, onDepth, branches, branchId, onBranch, onPickPerson, onHome, onMe, focusMode, onHelp }: TreeToolbarProps) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<TreePerson[]>([])
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [showOpts, setShowOpts] = useState(false)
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
    <div className="space-y-3" role="toolbar" aria-label="Công cụ cây gia đình">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={text}
            onChange={e => setText(e.target.value)}
            onFocus={() => results.length && setOpen(true)}
            onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}
            placeholder="Tìm một người…"
            aria-label="Tìm người trong cây"
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-controls="tree-search-results"
            className="w-full pl-10 pr-10 min-h-[44px] text-[15px] rounded-xl border border-border bg-surface text-ink placeholder:text-ink-faint/80 focus:ring-4 focus:ring-primary/10 focus:border-primary"
          />
          {busy && <span className="absolute right-3 top-1/2 -translate-y-1/2"><Spinner className="w-4 h-4" /></span>}
          {open && (
            <ul id="tree-search-results" role="listbox" className="absolute z-30 mt-1 w-full max-h-72 overflow-auto rounded-xl border border-border bg-surface shadow-lg">
              {results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted">Không có ai tên như vậy. Thử gõ ít chữ hơn.</li>}
              {results.map(p => (
                <li key={p.id} role="option" aria-selected="false">
                  <button type="button" onClick={() => pick(p)} className="w-full text-left px-3.5 py-2.5 hover:bg-primary-light focus:bg-primary-light focus:outline-none hover:-translate-y-px transition-all duration-150">
                    <span className="block text-[15px] font-semibold text-ink">{p.display_name}</span>
                    <span className="block text-xs text-muted">{lifeText(p)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {focusMode && (
            <button type="button" onClick={onHome} className={`${btn} !bg-primary !text-white !border-primary hover:!brightness-110`}>← Xem cả gia đình</button>
          )}
          {onMe && <button type="button" onClick={onMe} className={btn}><Icon name="user" size={16} /> Tôi</button>}
          <button type="button" onClick={() => setShowOpts(v => !v)} aria-expanded={showOpts} className={btn}>
            <Icon name="settings" size={16} /> Tuỳ chọn
          </button>
          {onHelp && <button type="button" onClick={onHelp} aria-label="Cách dùng và chú giải" className={`${btn} !px-0 w-11`}><Icon name="question" size={18} /></button>}
        </div>
      </div>

      {showOpts && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-surface border border-border px-4 py-3 animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-ink-soft">Xem:</span>
            <div className="inline-flex rounded-xl border border-border bg-bg p-0.5" role="group" aria-label="Hướng xem">
              {DIRECTIONS.map(d => (
                <button key={d.id} type="button" aria-pressed={direction === d.id} title={d.hint} onClick={() => onDirection(d.id)}
                  className={`min-h-[40px] px-3 text-sm font-semibold whitespace-nowrap rounded-[10px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${direction === d.id ? 'bg-primary text-white' : 'text-ink-soft hover:bg-primary-light'}`}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft">
            Hiện
            <select value={depth} onChange={e => onDepth(Number(e.target.value))} aria-label="Số đời hiển thị"
              className="min-h-[44px] rounded-lg border border-border bg-surface py-1.5 pl-2.5 pr-7 text-sm">
              {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} đời</option>)}
            </select>
          </label>

          {branches.length > 1 && (
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft">
              Làm nổi bật nhánh
              <select value={branchId ?? ''} onChange={e => onBranch(e.target.value || null)} aria-label="Làm nổi bật một nhánh"
                className="min-h-[44px] rounded-lg border border-border bg-surface py-1.5 pl-2.5 pr-7 text-sm max-w-[12rem]">
                <option value="">Không (hiện đều)</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          )}

          {!focusMode && (
            <button type="button" onClick={onHome} className="text-sm font-semibold text-primary px-2 py-2" title="Tải lại cây từ máy chủ">Tải lại cây</button>
          )}
        </div>
      )}
    </div>
  )
}
