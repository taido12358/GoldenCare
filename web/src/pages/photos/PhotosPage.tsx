import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, FamilyPhoto } from '../../services/memoryService'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { PageLoader } from '../../components/Spinner'
import { Icon } from '../../components/Icon'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'
import { toast } from '../../store/useToastStore'

const PAGE_SIZE = 36

const WINDOW_H = 300
const CARD_W = 200
// Mỗi nửa track phải rộng hơn container lớn nhất (~1024px) để translateX(-50%)
// không bao giờ để lộ khoảng trắng.
const MIN_HALF_PX = 2400

function PhotoMarquee({ photos }: { photos: FamilyPhoto[] }) {
  // Lặp ảnh cho đến khi 1 nửa track đủ rộng
  let half = [...photos]
  while (half.length * CARD_W < MIN_HALF_PX) half = [...half, ...photos]
  const allItems = [...half, ...half]

  const duration = Math.max(28, Math.round(half.length * CARD_W / 55))

  return (
    <div
      className="relative overflow-hidden -mx-4 sm:mx-0 sm:rounded-2xl"
      style={{ height: WINDOW_H, background: 'white' }}
      aria-hidden="true"
    >
      {/* Ảnh được mask ngược theo PNG: chỉ hiện qua vùng trong suốt (ô mở giữa),
          che hoàn toàn ở vùng đục (khung gỗ) và vùng nền trong suốt bên ngoài.
          mask-composite:exclude = full-white XOR PNG-alpha → đảo ngược alpha PNG.
          -webkit-mask-composite:source-out cho Safari (cùng hiệu ứng, tên khác). */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          maskImage: 'linear-gradient(white, white), url(/window-frame.png)',
          maskSize: '100% 100%',
          maskRepeat: 'no-repeat',
          maskComposite: 'exclude',
          WebkitMaskImage: 'linear-gradient(white, white), url(/window-frame.png)',
          WebkitMaskSize: '100% 100%',
          WebkitMaskRepeat: 'no-repeat',
          WebkitMaskComposite: 'source-out',
        } as React.CSSProperties}
      >
        <div
          className="photos-marquee-track"
          style={{ '--marquee-duration': `${duration}s`, height: '100%', alignItems: 'stretch' } as React.CSSProperties}
        >
          {allItems.map((photo, i) => (
            <div key={`${photo.id}-${i}`} style={{ width: CARD_W, flexShrink: 0 }}>
              <img src={photo.thumbnail_url} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
          ))}
        </div>
      </div>
      {/* Khung cửa sổ hiển thị đè lên — objectFit:fill co giãn đều nên khớp chính xác với mask */}
      <img
        src="/window-frame.png"
        alt=""
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', zIndex: 10, pointerEvents: 'none', userSelect: 'none' }}
      />
    </div>
  )
}

