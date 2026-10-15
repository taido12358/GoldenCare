import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { yearInReviewService, YearInReview } from '../../services/yearInReviewService'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/Card'
import { Avatar } from '../../components/Avatar'
import { LazyImage } from '../../components/LazyImage'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Icon, IconName } from '../../components/Icon'

interface StatTileProps { icon: IconName; label: string; value: string; tone?: string; iconCls?: string }

function StatTile({ icon, label, value, tone = 'bg-secondary-light', iconCls = 'text-secondary-dark' }: StatTileProps) {
  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl ${tone} flex items-center justify-center flex-shrink-0`}><Icon name={icon} size={24} className={iconCls} /></div>
      <div className="min-w-0">
        <p className="font-display text-2xl font-bold text-ink leading-tight">{value}</p>
        <p className="text-xs font-semibold text-muted mt-0.5 truncate">{label}</p>
      </div>
    </Card>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

export default function YearInReviewPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [year, setYear] = useState(CURRENT_YEAR)
  const [review, setReview] = useState<YearInReview | null>(null)
  const [loading, setLoading] = useState(true)
  // Bug thật (cùng lớp lỗi đã sửa nhiều lần trong session này): nút ‹/› đổi năm nằm trong
  // PageHeader.actions, render KHÔNG PHỤ THUỘC `loading` nên vẫn bấm được khi request trước chưa
  // xong. Bấm liên tục (vd 2024→2025→2026) bắn nhiều request chồng nhau; nếu phản hồi của năm
  // TRƯỚC (2025) về sau phản hồi của năm hiện tại (2026) — hoàn toàn có thể xảy ra do mạng —
  // trang hiện tiêu đề "Năm nhìn lại 2026" nhưng số liệu/highlight lại là của năm 2025.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    yearInReviewService.get(currentFamily.id, year)
      .then(r => { if (seq === requestSeqRef.current) setReview(r.data.data) })
      .catch(() => { if (seq === requestSeqRef.current) setReview(null) })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, year])

  const isEmpty = review && review.total_memories === 0

  return (
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        tone="gold"
        icon={<Icon name="confetti" size={22} />}
        eyebrow="Golden Memories"
        title={`Năm nhìn lại ${year}`}
        subtitle="Tổng hợp những khoảnh khắc cả gia đình đã cùng nhau trải qua"
        backTo="/memories"
        backLabel="Quay lại Dòng thời gian"
        actions={
          <div className="flex items-center gap-1 bg-white/15 rounded-2xl p-1">
            <button
              onClick={() => setYear(y => y - 1)}
              className="px-3 py-1.5 rounded-xl text-white font-bold hover:bg-white/20 transition-colors disabled:opacity-50"
              disabled={year <= 2020 || loading}
            >
              ‹
            </button>
            <span className="px-2 font-display font-bold text-white">{year}</span>
            <button
              onClick={() => setYear(y => Math.min(CURRENT_YEAR, y + 1))}
              className="px-3 py-1.5 rounded-xl text-white font-bold hover:bg-white/20 transition-colors disabled:opacity-50"
              disabled={year >= CURRENT_YEAR || loading}
            >
              ›
            </button>
          </div>
        }
      />

      {loading ? (
        <PageLoader />
      ) : !review || isEmpty ? (
        <EmptyState
          icon={<Icon name="calendar" size={36} className="text-primary" />}
          title={`Chưa có kỷ niệm nào trong năm ${year}`}
          message="Hãy tạo kỷ niệm đầu tiên của năm để năm sau có gì đó để nhìn lại nhé!"
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile icon="camera" label="Kỷ niệm đã lưu" value={String(review.total_memories)} />
            <StatTile icon="images" label="Bức ảnh đã chụp" value={String(review.total_photos)} tone="bg-primary-light" iconCls="text-primary" />
            <StatTile icon="mail-heart" label="Lời chúc đã gửi" value={String(review.total_greetings)} tone="bg-danger-light" iconCls="text-danger" />
            <StatTile icon="calendar" label="Ngày lễ, ngày giỗ" value={String(review.total_family_events)} tone="bg-sage-light" iconCls="text-sage" />
          </div>

          {review.top_contributor && (
            <Card padding="md" className="flex items-center gap-4 bg-secondary-light/40 border border-secondary/20">
              <Avatar src={review.top_contributor.avatar_url} name={review.top_contributor.name} size="lg" />
              <div>
                <p className="font-display font-bold text-secondary-dark text-lg inline-flex items-center gap-2"><Icon name="trophy" size={18} /> {review.top_contributor.name ?? 'Thành viên'}</p>
                <p className="text-sm text-ink-soft">Người lưu giữ nhiều kỷ niệm nhất năm {year} — {review.top_contributor.memory_count} kỷ niệm</p>
              </div>
            </Card>
          )}

          {review.highlights.length > 0 && (
            <div className="space-y-3">
              <h2 className="section-title">
                <Icon name="sparkle" size={18} /> Kỷ niệm nổi bật
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {review.highlights.map(h => (
                  <button
                    key={h.id}
                    onClick={() => navigate(`/memories/${h.id}`)}
                    className="group text-left"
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
