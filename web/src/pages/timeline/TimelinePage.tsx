import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, Memory, MemorySort } from '../../services/memoryService'
import { useAuthStore } from '../../store/useAuthStore'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { PageLoader } from '../../components/Spinner'
import { familyTreeService } from '../../services/familyTreeService'
import { familyService } from '../../services/familyService'
import { EmptyState } from '../../components/EmptyState'
import { LazyImage } from '../../components/LazyImage'
import { OnThisDayCard } from '../../components/OnThisDayCard'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { StateEmptyElder } from '../../components/StateBlocks'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

/** Minh hoạ tối giản khi kỷ niệm chưa có ảnh bìa hoặc ảnh lỗi/không tải được. */
function CoverPlaceholder() {
  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-primary-light via-warm-50 to-secondary-light/50">
      <div className="absolute inset-0 shimmer opacity-50" />
      <svg className="relative z-10 w-14 h-14 text-primary/25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <circle cx="9" cy="10" r="1.6" fill="currentColor" stroke="none" />
        <path d="M3 16l5-4 4 3 4-3.5 5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <Icon name="sparkle" size={16} className="absolute top-3 right-3 z-10 text-secondary/80 animate-pulse-subtle" />
    </div>
  )
}

export default function TimelinePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(true)
  const [creatingMemory, setCreatingMemory] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [sort, setSort] = useState<MemorySort>('newest')
  // Lọc theo tháng ('' = tất cả, dạng 'YYYY-MM') — server đã hỗ trợ sẵn param `month` (dùng cho
  // CalendarPage từ lâu), chỉ chưa có UI ở Timeline. Với gia đình có hàng trăm kỷ niệm tích luỹ
  // qua nhiều năm, lọc nhanh theo tháng/năm đỡ phải bấm "Sau" nhiều lần mới tìm lại được kỷ niệm cũ
  // (góp ý Gemini UI/UX).
  const [month, setMonth] = useState(() => searchParams.get('month') ?? '')
  // Lọc theo người trên cây (TASK-046): /memories?person=<id>
  const personFilter = searchParams.get('person') ?? ''
  // Lọc theo người đăng (Hồ sơ thành viên → "Xem tất cả kỷ niệm do … đăng"): /memories?uploader=<userId>
  const uploaderFilter = personFilter ? '' : (searchParams.get('uploader') ?? '')
  const familyMembers = useFamilyStore(s => s.members)
  const [personName, setPersonName] = useState('')
  const PER_PAGE = 12
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — trước đây nút "Trước/Sau"
  // chỉ disable theo biên trang, không theo `loading`, nên bấm liên tục lúc trang trước
  // chưa tải xong bắn nhiều request chồng nhau; nếu mạng trả về không đúng thứ tự gửi đi,
  // trang hiển thị cuối cùng có thể sai.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    memoryService.getMemories(currentFamily.id, page, PER_PAGE, month || undefined, sort, personFilter || undefined, uploaderFilter || undefined).then(r => {
      if (seq !== requestSeqRef.current) return
      setMemories(r.data.data.memories)
      setTotal(r.data.data.pagination.total)
    // Bug thật: trước đây lỗi bị nuốt mà không xoá memories/total cũ — đổi trang/tháng/sắp xếp rồi
    // request đó lỗi mạng sẽ để nguyên danh sách của lựa chọn TRƯỚC hiển thị, trông như đang khớp
    // với lựa chọn mới vừa chọn.
    }).catch(() => {
      if (seq !== requestSeqRef.current) return
      setMemories([])
      setTotal(0)
    }).finally(() => {
      if (seq === requestSeqRef.current) setLoading(false)
    })
  }, [currentFamily, page, sort, month, personFilter, uploaderFilter])

  useEffect(() => {
    setPersonName('')
    if (uploaderFilter && currentFamily) {
      const cached = familyMembers.find(m => m.user_id === uploaderFilter)
      if (cached) { setPersonName(cached.name); return }
      familyService.getMembers(currentFamily.id).then(r => setPersonName(r.data.data.members.find(m => m.user_id === uploaderFilter)?.name ?? '')).catch(() => {})
      return
    }
    if (!personFilter || !currentFamily?.family_group_id) return
    familyTreeService.getPerson(currentFamily.family_group_id, personFilter).then(r => setPersonName(r.data.data.display_name)).catch(() => {})
  }, [personFilter, uploaderFilter, familyMembers, currentFamily])

  // Đổi cách sắp xếp → quay về trang 1 để không lệch phân trang.
  const changeSort = (next: MemorySort) => {
    if (next === sort) return
    setPage(1)
    setSort(next)
  }

  const changeMonth = (next: string) => {
    if (next === month) return
    setPage(1)
    setMonth(next)
  }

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

  // Thả tim trực tiếp từ thẻ timeline — không cần mở trang chi tiết kỷ niệm
  const handleToggleHeart = async (e: React.MouseEvent, memory: Memory) => {
    e.stopPropagation() // không navigate vào memory detail
    if (!currentFamily || user?.role === 'elder') return
    const wasReacted = memory.user_reaction === 'heart'
    // Cập nhật lạc quan — revert nếu API lỗi
    setMemories(prev => prev.map(m =>
      m.id !== memory.id ? m : {
        ...m,
        user_reaction: wasReacted ? null : 'heart',
        reaction_count: m.reaction_count + (wasReacted ? -1 : 1),
      }
    ))
    try {
      await memoryService.toggleReaction(currentFamily.id, memory.id, 'heart')
    } catch {
      setMemories(prev => prev.map(m =>
        m.id !== memory.id ? m : {
          ...m,
          user_reaction: memory.user_reaction,
          reaction_count: memory.reaction_count,
        }
      ))
    }
  }

  if (loading) return <PageLoader />

  // Ông bà vào đây từ nút "Xem ảnh" ở Gia phả (thiết kế "Gia phả — Ông bà"): chữ ≥ 24px, nút ≥ 64px, không lọc/sắp xếp (ràng buộc ii).
  if (user?.role === 'elder') {
    const pages = Math.max(1, Math.ceil(total / PER_PAGE))
    const navBtn = 'min-h-[64px] px-6 rounded-3xl bg-surface border-2 border-primary text-primary-dark text-2xl font-extrabold disabled:opacity-40'
    return (
      <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8 md:py-11 space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-[36px] md:text-[44px] font-extrabold text-ink leading-tight break-words">Ảnh của {personName || 'người thân'}</h1>
          <p className="text-2xl text-ink-soft">{total > 0 ? `${total} kỷ niệm có mặt người này` : 'Chưa có kỷ niệm nào có mặt người này'}</p>
        </div>
        {memories.length === 0 ? (
          <StateEmptyElder icon="image" title="Chưa có ảnh nào" message="Khi con cháu gắn tên người này vào ảnh kỷ niệm, ảnh sẽ hiện ở đây." actionLabel="Về gia phả" onAction={() => navigate('/family-tree')} />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {memories.map(m => (
              <li key={m.id}>
                <button type="button" onClick={() => navigate(`/memories/${m.id}`)} className="w-full text-left bg-surface border border-border rounded-5xl overflow-hidden">
                  <span className="block aspect-[4/3] bg-warm-100">
                    {m.cover_photo_url ? <img src={m.cover_photo_url} alt="" className="w-full h-full object-cover" loading="lazy" /> : <span className="w-full h-full flex items-center justify-center text-ink-soft"><Icon name="image" size={40} /></span>}
                  </span>
                  <span className="block px-5 py-4 text-2xl font-bold text-ink">{m.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3">
            <button type="button" className={navBtn} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trang trước</button>
            <span className="text-2xl text-ink-soft">{page}/{pages}</span>
            <button type="button" className={navBtn} disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Trang sau</button>
          </div>
        )}
      </div>
    )
  }

  // Thiết kế `05 · Timeline & Kỷ niệm` → "Dòng thời gian — lọc theo người" (đường vào duy nhất: /memories?person=).
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col md:flex-row md:items-center gap-5 animate-fade-in">
        {(personFilter || uploaderFilter) && <Avatar name={personName || '?'} size="xl" className="ring-4 ring-white/40 flex-shrink-0" />}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold uppercase tracking-[0.1em]">{personFilter ? 'Dòng thời gian của' : uploaderFilter ? 'Kỷ niệm do' : 'Khoảnh khắc gia đình'}</p>
          <h1 className="mt-1 font-display text-[28px] md:text-[36px] font-extrabold leading-tight break-words">
            {personFilter || uploaderFilter ? personName || 'Người thân' : 'Dòng thời gian kỷ niệm'}
          </h1>
          <p className="mt-1 text-base text-white/90">{personFilter ? `${total} kỷ niệm có mặt người này` : uploaderFilter ? `đã đăng ${total} kỷ niệm` : `${total} kỷ niệm của gia đình`}</p>
        </div>
        <div className="self-start md:self-auto flex flex-wrap gap-2">
          {personFilter || uploaderFilter ? (
            <button type="button" onClick={() => navigate('/photos')} className="px-5 py-2.5 rounded-full bg-surface text-sm font-bold text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Bỏ lọc</button>
          ) : (
            <button type="button" onClick={quickAddMemory} disabled={creatingMemory} className="px-5 py-2.5 rounded-full bg-surface text-sm font-bold text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none">Tạo kỷ niệm mới</button>
          )}
          <button type="button" onClick={() => navigate('/memories/year-review')} className="px-5 py-2.5 rounded-full border-2 border-white/60 text-sm font-bold hover:bg-white/15 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Năm nhìn lại</button>
        </div>
      </section>

      {currentFamily && <OnThisDayCard familyId={currentFamily.id} />}

      {memories.length === 0 && !month ? (
        <EmptyState
          icon={<Icon name="image" size={36} />}
          title="Chưa có kỷ niệm nào"
          message="Hãy cùng nhau ghi lại những khoảnh khắc đáng nhớ của gia đình để lưu giữ mãi về sau."
          action={<Button loading={creatingMemory} onClick={quickAddMemory}>Tạo kỷ niệm đầu tiên</Button>}
        />
      ) : (
        <>
          {/* Lọc theo tháng + sắp xếp theo thời gian.
              Trước đây input type="month" nằm chung 1 hàng flex-wrap với nhãn "Sắp xếp:" + 2 nút —
              trên màn hình 390px, ô chọn tháng gốc của trình duyệt bị bóp lại rất nhỏ, hiển thị vỡ
              (QA mobile). Tách 2 hàng riêng (xếp dọc trên mobile) + cho ô chọn tháng đủ chiều rộng
              tối thiểu để trình duyệt vẽ đúng, không bị bóp. */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="month"
                value={month}
                onChange={e => changeMonth(e.target.value)}
                aria-label="Lọc kỷ niệm theo tháng"
                className="w-full sm:w-auto min-w-[168px] px-3.5 py-2 rounded-xl text-sm font-bold text-ink-soft bg-warm-50 border border-border/60 cursor-pointer"
              />
              {month && (
                <button type="button" onClick={() => changeMonth('')} className="text-sm font-bold text-primary hover:text-primary-dark transition-colors">
                  Xem tất cả
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-ink-soft">Sắp xếp:</span>
              <div className="flex gap-1 p-1 bg-warm-50 rounded-2xl border border-border/60">
                <button
                  type="button"
                  onClick={() => changeSort('newest')}
                  className={`px-4 py-2 rounded-xl text-sm font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] ${sort === 'newest' ? 'bg-surface text-primary shadow-sm' : 'text-ink-faint hover:text-ink-soft'}`}
                >
                  Mới nhất
                </button>
                <button
                  type="button"
                  onClick={() => changeSort('oldest')}
                  className={`px-4 py-2 rounded-xl text-sm font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] ${sort === 'oldest' ? 'bg-surface text-primary shadow-sm' : 'text-ink-faint hover:text-ink-soft'}`}
                >
                  Cũ nhất
                </button>
              </div>
            </div>
          </div>

          {memories.length === 0 ? (
            <EmptyState
              icon={<Icon name="image" size={36} />}
              title="Không có kỷ niệm nào trong tháng này"
              message="Thử chọn tháng khác hoặc xem lại toàn bộ dòng thời gian."
              action={<Button onClick={() => changeMonth('')}>Xem tất cả</Button>}
            />
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr pb-2 stagger-list">
            {memories.map((m, i) => (
              <Card
                key={m.id}
                padding="none"
                hoverLift
                className="!rounded-3xl overflow-hidden bg-surface border border-border/60 group cursor-pointer flex flex-col animate-scale-in"
                style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}
                onClick={() => navigate(`/memories/${m.id}`)}
              >
                <LazyImage
                  src={m.cover_photo_url}
                  alt={m.title}
                  eager={i < 3} // 3 thẻ đầu nằm trong màn hình đầu tiên — tải ngay, không chờ lazy
                  wrapperClassName="overflow-hidden aspect-[16/10] flex-shrink-0"
                  imgClassName="object-cover group-hover:scale-105 transition-transform duration-500"
                  fallback={<CoverPlaceholder />}
                >
                  {m.photo_count > 0 && (
                    <div className="absolute bottom-3 right-3 z-10 bg-scrim/70 backdrop-blur-sm text-white text-xs font-bold px-3 py-1 rounded-full border border-white/10">
                      {m.photo_count} ảnh
                    </div>
                  )}
                </LazyImage>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="font-extrabold text-ink group-hover:text-primary transition-colors text-base truncate leading-snug">
                      {m.title}
                    </h3>
                    {m.family_id !== currentFamily?.id && m.family_name && (
                      <Badge color="gray">{m.family_name}</Badge>
                    )}
                  </div>
                  {m.event_title && user?.role !== 'elder' && (
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); navigate(m.event_id ? `/calendar/event/${m.event_id}` : '/calendar') }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-secondary-light text-secondary-dark text-xs font-bold hover:brightness-95 transition-all w-fit"
                    >
                      <Icon name="calendar" size={11} /> {m.event_title}
                    </button>
                  )}
                  <div className="flex items-center justify-between text-xs font-bold text-muted pt-1 border-t border-warm-100">
                    <span>{new Date(m.event_date).toLocaleDateString('vi-VN')}</span>
                    <div className="flex items-center gap-3">
                      {/* Nút thả tim trực tiếp trên card — ông bà chỉ xem không tương tác */}
                      {user?.role !== 'elder' && (
                        <button
                          type="button"
                          onClick={e => handleToggleHeart(e, m)}
                          className={`inline-flex items-center gap-1 transition-colors ${m.user_reaction === 'heart' ? 'text-danger' : 'text-ink-soft hover:text-danger'}`}
                          aria-label={m.user_reaction === 'heart' ? 'Bỏ tim' : 'Thả tim'}
                        >
                          <Icon name="heart" size={13} weight={m.user_reaction === 'heart' ? 'fill' : 'regular'} />
                          {m.reaction_count > 0 && <span>{m.reaction_count}</span>}
                        </button>
                      )}
                      {m.comment_count > 0 && (
                        <span className="inline-flex items-center gap-1 text-ink-soft">
                          <Icon name="chat-circle" size={12} />{m.comment_count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          )}

          {total > PER_PAGE && (
            <div className="flex items-center justify-center gap-4 mt-10 pb-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1 || loading}
                onClick={() => setPage(p => p - 1)}
              >
                Trước
              </Button>
              <span className="text-sm font-bold text-ink-soft">
                Trang {page} / {Math.ceil(total / PER_PAGE)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= Math.ceil(total / PER_PAGE) || loading}
                onClick={() => setPage(p => p + 1)}
              >
                Sau
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
