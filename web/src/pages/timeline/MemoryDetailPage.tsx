import { useEffect, useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, MemoryDetail, Photo } from '../../services/memoryService'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { LazyImage } from '../../components/LazyImage'
import { LIMITS } from '../../config/constants'
import { resizePhotoForUpload } from '../../utils/imageResize'

async function putToStorage(uploadUrl: string, blob: Blob): Promise<void> {
  const res = await fetch(uploadUrl, { method: 'PUT', body: blob, headers: { 'Content-Type': 'image/jpeg' } })
  if (!res.ok) throw new Error(`Tải ảnh lên thất bại (HTTP ${res.status})`)
}

export default function MemoryDetailPage() {
  const { id } = useParams<{ id: string }>()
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

        // Nén thành 2 cỡ (thumbnail cho lưới, full cho xem chi tiết) trước khi upload —
        // tránh phục vụ ảnh gốc cho mọi kích thước hiển thị (chậm, tốn băng thông).
        const { thumbnail, full } = await resizePhotoForUpload(file)
        const baseName = file.name.replace(/\.[^.]+$/, '')

        const [thumbPre, fullPre] = await Promise.all([
          memoryService.getPresignedUrl({ family_id: currentFamily.id, file_name: `${baseName}_thumb.jpg`, file_size_bytes: thumbnail.blob.size, content_type: 'image/jpeg' }),
          memoryService.getPresignedUrl({ family_id: currentFamily.id, file_name: `${baseName}_full.jpg`, file_size_bytes: full.blob.size, content_type: 'image/jpeg' }),
        ])
        const { upload_url: thumbUploadUrl, public_url: thumbPublicUrl } = thumbPre.data.data
        const { upload_url: fullUploadUrl, public_url: fullPublicUrl } = fullPre.data.data

        await Promise.all([
          putToStorage(thumbUploadUrl, thumbnail.blob),
          putToStorage(fullUploadUrl, full.blob),
        ])

        const res = await memoryService.savePhotoMetadata(currentFamily.id, id, {
          original_url: fullPublicUrl,
          thumbnail_url: thumbPublicUrl,
          file_size_bytes: thumbnail.blob.size + full.blob.size,
        })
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
  if (!memory) return (
    <div className="page-container animate-fade-in">
      <PageHeader icon="📷" title="Không tìm thấy kỷ niệm" subtitle="Kỷ niệm có thể đã bị xoá hoặc bạn không có quyền xem." backTo="/memories" backLabel="Quay lại Dòng thời gian" />
    </div>
  )

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Memory hero */}
      <PageHeader
        variant="hero"
        icon="📷"
        eyebrow={`📅 ${new Date(memory.event_date).toLocaleDateString('vi-VN')} • ✍️ ${memory.created_by.name}`}
        title={memory.title}
        backTo="/memories"
        backLabel="Quay lại Dòng thời gian"
      />

      {memory.description && (
        <p className="text-base text-ink-soft leading-relaxed border-l-4 border-primary/40 pl-4 py-2 italic bg-wood-soft rounded-r-2xl border-y border-r border-border/50 shadow-card">
          {memory.description}
        </p>
      )}

      {/* Upload and Title */}
      <div className="flex items-center justify-between pt-2">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <span>📸</span> Thư viện ảnh <span className="text-sm font-semibold text-muted bg-warm-100 px-2.5 py-0.5 rounded-full">{memory.photos.length}</span>
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
            <span>+</span> Tải ảnh lên
          </Button>
          <input 
            ref={fileRef} 
            type="file" 
            multiple 
            accept="image/*" 
            className="hidden" 
            onChange={e => handleUpload(e.target.files)} 
          />
        </div>
      </div>

      {/* Photo grid */}
      {memory.photos.length === 0 ? (
        <EmptyState
          icon="📷"
          title="Chưa có bức ảnh nào trong kỷ niệm này"
          message="Hãy tải lên những bức ảnh đầu tiên để cùng chia sẻ."
          action={<Button size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>Chọn ảnh tải lên</Button>}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {memory.photos.map(p => (
            <LazyImage
              key={p.id}
              src={p.thumbnail_url}
              wrapperClassName="aspect-square rounded-2xl cursor-pointer hover:shadow-md border border-border/40 hover:border-primary/20 group transition-all duration-300 hover:-translate-y-0.5"
              imgClassName="object-cover group-hover:scale-105 transition-transform duration-300"
              onClick={() => setViewPhoto(p)}
            />
          ))}
        </div>
      )}

      {/* Lightbox / Preview Modal */}
      <Modal open={!!viewPhoto} onClose={() => setViewPhoto(null)} size="lg" title="Chi tiết hình ảnh">
        {viewPhoto && (
          <div className="space-y-5">
            <div className="overflow-hidden rounded-2xl border border-border bg-ink h-[60vh]">
              <LazyImage
                src={viewPhoto.original_url}
                eager
                wrapperClassName="w-full h-full"
                imgClassName="object-contain"
              />
            </div>
            <div className="flex items-center justify-between text-sm font-bold text-muted border-t border-border pt-4">
              <span className="flex items-center gap-1.5">
                🧑 Tải lên bởi <span className="text-ink-soft">{viewPhoto.uploaded_by.name}</span>
              </span>
              <Button 
                variant="danger" 
                size="sm" 
                onClick={() => handleDelete(viewPhoto.id)}
              >
                Xóa ảnh
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
