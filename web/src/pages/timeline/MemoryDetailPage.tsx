import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, MemoryDetail, Photo } from '../../services/memoryService'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { PageLoader } from '../../components/Spinner'
import { LIMITS } from '../../config/constants'

export default function MemoryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [memory, setMemory] = useState<MemoryDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [viewPhoto, setViewPhoto] = useState<Photo | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!currentFamily || !id) { setLoading(false); return }
    memoryService.getDetail(currentFamily.id, id)
      .then(r => setMemory(r.data.data.memory))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [currentFamily, id])

  const handleUpload = async (files: FileList | null) => {
    if (!files || !currentFamily || !id || !memory) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        if (file.size > LIMITS.maxPhotoSizeMb * 1024 * 1024) { alert(`${file.name} vượt quá ${LIMITS.maxPhotoSizeMb}MB`); continue }
        const presigned = await memoryService.getPresignedUrl({ family_id: currentFamily.id, file_name: file.name, file_size_bytes: file.size, content_type: file.type })
        const { upload_url, public_url } = presigned.data.data
        await fetch(upload_url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
        const res = await memoryService.savePhotoMetadata(currentFamily.id, id, { original_url: public_url, thumbnail_url: public_url, file_size_bytes: file.size })
        setMemory(prev => prev ? { ...prev, photos: [...prev.photos, res.data.data.photo] } : prev)
      }
    } catch { alert('Tải lên thất bại') }
    finally { setUploading(false) }
  }

  const handleDelete = async (photoId: string) => {
    if (!currentFamily || !id || !confirm('Xoá ảnh này?')) return
    await memoryService.deletePhoto(currentFamily.id, id, photoId)
    setMemory(prev => prev ? { ...prev, photos: prev.photos.filter(p => p.id !== photoId) } : prev)
    setViewPhoto(null)
  }

  if (loading) return <PageLoader />
  if (!memory) return <div className="page-container"><p className="text-muted">Không tìm thấy kỷ niệm.</p></div>

  return (
    <div className="page-container">
      <button onClick={() => navigate('/memories')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6 transition-colors">← Quay lại</button>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">{memory.title}</h1>
        <p className="text-sm text-muted mt-1">{new Date(memory.event_date).toLocaleDateString('vi-VN')} · {memory.created_by.name}</p>
        {memory.description && <p className="text-sm text-ink-soft mt-3 leading-relaxed">{memory.description}</p>}
      </div>

      {/* Upload */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-ink">{memory.photos.length} ảnh</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
            + Thêm ảnh
          </Button>
          <input ref={fileRef} type="file" multiple accept="image/*" className="hidden" onChange={e => handleUpload(e.target.files)} />
        </div>
      </div>

      {/* Photo grid */}
      {memory.photos.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-2xl border border-border">
          <div className="text-4xl mb-3">📷</div>
          <p className="text-muted">Chưa có ảnh. Thêm ảnh để lưu giữ kỷ niệm!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {memory.photos.map(p => (
            <div key={p.id} className="aspect-square rounded-xl overflow-hidden cursor-pointer hover:opacity-90 transition-opacity" onClick={() => setViewPhoto(p)}>
              <img src={p.thumbnail_url} alt="" className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      <Modal open={!!viewPhoto} onClose={() => setViewPhoto(null)} size="lg" title="Xem ảnh">
        {viewPhoto && (
          <div className="flex flex-col gap-4">
            <img src={viewPhoto.original_url} alt="" className="w-full rounded-xl object-contain max-h-[60vh]" />
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Upload bởi {viewPhoto.uploaded_by.name}</span>
              <Button variant="danger" size="sm" onClick={() => handleDelete(viewPhoto.id)}>Xoá ảnh</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
