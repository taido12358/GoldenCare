import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyService, type MyFamily } from '../services/familyService'
import { familyGroupService } from '../services/familyGroupService'
import { useFamilyStore } from '../store/useFamilyStore'
import { toast } from '../store/useToastStore'
import { clearPageCache } from '../utils/pageCache'
import { Icon } from './Icon'

export interface FamilyOption { family: MyFamily; groupName: string | null }

// Tên dòng họ ít đổi — nhớ trong phiên để menu mở lại không gọi API lần nữa.
const groupNames = new Map<string, string>()

/**
 * Các gia đình (nhà) của người dùng kèm tên dòng họ chứa nhà đó. Một tài khoản có thể ở nhiều nhà ("Tham gia gia đình
 * khác"); mỗi nhà thuộc đúng một dòng họ, nên đổi nhà = đổi cả dòng họ đang xem (Lịch, Ảnh, Cây gia phả…).
 * `enabled = false` thì chưa tải (menu chỉ tải khi mở).
 */
export function useMyFamilies(enabled = true) {
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily, setMembers } = useFamilyStore()
  const [options, setOptions] = useState<FamilyOption[] | null>(null)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    familyService.getMyFamilies().then(async r => {
      const fams = r.data.data.families
      const gids = [...new Set(fams.map(f => f.family_group_id).filter((g): g is string => !!g && !groupNames.has(g)))]
      await Promise.all(gids.map(g => familyGroupService.getDetail(g)
        .then(x => { groupNames.set(g, x.data.data.family_group.name) })
        .catch(() => { /* không có tên dòng họ thì chỉ hiện tên nhà */ })))
      if (alive) setOptions(fams.map(f => ({ family: f, groupName: f.family_group_id ? groupNames.get(f.family_group_id) ?? null : null })))
    }).catch(() => { if (alive) setOptions([]) })
    return () => { alive = false }
  }, [enabled])

  const switchFamily = useCallback((f: MyFamily) => {
    if (f.id === currentFamily?.id) return
    clearPageCache() // dữ liệu đã nhớ (lịch, ảnh…) là của nhà cũ
    setMembers([])
    setCurrentFamily(f)
    toast.success(`Đã chuyển sang ${f.name}`)
    navigate('/home')
  }, [currentFamily, navigate, setCurrentFamily, setMembers])

  return { options, currentId: currentFamily?.id ?? null, switchFamily }
}

/** Danh sách chọn nhà — dùng trong menu ảnh đại diện (`compact`) và trên trang Gia đình. */
export function FamilySwitchList({ options, currentId, onPick, compact }: {
  options: FamilyOption[]
  currentId: string | null
  onPick: (f: MyFamily) => void
  compact?: boolean
}) {
  return (
    <ul className={compact ? '' : 'grid grid-cols-1 sm:grid-cols-2 gap-2'} role={compact ? 'group' : undefined}>
      {options.map(({ family: f, groupName }, si) => {
        const on = f.id === currentId
        return (
          <li key={f.id} className="animate-slide-up" style={{ animationDelay: `${si * 40}ms`, opacity: 0 }}>
            <button
              type="button"
              role={compact ? 'menuitemradio' : undefined}
              aria-checked={compact ? on : undefined}
              aria-pressed={compact ? undefined : on}
              onClick={() => onPick(f)}
              className={compact
                ? `w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-warm-50 ${on ? 'bg-primary-light/60' : ''}`
                : `w-full flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${on ? 'border-primary bg-primary-light' : 'border-border bg-surface hover:border-primary/50'}`}
            >
              <span className={`flex-shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-xl ${on ? 'bg-primary text-on-primary' : 'bg-warm-50 text-ink-soft'}`}>
                <Icon name={on ? 'check' : 'users'} size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink truncate">{f.name}</span>
                <span className="block text-xs text-ink-soft truncate">{groupName ? `Dòng họ: ${groupName}` : 'Dòng họ chưa đặt tên'}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Nút chuyển nhà trên thanh đầu trang (cạnh "Thêm thành viên"): tên nhà đang xem ▾ → danh sách nhà + dòng họ,
 * kèm lối "Tham gia gia đình khác". Từ 768px trở lên; dưới đó dùng mục trong menu ảnh đại diện.
 */
export function HeaderFamilySwitcher() {
  const [open, setOpen] = useState(false)
  const { currentFamily } = useFamilyStore()
  const { options, currentId, switchFamily } = useMyFamilies(open)
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  if (!currentFamily) return null
  return (
    // 1024–1279px: thanh menu chiếm chỗ — mục chuyển nhà nằm trong menu ảnh đại diện; còn lại hiện cạnh logo.
    <div ref={ref} className="relative hidden md:flex lg:hidden xl:flex items-center gap-3 min-w-0">
      <span aria-hidden className="h-8 w-px bg-border flex-shrink-0" />
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open}
        aria-label={`Đang xem: ${currentFamily.name}. Chuyển gia đình`}
        className="inline-flex items-center gap-2 max-w-[12rem] pl-1.5 pr-2 py-1 rounded-2xl text-left hover:bg-warm-50 transition-colors">
        <span className="flex-shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary-light text-primary-dark"><Icon name="users" size={18} /></span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">Gia đình</span>
          <span className="block truncate text-sm font-extrabold text-ink">{currentFamily.name}</span>
        </span>
        <Icon name="caret-down" size={14} className={`flex-shrink-0 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute left-4 top-full mt-2 w-72 bg-surface border-2 border-b-4 border-border rounded-3xl shadow-lg py-2 z-40 animate-scale-in">
          <p className="px-4 pt-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">Gia đình của tôi</p>
          {options === null
            ? <p className="px-4 py-2 text-sm text-ink-soft">Đang tải…</p>
            : <FamilySwitchList compact options={options} currentId={currentId} onPick={f => { setOpen(false); switchFamily(f) }} />}
          <button type="button" role="menuitem" onClick={() => { setOpen(false); navigate('/join-family') }}
            className="mt-1 w-full flex items-center gap-3 px-4 py-2.5 border-t border-border text-sm font-bold text-primary-dark hover:bg-warm-50 text-left">
            <Icon name="link" size={18} /> Tham gia gia đình khác
          </button>
        </div>
      )}
    </div>
  )
}