const monthKey = (p: FamilyPhoto) => (p.date ?? '').slice(0, 7) || 'khong-ro'
const monthTitle = (mk: string) => (mk === 'khong-ro' ? 'Chưa rõ ngày' : `Tháng ${Number(mk.slice(5, 7))} · ${mk.slice(0, 4)}`)
const dayTitle = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}` }

/**
 * "Ảnh": mọi ảnh của cả nhà, mới nhất trước, nhóm theo tháng. Bấm ảnh để xem to, nhảy tới ngày đó trên Lịch
 * hoặc mở kỷ niệm (bình luận, ghi âm). Cuộn xuống là tự tải thêm.
 */
export default function PhotosPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  // Trang đầu được đệm: quay lại tab Ảnh là có ảnh ngay, làm mới ngầm ở nền (xem utils/pageCache.ts).
  const cacheKey = `photos:first:${currentFamily?.id ?? ''}`
  const first = cacheGet<{ photos: FamilyPhoto[]; hasMore: boolean }>(cacheKey)
  const [photos, setPhotos] = useState<FamilyPhoto[]>(first?.photos ?? [])
  const [page, setPage] = useState(first ? 1 : 0)
  const [hasMore, setHasMore] = useState(first?.hasMore ?? true)
  const [loading, setLoading] = useState(!first)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [creatingMemory, setCreatingMemory] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const busyRef = useRef(false)

  const loadPage = useCallback(async (p: number) => {
    if (!currentFamily || busyRef.current) return
    busyRef.current = true
    const key = `photos:first:${currentFamily.id}`
    const cached = p === 1 ? cacheGet<{ photos: FamilyPhoto[]; hasMore: boolean }>(key) : undefined
    if (p === 1) setLoading(!cached); else setLoadingMore(true)
    setError('')
    try {
      const res = await memoryService.getPhotos(currentFamily.id, { page: p, limit: PAGE_SIZE })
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

  const quickAddMemory = async () => {
    if (!currentFamily || creatingMemory) return
    setCreatingMemory(true)
    try {
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      const res = await memoryService.createMemory(currentFamily.id, {
        title: `Ảnh ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
        event_date: date,
        visibility_scope: 'family',
      })
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo, vui lòng thử lại.'))
      setCreatingMemory(false)
    }
  }

  useEffect(() => {
    // Có bản đệm thì giữ nguyên ảnh đang hiện, chỉ làm mới trang đầu ngầm.
    if (!currentFamily || !cacheGet(`photos:first:${currentFamily.id}`)) { setPhotos([]); setPage(0); setHasMore(true) }
    void loadPage(1)
  }, [loadPage, currentFamily])

  // Tự tải trang kế khi cuộn gần cuối
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore || loading || error) return
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !busyRef.current) void loadPage(page + 1)
    }, { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, loading, error, page, loadPage])

  const groups = useMemo(() => {
    const out: { month: string; days: { day: string; items: { photo: FamilyPhoto; index: number }[] }[] }[] = []
    photos.forEach((photo, index) => {
      const mk = monthKey(photo)
      const dk = photo.date ?? 'khong-ro'
      let g = out[out.length - 1]
      if (!g || g.month !== mk) { g = { month: mk, days: [] }; out.push(g) }
      let d = g.days[g.days.length - 1]
      if (!d || d.day !== dk) { d = { day: dk, items: [] }; g.days.push(d) }
      d.items.push({ photo, index })
    })
    return out
  }, [photos])

  const current = openIndex !== null ? photos[openIndex] : null

  // Phím tắt trong khung xem ảnh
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

  return (
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        icon={<Icon name="images" size={26} />}
        title="Ảnh của cả nhà"
        subtitle="Mọi khoảnh khắc đã đăng, xếp theo ngày"
        actions={
          <Button size="sm" loading={creatingMemory} onClick={quickAddMemory} className="!bg-white !text-primary hover:!bg-white hover:!brightness-100">
            <Icon name="plus" size={14} weight="bold" /> Đăng ảnh
          </Button>
        }
      />

      {photos.length >= 4 && <PhotoMarquee photos={photos} />}

      {loading ? (
        <PageLoader />
      ) : error && photos.length === 0 ? (
        <EmptyState icon={<Icon name="warning" size={36} />} title="Chưa tải được ảnh" message={error} action={<Button size="sm" onClick={() => loadPage(1)}>Thử lại</Button>} />
      ) : photos.length === 0 ? (
        <EmptyState
          icon={<Icon name="camera" size={36} />}
          title="Chưa có ảnh nào"
          message="Đăng tấm đầu tiên nhé: bữa cơm gia đình, ảnh cũ ngày xưa, chuyến đi hay một góc nhà quen thuộc."
          action={<Button loading={creatingMemory} onClick={quickAddMemory}><Icon name="plus" size={14} weight="bold" /> Đăng ảnh đầu tiên</Button>}
        />
      ) : (
        <div className="space-y-8">
          {groups.map((g, gi) => (
            <section key={`${g.month}-${gi}`} aria-label={monthTitle(g.month)} className="space-y-4">
              <h2 className="text-lg font-extrabold text-ink sticky top-0 bg-bg/90 backdrop-blur py-2 z-[5]">{monthTitle(g.month)}</h2>
              {g.days.map((d, di) => (
                <div key={`${d.day}-${di}`} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-ink-soft">{d.day === 'khong-ro' ? 'Chưa rõ ngày' : dayTitle(d.day)}</p>
                    {d.day !== 'khong-ro' && (
                      <button onClick={() => navigate(`/calendar?date=${d.day}`)} className="text-xs font-bold text-primary hover:text-primary-dark px-1 py-1 inline-flex items-center gap-1">
                        <Icon name="calendar" size={12} /> Xem trên lịch
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1.5 sm:gap-2">
                    {d.items.map(({ photo, index }) => (
                      <button key={photo.id} onClick={() => setOpenIndex(index)}
                        aria-label={`Xem ảnh ${photo.memory_title || ''}`.trim()}
                        className="relative aspect-square rounded-xl overflow-hidden bg-primary-light hover:brightness-95 active:scale-[0.98] transition-[filter,transform]">
                        <img src={photo.thumbnail_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}

          <div ref={sentinelRef} className="h-4" aria-hidden />
          {loadingMore && <p className="text-center text-sm font-medium text-muted">Đang tải thêm…</p>}
          {error && <div className="text-center"><Button size="sm" variant="outline" onClick={() => loadPage(page + 1)}>Thử tải thêm lần nữa</Button></div>}
          {!hasMore && photos.length > PAGE_SIZE && <p className="text-center text-xs font-medium text-ink-faint">Đã hết ảnh</p>}
        </div>
      )}

      {/* Xem ảnh to */}
      {current && createPortal(
        <div className="fixed inset-0 z-[200] bg-black/90 flex flex-col" role="dialog" aria-modal="true" aria-label="Xem ảnh">
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="font-bold truncate">{current.memory_title || 'Ảnh'}</p>
              {current.date && <p className="text-xs text-white/70">{dayTitle(current.date)}</p>}
            </div>
            <button onClick={() => setOpenIndex(null)} aria-label="Đóng" className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
              <Icon name="x" size={22} />
            </button>
          </div>
          <div className="relative flex-1 min-h-0 flex items-center justify-center px-2" onClick={() => setOpenIndex(null)}>
            <img src={current.original_url} alt={current.memory_title || ''} className="max-w-full max-h-full object-contain" onClick={e => e.stopPropagation()} />
            {openIndex! > 0 && (
              <button aria-label="Ảnh trước" onClick={e => { e.stopPropagation(); setOpenIndex(openIndex! - 1) }}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white text-2xl flex items-center justify-center">‹</button>
            )}
            {openIndex! < photos.length - 1 && (
              <button aria-label="Ảnh sau" onClick={e => { e.stopPropagation(); setOpenIndex(openIndex! + 1) }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white text-2xl flex items-center justify-center">›</button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-4">
            <Button size="sm" onClick={() => navigate(`/memories/${current.memory_id}`)}><Icon name="images" size={14} /> Mở kỷ niệm</Button>
            {current.date && (
              <Button size="sm" variant="outline" onClick={() => navigate(`/calendar?date=${current.date}`)} className="!bg-white/10 !border-white/40 !text-white hover:!bg-white/20">
                <Icon name="calendar" size={14} /> Xem ngày này trên lịch
              </Button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
