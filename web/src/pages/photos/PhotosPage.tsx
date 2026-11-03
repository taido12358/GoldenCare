import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { memoryService, FamilyPhoto, Memory } from '../../services/memoryService'
import { Button } from '../../components/Button'
import { LazyImage } from '../../components/LazyImage'
import { StateEmpty, StateEmptyElder, StateError, StateErrorElder } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { Icon } from '../../components/Icon'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'
import { toast } from '../../store/useToastStore'

const PHOTO_PAGE = 36
const MEMORY_PAGE = 12

const monthKey = (p: FamilyPhoto) => (p.date ?? '').slice(0, 7) || 'khong-ro'
const monthTitle = (mk: string) => (mk === 'khong-ro' ? 'Chưa rõ ngày' : `Tháng ${Number(mk.slice(5, 7))}, ${mk.slice(0, 4)}`)
const dayTitle = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}` }
const viDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })

// Ô ảnh cao thấp xen kẽ cho masonry (ảnh nhỏ từ server là ảnh vuông nên tự tạo nhịp cao/thấp).
const MASONRY_ASPECT = ['aspect-[4/5]', 'aspect-square', 'aspect-[3/4]', 'aspect-[4/3]', 'aspect-[5/6]', 'aspect-[1/1]']

type Tab = 'memories' | 'photos'

/**
 * Thiết kế `05 · Timeline & Kỷ niệm` → "Thư viện ảnh": tab "Theo kỷ niệm" (lưới thẻ kỷ niệm) và "Tất cả ảnh"
 * (masonry bắt buộc theo hợp đồng Phụ lục 1 A.4 — 4 cột ở 1440, 3 ở 768, 2 ở 400; nhóm theo tháng, cuộn vô hạn).
 * Ông bà vào đây từ "Xem ảnh kỷ niệm": chữ ≥ 24px, không có lối sang Lịch (ràng buộc i, ii).
 */
export default function PhotosPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const { currentFamily } = useFamilyStore()
  const tab: Tab = isElder ? 'photos' : params.get('tab') === 'photos' ? 'photos' : 'memories'
  const setTab = (t: Tab) => setParams(t === 'photos' ? { tab: 'photos' } : {}, { replace: true })

  // ── Tất cả ảnh ──
  const cacheKey = `photos:first:${currentFamily?.id ?? ''}`
  const first = cacheGet<{ photos: FamilyPhoto[]; hasMore: boolean }>(cacheKey)
  const [photos, setPhotos] = useState<FamilyPhoto[]>(first?.photos ?? [])
  const [page, setPage] = useState(first ? 1 : 0)
  const [hasMore, setHasMore] = useState(first?.hasMore ?? true)
  const [loading, setLoading] = useState(!first)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const busyRef = useRef(false)

  // ── Theo kỷ niệm ──
  const [memories, setMemories] = useState<Memory[]>([])
  const [memTotal, setMemTotal] = useState<number | null>(null)
  const [memPage, setMemPage] = useState(0)
  const [memLoading, setMemLoading] = useState(true)
  const [memMoreLoading, setMemMoreLoading] = useState(false)
  const [memError, setMemError] = useState(false)
  const [creatingMemory, setCreatingMemory] = useState(false)

  const loadPage = useCallback(async (p: number) => {
    if (!currentFamily || busyRef.current) return
    busyRef.current = true
    const key = `photos:first:${currentFamily.id}`
    const cached = p === 1 ? cacheGet<{ photos: FamilyPhoto[]; hasMore: boolean }>(key) : undefined
    if (p === 1) setLoading(!cached); else setLoadingMore(true)
    setError('')
    try {
      const res = await memoryService.getPhotos(currentFamily.id, { page: p, limit: PHOTO_PAGE })
      const { photos: rows, pagination } = res.data.data
      if (p === 1) cacheSet(key, { photos: rows, hasMore: pagination.has_more })
      setPhotos(prev => (p === 1 ? rows : [...prev, ...rows.filter(r => !prev.some(x => x.id === r.id))]))
      setHasMore(pagination.has_more)
      setPage(p)
    } catch (err) {
      // Đang có ảnh đệm hiển thị thì lỗi tải ngầm không được che mất chúng.
      if (!cached) setError(getFriendlyErrorMessage(err, 'Không tải được ảnh. Bạn thử lại nhé.'))
    } finally {
      busyRef.current = false
      setLoading(false); setLoadingMore(false)
    }
  }, [currentFamily])

  const loadMemories = useCallback(async (p: number) => {
    if (!currentFamily) return
    if (p === 1) setMemLoading(true); else setMemMoreLoading(true)
    setMemError(false)
    try {
      const res = await memoryService.getMemories(currentFamily.id, p, MEMORY_PAGE)
      const { memories: rows, pagination } = res.data.data
      setMemories(prev => (p === 1 ? rows : [...prev, ...rows.filter(r => !prev.some(x => x.id === r.id))]))
      setMemTotal(pagination.total)
      setMemPage(p)
    } catch {
      if (p === 1) setMemError(true)
      else toast.error('Chưa tải thêm được, bạn thử lại nhé.')
    } finally {
      setMemLoading(false); setMemMoreLoading(false)
    }
  }, [currentFamily])

  useEffect(() => {
    if (!currentFamily || !cacheGet(`photos:first:${currentFamily.id}`)) { setPhotos([]); setPage(0); setHasMore(true) }
    void loadPage(1)
    void loadMemories(1)
  }, [loadPage, loadMemories, currentFamily])

  // Tất cả ảnh: tự tải trang kế khi cuộn gần cuối.
  useEffect(() => {
    const el = sentinelRef.current
    if (tab !== 'photos' || !el || !hasMore || loading || error) return
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !busyRef.current) void loadPage(page + 1)
    }, { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [tab, hasMore, loading, error, page, loadPage])

  // Ông bà không vào được /calendar/add (ràng buộc i) — tạo nhanh một kỷ niệm rồi mở để thêm ảnh.
  const quickAddMemory = async () => {
    if (!currentFamily || creatingMemory) return
    setCreatingMemory(true)
    try {
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const res = await memoryService.createMemory(currentFamily.id, {
        title: `Ảnh ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
        event_date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        visibility_scope: 'family',
      })
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo, vui lòng thử lại.'))
      setCreatingMemory(false)
    }
  }
  const addMemory = () => (isElder ? quickAddMemory() : navigate('/calendar/add?tab=memory'))

  const groups = useMemo(() => {
    const out: { month: string; items: { photo: FamilyPhoto; index: number }[] }[] = []
    photos.forEach((photo, index) => {
      const mk = monthKey(photo)
      let g = out[out.length - 1]
      if (!g || g.month !== mk) { g = { month: mk, items: [] }; out.push(g) }
      g.items.push({ photo, index })
    })
    return out
  }, [photos])

  const current = openIndex !== null ? photos[openIndex] : null

  useEffect(() => {
    if (openIndex === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenIndex(null)
      else if (e.key === 'ArrowRight') setOpenIndex(i => (i !== null && i < photos.length - 1 ? i + 1 : i))
      else if (e.key === 'ArrowLeft') setOpenIndex(i => (i !== null && i > 0 ? i - 1 : i))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openIndex, photos.length])

  const tabClass = (on: boolean) =>
    `px-4 py-2 rounded-full text-sm font-bold transition-colors ${on ? 'bg-surface text-primary-dark shadow-sm' : 'text-ink-soft hover:text-ink'}`

  return (
    <div className={`${isElder ? 'max-w-[960px]' : 'max-w-[1376px]'} mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in`}>
      {/* Banner */}
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col md:flex-row md:items-center gap-5">
        <div className="flex-1 min-w-0">
          <p className={`${isElder ? 'text-2xl' : 'text-sm'} font-bold uppercase tracking-[0.1em]`}>Ảnh của cả nhà</p>
          <h1 className="mt-1 font-display text-[28px] md:text-[36px] font-extrabold leading-tight">{tab === 'photos' && !isElder ? 'Tất cả ảnh' : 'Kỷ niệm của nhà mình'}</h1>
          <p className={`mt-1 ${isElder ? 'text-2xl' : 'text-base'} text-white/90`}>
            {tab === 'photos'
              ? 'Cuộn để xem thêm — ảnh xếp theo tháng, mới nhất ở trên.'
              : memTotal === null ? 'Ảnh được gom theo từng kỷ niệm.' : `${memTotal} kỷ niệm`}
          </p>
        </div>
        <button
          type="button"
          onClick={addMemory}
          disabled={creatingMemory}
          className={`self-start md:self-auto flex-shrink-0 inline-flex items-center gap-2 rounded-full bg-surface font-bold text-primary-dark hover:brightness-95 disabled:opacity-60 ${isElder ? 'min-h-[64px] px-6 text-2xl' : 'px-5 py-2.5 text-sm'}`}
        >
          <Icon name="plus" size={isElder ? 28 : 18} /> {tab === 'photos' ? 'Tải ảnh lên' : 'Thêm kỷ niệm'}
        </button>
      </section>

      {!isElder && (
        <div role="tablist" aria-label="Cách xem ảnh" className="inline-flex gap-1 p-1 rounded-full bg-primary-light">
          <button role="tab" aria-selected={tab === 'memories'} onClick={() => setTab('memories')} className={tabClass(tab === 'memories')}>Theo kỷ niệm</button>
          <button role="tab" aria-selected={tab === 'photos'} onClick={() => setTab('photos')} className={tabClass(tab === 'photos')}>Tất cả ảnh</button>
        </div>
      )}

      {tab === 'memories' ? (
        memLoading ? (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="bg-surface border border-border rounded-3xl overflow-hidden">
                <Skeleton className="h-44 w-full !rounded-none" />
                <div className="p-4 space-y-2"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
              </li>
            ))}
          </ul>
        ) : memError ? (
          <StateError title="Chưa tải được kỷ niệm" onRetry={() => loadMemories(1)} />
        ) : memories.length === 0 ? (
          <StateEmpty
            icon="image"
            title="Chưa có kỷ niệm nào"
            message="Đăng tấm đầu tiên nhé: bữa cơm gia đình, ảnh cũ ngày xưa, chuyến đi hay một góc nhà quen thuộc."
            actionLabel="Thêm kỷ niệm"
            onAction={addMemory}
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {memories.map((m, mi) => (
                <li key={m.id} className="animate-scale-in" style={{ animationDelay: `${mi * 40}ms`, opacity: 0 }}><MemoryTile memory={m} otherBranch={!!m.family_id && m.family_id !== currentFamily?.id} onOpen={() => navigate(`/memories/${m.id}`)} /></li>
              ))}
            </ul>
            {memTotal !== null && memories.length < memTotal && (
              <div className="text-center">
                <Button variant="outline" loading={memMoreLoading} onClick={() => loadMemories(memPage + 1)}>Xem thêm kỷ niệm</Button>
              </div>
            )}
          </>
        )
      ) : loading ? (
        <div className="columns-2 md:columns-3 xl:columns-4 gap-2.5 md:gap-4" aria-busy="true">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className={`w-full mb-2.5 md:mb-4 !rounded-[14px] md:!rounded-2xl ${MASONRY_ASPECT[i % MASONRY_ASPECT.length]}`} />
          ))}
        </div>
      ) : error && photos.length === 0 ? (
        isElder ? <StateErrorElder onRetry={() => loadPage(1)} /> : <StateError title="Chưa tải được ảnh" onRetry={() => loadPage(1)} />
      ) : photos.length === 0 ? (
        isElder ? (
          <StateEmptyElder icon="image" message="Khi con cháu đăng ảnh, ảnh sẽ hiện ở đây." />
        ) : (
          <StateEmpty icon="image" title="Chưa có ảnh nào" message="Đăng tấm đầu tiên nhé: bữa cơm gia đình, ảnh cũ ngày xưa, chuyến đi hay một góc nhà quen thuộc." actionLabel="Tải ảnh lên" onAction={addMemory} />
        )
      ) : (
        <div className="space-y-8">
          {groups.map((g, gi) => (
            <section key={`${g.month}-${gi}`} aria-label={monthTitle(g.month)} className="space-y-4 animate-fade-in" style={{ animationDelay: `${gi * 80}ms`, opacity: 0 }}>
              <div className="flex items-baseline gap-3">
                <h2 className={`font-display font-extrabold text-ink ${isElder ? 'text-[28px]' : 'text-xl'}`}>{monthTitle(g.month)}</h2>
                <span className={`font-bold text-ink-soft ${isElder ? 'text-2xl' : 'text-sm'}`}>{g.items.length} ảnh</span>
              </div>
              {/* Masonry: 2 cột < 768 · 3 cột 768–1279 · 4 cột ≥ 1280 */}
              <div className="columns-2 md:columns-3 xl:columns-4 gap-2.5 md:gap-4">
                {g.items.map(({ photo, index }) => (
                  <button
                    key={photo.id}
                    onClick={() => setOpenIndex(index)}
                    aria-label={`Xem ảnh ${photo.memory_title || ''}`.trim()}
                    className={`block w-full mb-2.5 md:mb-4 break-inside-avoid overflow-hidden rounded-[14px] md:rounded-2xl bg-primary-light hover:brightness-95 transition-all duration-200 hover:scale-[1.02] hover:shadow-md animate-scale-in ${MASONRY_ASPECT[index % MASONRY_ASPECT.length]}`}
                    style={{ animationDelay: `${(index % 8) * 35}ms`, opacity: 0 }}
                  >
                    <img src={photo.thumbnail_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </section>
          ))}

          <div ref={sentinelRef} className="h-4" aria-hidden />
          {loadingMore && <p className={`text-center font-bold text-ink-soft ${isElder ? 'text-2xl' : 'text-sm'}`}>Đang tải thêm…</p>}
          {error && <div className="text-center"><Button size={isElder ? 'lg' : 'sm'} variant="outline" onClick={() => loadPage(page + 1)}>Thử tải thêm lần nữa</Button></div>}
          {!hasMore && photos.length > PHOTO_PAGE && <p className={`text-center text-ink-soft ${isElder ? 'text-2xl' : 'text-xs'}`}>Đã hết ảnh</p>}
        </div>
      )}

      {/* Xem ảnh to */}
      {current && createPortal(
        <div className="fixed inset-0 z-[200] bg-black/90 flex flex-col" role="dialog" aria-modal="true" aria-label="Xem ảnh">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
            <div className="min-w-0">
              <p className={`font-bold truncate ${isElder ? 'text-2xl' : ''}`}>{current.memory_title || 'Ảnh'}</p>
              {current.date && <p className={`${isElder ? 'text-2xl' : 'text-xs'} text-white/80`}>{dayTitle(current.date)}</p>}
            </div>
            <button onClick={() => setOpenIndex(null)} aria-label="Đóng" className={`${isElder ? 'w-16 h-16' : 'w-11 h-11'} flex-shrink-0 rounded-full bg-white/10 hover:bg-white/20 hover:scale-105 flex items-center justify-center transition-all duration-200`}>
              <Icon name="x" size={isElder ? 32 : 22} />
            </button>
          </div>
          <div className="relative flex-1 min-h-0 flex items-center justify-center px-2" onClick={() => setOpenIndex(null)}>
            <img src={current.original_url} alt={current.memory_title || ''} className="max-w-full max-h-full object-contain" onClick={e => e.stopPropagation()} />
            {openIndex! > 0 && (
              <button aria-label="Ảnh trước" onClick={e => { e.stopPropagation(); setOpenIndex(openIndex! - 1) }}
                className={`absolute left-2 top-1/2 -translate-y-1/2 ${isElder ? 'w-16 h-16' : 'w-12 h-12'} rounded-full bg-white/10 hover:bg-white/25 hover:scale-105 text-white flex items-center justify-center transition-all duration-200`}>
                <Icon name="caret-left" size={isElder ? 32 : 24} />
              </button>
            )}
            {openIndex! < photos.length - 1 && (
              <button aria-label="Ảnh sau" onClick={e => { e.stopPropagation(); setOpenIndex(openIndex! + 1) }}
                className={`absolute right-2 top-1/2 -translate-y-1/2 ${isElder ? 'w-16 h-16' : 'w-12 h-12'} rounded-full bg-white/10 hover:bg-white/25 hover:scale-105 text-white flex items-center justify-center transition-all duration-200`}>
                <Icon name="chevron-right" size={isElder ? 32 : 24} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-4">
            <Button size={isElder ? 'lg' : 'sm'} onClick={() => navigate(`/memories/${current.memory_id}`)} className={isElder ? 'min-h-[64px] !text-2xl' : ''}>
              <Icon name="images" size={isElder ? 28 : 16} /> Mở kỷ niệm
            </Button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

/** Thẻ kỷ niệm: ảnh bìa · tiêu đề · ngày · số ảnh · người đăng · tim/bình luận · chip sự kiện · nhãn nhánh. */
function MemoryTile({ memory: m, otherBranch, onOpen }: { memory: Memory; otherBranch: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group w-full h-full flex flex-col text-left bg-surface border border-border rounded-3xl overflow-hidden hover:border-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
      <LazyImage
        src={m.cover_photo_url}
        wrapperClassName="w-full h-44 flex-shrink-0"
        imgClassName="object-cover group-hover:scale-[1.03] transition-transform duration-300"
        fallback={<div className="w-full h-44 bg-primary-light flex items-center justify-center text-primary-dark"><Icon name="image" size={32} /></div>}
      >
        <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-scrim/60 text-white text-xs font-bold">{m.photo_count} ảnh</span>
      </LazyImage>
      <div className="flex-1 flex flex-col p-4 gap-2">
        <p className="text-base font-extrabold text-ink leading-snug line-clamp-2">{m.title}</p>
        <p className="text-xs text-ink-soft">{viDate(m.event_date)} · {m.created_by.name}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {m.event_title && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-light text-xs font-bold text-secondary-dark">
              <Icon name="calendar" size={14} /> {m.event_title}
            </span>
          )}
          {otherBranch && m.family_name && (
            <span className="px-2.5 py-0.5 rounded-full bg-primary-light text-xs font-bold text-primary-dark">{m.family_name}</span>
          )}
          <span className="ml-auto inline-flex items-center gap-3 text-xs font-semibold text-ink-soft">
            <span className="inline-flex items-center gap-1"><Icon name="heart" size={16} /> {m.reaction_count}</span>
            <span className="inline-flex items-center gap-1"><Icon name="chat-circle" size={16} /> {m.comment_count}</span>
          </span>
        </div>
      </div>
    </button>
  )
}
