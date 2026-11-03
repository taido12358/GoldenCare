import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { yearInReviewService, YearInReview } from '../../services/yearInReviewService'
import { Avatar } from '../../components/Avatar'
import { LazyImage } from '../../components/LazyImage'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { Icon, IconName } from '../../components/Icon'

interface StatTileProps { icon: IconName; label: string; value: string; tone?: string; iconCls?: string }

function StatTile({ icon, label, value, tone = 'bg-primary-light', iconCls = 'text-primary-dark' }: StatTileProps) {
  return (
    <div className="bg-surface border border-border rounded-3xl p-5 space-y-2">
      <span className={`inline-flex h-10 w-12 items-center justify-center rounded-2xl ${tone}`}><Icon name={icon} size={24} className={iconCls} /></span>
      <p className="font-display text-[28px] font-extrabold text-ink leading-none">{value}</p>
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
    </div>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

export default function YearInReviewPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [year, setYear] = useState(CURRENT_YEAR)
  const [review, setReview] = useState<YearInReview | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  // requestSeqRef ngăn race condition khi đổi năm nhanh: mỗi request lấy seq riêng,
  // response cũ bị discard nếu seq < current. Nút ‹/› cũng disabled khi loading.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    setFailed(false)
    yearInReviewService.get(currentFamily.id, year)
      .then(r => { if (seq === requestSeqRef.current) setReview(r.data.data) })
      .catch(() => { if (seq === requestSeqRef.current) { setReview(null); setFailed(true) } })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, year, retry])

  const isEmpty = review && review.total_memories === 0

  // Thiết kế `05 · Timeline & Kỷ niệm` → "Năm nhìn lại".
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col md:flex-row md:items-center gap-5 animate-fade-in">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold uppercase tracking-[0.1em]">Golden Memories</p>
          <h1 className="mt-1 font-display text-[28px] md:text-[36px] font-extrabold leading-tight">Năm nhìn lại {year}</h1>
          <p className="mt-1 text-base text-white/90">Những khoảnh khắc cả gia đình đã cùng nhau trải qua.</p>
        </div>
        <div className="self-start md:self-auto flex items-center gap-1 rounded-3xl bg-white/20 p-1" aria-label="Chọn năm">
          <button onClick={() => setYear(y => y - 1)} disabled={year <= 2020 || loading} aria-label="Năm trước" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 hover:scale-105 disabled:opacity-50 transition-all duration-200">
            <Icon name="caret-left" size={22} />
          </button>
          <span className="px-2 font-display text-xl font-extrabold">{year}</span>
          <button onClick={() => setYear(y => Math.min(CURRENT_YEAR, y + 1))} disabled={year >= CURRENT_YEAR || loading} aria-label="Năm sau" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 hover:scale-105 disabled:opacity-50 transition-all duration-200">
            <Icon name="chevron-right" size={22} />
          </button>
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="bg-surface border border-border rounded-3xl p-5 space-y-2"><Skeleton className="h-10 w-12" /><Skeleton className="h-7 w-16" /><Skeleton className="h-4 w-24" /></div>
          ))}
        </div>
      ) : failed ? (
        <StateError title="Chưa tải được năm nhìn lại" onRetry={() => setRetry(r => r + 1)} />
      ) : !review || isEmpty ? (
        <StateEmpty
          icon="calendar"
          title={`Chưa có kỷ niệm nào trong năm ${year}`}
          message="Tạo kỷ niệm đầu tiên của năm để năm sau có điều để nhìn lại nhé."
          actionLabel="Thêm kỷ niệm"
          onAction={() => navigate('/calendar/add?tab=memory')}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {([
              { icon: 'camera'     as const, label: 'Kỷ niệm đã lưu', value: String(review.total_memories), tone: undefined, iconCls: undefined },
              { icon: 'images'     as const, label: 'Bức ảnh đã chụp', value: String(review.total_photos), tone: 'bg-warm-100', iconCls: 'text-primary-dark' },
              { icon: 'mail-heart' as const, label: 'Lời chúc đã gửi', value: String(review.total_greetings), tone: 'bg-danger-light', iconCls: 'text-danger' },
              { icon: 'calendar'   as const, label: 'Ngày lễ, ngày giỗ', value: String(review.total_family_events), tone: 'bg-sage-light', iconCls: 'text-sage' },
            ] as const).map((t, i) => (
              <div key={t.label} className="animate-scale-in" style={{ animationDelay: `${80 + i * 55}ms`, opacity: 0 }}>
                <StatTile icon={t.icon} label={t.label} value={t.value} tone={t.tone} iconCls={t.iconCls ?? undefined} />
              </div>
            ))}
          </div>

          {review.top_contributor && (
            <div className="flex items-center gap-4 rounded-3xl bg-secondary-light border border-secondary/30 p-5">
              <Avatar src={review.top_contributor.avatar_url} name={review.top_contributor.name} size="lg" />
              <div>
                <p className="font-display font-bold text-secondary-dark text-lg inline-flex items-center gap-2"><Icon name="trophy" size={18} /> {review.top_contributor.name ?? 'Thành viên'}</p>
                <p className="text-sm text-secondary-dark">Người lưu giữ nhiều kỷ niệm nhất năm {year} — {review.top_contributor.memory_count} kỷ niệm</p>
              </div>
            </div>
          )}

          {review.highlights.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-extrabold text-ink">Kỷ niệm nổi bật</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {review.highlights.map((h, i) => (
                  <button
                    key={h.id}
                    onClick={() => navigate(`/memories/${h.id}`)}
                    className="group text-left animate-scale-in hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                    style={{ animationDelay: `${i * 45}ms`, opacity: 0 }}
                  >
                    <LazyImage
                      src={h.cover_photo_url}
                      wrapperClassName="aspect-square rounded-3xl shadow-card border border-border/40"
                      imgClassName="object-cover group-hover:scale-105 transition-transform duration-300"
                      fallback={<div className="w-full h-full rounded-3xl bg-secondary-light flex items-center justify-center"><Icon name="camera" size={28} className="text-secondary-dark" /></div>}
                    />
                    <p className="mt-2 text-sm font-bold text-ink truncate group-hover:text-primary transition-colors">{h.title}</p>
                    <p className="text-xs text-muted">{new Date(h.event_date).toLocaleDateString('vi-VN')} · {h.photo_count} ảnh</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
