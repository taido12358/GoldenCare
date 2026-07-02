import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, Memory } from '../../services/memoryService'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

export default function TimelinePage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({})
  const PER_PAGE = 12

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    setLoading(true)
    memoryService.getMemories(currentFamily.id, page, PER_PAGE).then(r => {
      setMemories(r.data.data.memories)
      setTotal(r.data.data.pagination.total)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, page])

  if (loading) return <PageLoader />

  return (
    <div className="page-container space-y-8 animate-fade-in">
      <PageHeader
        variant="hero"
        icon="📸"
        eyebrow="Khoảnh khắc gia đình"
        title="Dòng thời gian kỷ niệm"
        subtitle={`Gia đình bạn đã chia sẻ ${total} khoảnh khắc quý giá`}
        actions={
          <Button onClick={() => navigate('/memories/create')} size="md" className="!bg-white !text-primary hover:!bg-white hover:!brightness-100">
            <span>+</span> Tạo kỷ niệm mới
          </Button>
        }
      />

      {memories.length === 0 ? (
        <EmptyState
          icon="📸"
          title="Chưa có kỷ niệm nào"
          message="Hãy cùng nhau ghi lại những khoảnh khắc đáng nhớ của gia đình để lưu giữ mãi về sau."
          action={<Button onClick={() => navigate('/memories/create')}>Tạo kỷ niệm đầu tiên</Button>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr pb-2">
            {memories.map(m => {
              const showPhoto = m.cover_photo_url && !brokenImages[m.id]
              return (
                <Card
                  key={m.id}
                  padding="none"
                  hoverLift
                  className="overflow-hidden bg-white border border-border/60 group cursor-pointer flex flex-col"
                  onClick={() => navigate(`/memories/${m.id}`)}
                >
                  <div className="aspect-[16/10] relative overflow-hidden flex-shrink-0">
                    {showPhoto ? (
                      <img
                        src={m.cover_photo_url}
                        alt={m.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={() => setBrokenImages(prev => ({ ...prev, [m.id]: true }))}
                      />
                    ) : (
                      <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-primary-light via-warm-50 to-secondary-light/50">
                        <div className="absolute inset-0 shimmer opacity-50" />
                        <svg className="relative z-10 w-14 h-14 text-primary/25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="3" y="5" width="18" height="14" rx="3" />
                          <circle cx="9" cy="10" r="1.6" fill="currentColor" stroke="none" />
                          <path d="M3 16l5-4 4 3 4-3.5 5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="absolute top-3 right-3 z-10 text-secondary/80 text-sm animate-pulse-subtle">✨</span>
                      </div>
                    )}
                    {m.photo_count > 0 && (
                      <div className="absolute bottom-3 right-3 bg-ink/70 backdrop-blur-sm text-white text-xs font-bold px-3 py-1 rounded-full border border-white/10">
                        {m.photo_count} ảnh
                      </div>
                    )}
                  </div>
                  <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                    <h3 className="font-extrabold text-ink group-hover:text-primary transition-colors text-base truncate leading-snug">
                      {m.title}
                    </h3>
                    <div className="flex items-center justify-between text-xs font-bold text-muted pt-1 border-t border-warm-100">
                      <span>{new Date(m.event_date).toLocaleDateString('vi-VN')}</span>
                      <span className="text-ink-soft">✍️ {m.created_by.name}</span>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>

          {total > PER_PAGE && (
            <div className="flex items-center justify-center gap-4 mt-10 pb-4">
              <Button 
                variant="outline" 
                size="sm" 
                disabled={page === 1} 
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
                disabled={page >= Math.ceil(total / PER_PAGE)} 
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
