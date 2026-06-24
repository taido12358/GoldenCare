import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, Memory } from '../../services/memoryService'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { PageLoader } from '../../components/Spinner'

export default function TimelinePage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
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
    <div className="page-container">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-ink">Dòng thời gian</h1>
          <p className="text-sm text-muted mt-0.5">{total} kỷ niệm</p>
        </div>
        <Button onClick={() => navigate('/memories/create')} size="sm">
          + Tạo kỷ niệm
        </Button>
      </div>

      {memories.length === 0 ? (
        <Card className="text-center py-12">
          <div className="text-5xl mb-4">📸</div>
          <p className="font-medium text-ink mb-1">Chưa có kỷ niệm nào</p>
          <p className="text-sm text-muted mb-5">Hãy bắt đầu lưu giữ những khoảnh khắc đáng nhớ</p>
          <Button onClick={() => navigate('/memories/create')}>Tạo kỷ niệm đầu tiên</Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {memories.map(m => (
              <Card key={m.id} padding="none" className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate(`/memories/${m.id}`)}>
                <div className="aspect-video bg-bg relative overflow-hidden">
                  {m.cover_photo_url ? (
                    <img src={m.cover_photo_url} alt={m.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl text-muted">📷</div>
                  )}
                  {m.photo_count > 0 && (
                    <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                      {m.photo_count} ảnh
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="font-medium text-ink truncate">{m.title}</p>
                  <p className="text-xs text-muted mt-0.5">{new Date(m.event_date).toLocaleDateString('vi-VN')} · {m.created_by.name}</p>
                </div>
              </Card>
            ))}
          </div>

          {total > PER_PAGE && (
            <div className="flex justify-center gap-2 mt-6">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
              <span className="self-center text-sm text-muted">Trang {page} / {Math.ceil(total / PER_PAGE)}</span>
              <Button variant="outline" size="sm" disabled={page >= Math.ceil(total / PER_PAGE)} onClick={() => setPage(p => p + 1)}>Sau</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
