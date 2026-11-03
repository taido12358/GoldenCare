import { ReactNode, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSearchModalStore } from '../store/useSearchModalStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useAuthStore } from '../store/useAuthStore'
import { searchService, GlobalSearchResult } from '../services/searchService'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useMountTransition } from '../hooks/useMountTransition'
import { Icon, IconName } from './Icon'

const EVENT_ICON: Record<string, IconName> = {
  birthday: 'cake',
  death_anniversary: 'cross',
  anniversary: 'heart',
  holiday: 'confetti',
  other: 'map-pin',
}

const EMPTY: GlobalSearchResult = { memories: [], events: [], members: [], greetings: [] }

/**
 * Hộp tìm kiếm toàn cục (⌘K/Ctrl+K) — gộp kỷ niệm/sự kiện/thành viên/lời chúc trong
 * 1 chỗ, thay vì chỉ tìm được sự kiện lịch như `SearchEventsPage` cũ (vẫn giữ riêng
 * cho màn Lịch). Mount 1 lần ở gốc app (`App.tsx`, cạnh `ToastHost`) — nút mở đặt ở
 * `Layout.tsx` (sidebar + header mobile) qua `useSearchModalStore`. Xem
 * docs/project/ui-ux-upgrade-plan.md mục 5 (P1) "Tìm kiếm toàn cục".
 */
export function GlobalSearchModal() {
  const isOpen = useSearchModalStore((s) => s.isOpen)
  const open = useSearchModalStore((s) => s.open)
  const close = useSearchModalStore((s) => s.close)
  const { currentFamily } = useFamilyStore()
  const isElder = useAuthStore((s) => s.user?.role === 'elder')
  const navigate = useNavigate()

  const [q, setQ] = useState('')
  const [result, setResult] = useState<GlobalSearchResult>(EMPTY)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const debouncedQ = useDebouncedValue(q, 300)
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước.
  const requestSeqRef = useRef(0)

  // ⌘K / Ctrl+K mở hộp tìm kiếm từ bất kỳ đâu trong app; Esc đóng lại.
  // Tìm kiếm toàn cục chỉ dành cho Con cháu (nút mở đã ẩn với Ông bà ở Layout.tsx) — chặn
  // luôn ở đây để phím tắt không mở được modal dù nút bị ẩn.
  useEffect(() => {
    if (isElder) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open()
      } else if (e.key === 'Escape' && isOpen) {
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, open, close, isElder])

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50)
    } else {
      setQ('')
      setResult(EMPTY)
    }
  }, [isOpen])

  useEffect(() => {
    if (!debouncedQ.trim() || !currentFamily) { setResult(EMPTY); setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    searchService.search(currentFamily.id, debouncedQ.trim())
      .then((r) => { if (seq === requestSeqRef.current) setResult(r.data.data) })
      .catch(() => { if (seq === requestSeqRef.current) setResult(EMPTY) })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [debouncedQ, currentFamily])

  const goTo = (path: string) => { close(); navigate(path) }

  const hasResults = result.memories.length + result.events.length + result.members.length + result.greetings.length > 0

  const { shouldRender, isExiting } = useMountTransition(isOpen, 180)
  if (!shouldRender) return null

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center pt-24 px-4" onClick={close}>
      <div className={`absolute inset-0 bg-scrim/50 backdrop-blur-sm ${isExiting ? 'animate-fade-out' : 'animate-fade-in'}`} />
      <div
        className={`relative w-full max-w-xl bg-surface/95 backdrop-blur-xl border border-white/40 rounded-3xl shadow-lg overflow-hidden ${isExiting ? 'animate-scale-out' : 'animate-scale-in'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border/60">
          <Icon name="search" size={18} className="text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm kỷ niệm, sự kiện, thành viên, lời chúc..."
            className="flex-1 bg-transparent outline-none text-sm font-medium text-ink placeholder:text-ink-faint"
          />
          <kbd className="hidden sm:inline text-[10px] font-bold text-ink-faint bg-warm-100 px-1.5 py-0.5 rounded border border-border/60">Esc</kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!q.trim() && (
            <p className="text-center text-sm text-muted py-10">Gõ từ khoá để tìm trong cả gia đình.</p>
          )}
          {q.trim() && loading && (
            <p className="text-center text-sm text-muted py-10">Đang tìm...</p>
          )}
          {q.trim() && !loading && !hasResults && (
            <p className="text-center text-sm text-muted py-10">Không tìm thấy kết quả nào khớp "{q}".</p>
          )}

          {result.memories.length > 0 && (
            <ResultGroup label="Kỷ niệm">
              {result.memories.map((m) => (
                <ResultRow key={m.id} icon="camera" title={m.title} subtitle={new Date(m.event_date).toLocaleDateString('vi-VN')} onClick={() => goTo(`/memories/${m.id}`)} />
              ))}
            </ResultGroup>
          )}
          {result.events.length > 0 && (
            <ResultGroup label="Sự kiện">
              {result.events.map((ev) => (
                <ResultRow key={ev.id} icon={EVENT_ICON[ev.event_type] ?? 'map-pin'} title={ev.title} subtitle={new Date(ev.solar_date).toLocaleDateString('vi-VN')} onClick={() => goTo(`/calendar/event/${ev.id}`)} />
              ))}
            </ResultGroup>
          )}
          {result.members.length > 0 && (
            <ResultGroup label="Thành viên">
              {result.members.map((m) => (
                <ResultRow key={m.id} icon="user" title={m.name} subtitle={m.role === 'elder' ? 'Người thân lớn tuổi' : m.role === 'admin' ? 'Quản trị' : 'Thành viên'} onClick={() => goTo('/family-group')} />
              ))}
            </ResultGroup>
          )}
          {result.greetings.length > 0 && (
            <ResultGroup label="Lời chúc">
              {result.greetings.map((g) => (
                <ResultRow key={g.id} icon="mail-heart" title={g.content} subtitle={`${g.sender.name} → ${g.receiver.name}`} onClick={() => goTo('/greetings')} />
              ))}
            </ResultGroup>
          )}
        </div>
      </div>
    </div>
  )
}

function ResultGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-2">
      <p className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-ink-faint">{label}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  )
}

function ResultRow({ icon, title, subtitle, onClick }: { icon: IconName; title: string; subtitle: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-primary-light/40 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm text-left animate-slide-right" style={{ opacity: 0 }}>
      <Icon name={icon} size={18} className="text-primary flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink truncate">{title}</p>
        <p className="text-xs text-muted truncate">{subtitle}</p>
      </div>
    </button>
  )
}
