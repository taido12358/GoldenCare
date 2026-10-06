import { useEffect, useState, useRef } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, MemoryDetail, MemoryComment, Photo } from '../../services/memoryService'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { Modal } from '../../components/Modal'
import { ConfirmModal } from '../../components/ConfirmModal'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { LazyImage } from '../../components/LazyImage'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { toast } from '../../store/useToastStore'
import { LIMITS } from '../../config/constants'
import { resizePhotoForUpload } from '../../utils/imageResize'
import { putToPresignedUrl as putToStorage } from '../../services/uploadService'
import { MemoryAudioSection } from '../../components/MemoryAudioSection'
import { MemoryEditCard } from '../../components/MemoryEditCard'
import { MemoryPeopleSection } from '../../components/familyTree/MemoryPeopleSection'
import { subscriptionService } from '../../services/subscriptionService'

export default function MemoryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [memory, setMemory] = useState<MemoryDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [storageFull, setStorageFull] = useState(false)
  const [viewPhotoIdx, setViewPhotoIdx] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  // Trước đây chỉ có spinner boolean, không cho biết đang tải ảnh nào/còn bao nhiêu — với nhiều
  // ảnh cùng lúc, người dùng không rõ "đang xảy ra chuyện gì" khi upload lâu (đặc biệt mạng chậm).
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null)
  const [comments, setComments] = useState<MemoryComment[]>([])
  const [commentText, setCommentText] = useState('')
  const [posting, setPosting] = useState(false)
  const [reacting, setReacting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!currentFamily || !id) { setLoading(false); return }
    memoryService.getDetail(currentFamily.id, id)
      .then(r => setMemory(r.data.data.memory))
      .catch(() => {})
      .finally(() => setLoading(false))
    subscriptionService.getCurrentSubscription(currentFamily.id)
      .then(r => {
        const s = r.data.data
        if (s.storage_limit_bytes > 0 && s.storage_used_bytes >= s.storage_limit_bytes) setStorageFull(true)
      })
      .catch(() => {})
    memoryService.getComments(currentFamily.id, id)
      .then(r => setComments(r.data.data.comments))
      .catch(() => {})
  }, [currentFamily, id])

  // Vừa tạo kỷ niệm xong (CreateMemoryPage.tsx điều hướng tới đây với cờ justCreated) — trang chi
  // tiết mới tạo trống trơn, chưa có ảnh nào, dễ khiến người dùng tưởng đã "xong" và quên bấm nút
  // "Tải ảnh lên" riêng biệt bên dưới. Chủ động nhắc 1 lần (theo góp ý Gemini UI/UX).
  useEffect(() => {
    if ((location.state as { justCreated?: boolean } | null)?.justCreated) {
      toast.success('Đã tạo kỷ niệm! Hãy thêm ngay những bức ảnh đầu tiên 📸')
    }
  }, [location.state])

  // Điều hướng ảnh bằng phím mũi tên + Escape khi lightbox đang mở
  useEffect(() => {
    if (viewPhotoIdx === null || !memory) return
    const total = memory.photos.length
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setViewPhotoIdx(i => (i !== null ? (i - 1 + total) % total : null))
      else if (e.key === 'ArrowRight') setViewPhotoIdx(i => (i !== null ? (i + 1) % total : null))
      else if (e.key === 'Escape') setViewPhotoIdx(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewPhotoIdx, memory])

  const handleToggleHeart = async () => {
    if (!currentFamily || !id || !memory || reacting) return
    setReacting(true)
    const wasReacted = memory.user_reaction === 'heart'
    // Optimistic update — server vẫn là nguồn sự thật cuối cùng, chỉ tránh cảm giác trễ khi bấm.
    setMemory(prev => prev ? {
      ...prev,
      user_reaction: wasReacted ? null : 'heart',
      reaction_count: prev.reaction_count + (wasReacted ? -1 : 1),
    } : prev)
    try {
      const res = await memoryService.toggleReaction(currentFamily.id, id, 'heart')
      setMemory(prev => prev ? {
        ...prev,
        user_reaction: res.data.data.user_reaction as MemoryDetail['user_reaction'],
        reaction_count: res.data.data.reaction_count,
      } : prev)
    } catch {
      toast.error('Không thể thả cảm xúc. Vui lòng thử lại.')
      setMemory(prev => prev ? { ...prev, user_reaction: wasReacted ? 'heart' : null, reaction_count: memory.reaction_count } : prev)
    } finally {
      setReacting(false)
    }
  }

  const handlePostComment = async () => {
    if (!currentFamily || !id || !commentText.trim() || posting) return
    setPosting(true)
    try {
      const res = await memoryService.addComment(currentFamily.id, id, commentText.trim())
      setComments(prev => [...prev, res.data.data.comment])
      setMemory(prev => prev ? { ...prev, comment_count: prev.comment_count + 1 } : prev)
      setCommentText('')
    } catch {
      toast.error('Không thể gửi bình luận. Vui lòng thử lại.')
    } finally {
      setPosting(false)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    if (!currentFamily || !id) return
    setComments(prev => prev.filter(c => c.id !== commentId))
    setMemory(prev => prev ? { ...prev, comment_count: Math.max(0, prev.comment_count - 1) } : prev)
    try {
      await memoryService.deleteComment(currentFamily.id, id, commentId)
    } catch {
      toast.error('Không thể xoá bình luận.')
    }
  }

  // Bug thật (cùng lớp lỗi với SendGreetingPage.tsx): trước đây for...of await tuần tự từng ảnh
  // trong CHUNG 1 try/catch ngoài vòng lặp — 1 ảnh lỗi (vd timeout mạng) làm throw, dừng hẳn vòng
  // lặp, các ảnh sau KHÔNG BAO GIỜ được thử, chỉ hiện 1 toast lỗi chung không nói rõ ảnh nào đã lên/
  // chưa lên. Chọn lại nguyên các file cũ để thử lại làm ảnh đã lên thành công bị tải lên trùng lần
  // nữa (không có logic dedupe). Đưa try/catch vào bên trong vòng lặp — mỗi ảnh xử lý độc lập, 1 ảnh
  // lỗi không chặn ảnh khác — rồi hiện 1 toast tổng kết rõ ràng.
  const handleUpload = async (files: FileList | null) => {
    if (!files || !currentFamily || !id || !memory) return
    setUploading(true)
    let successCount = 0
    const failedNames: string[] = []
    const fileList = Array.from(files)
    let doneCount = 0
    setUploadProgress({ current: 0, total: fileList.length })
    for (const file of fileList) {
      if (file.size > LIMITS.maxPhotoSizeMb * 1024 * 1024) { toast.error(`${file.name} vượt quá ${LIMITS.maxPhotoSizeMb}MB`); failedNames.push(file.name); doneCount++; setUploadProgress({ current: doneCount, total: fileList.length }); continue }
      try {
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
        successCount++
      } catch {
        failedNames.push(file.name)
      }
      doneCount++
      setUploadProgress({ current: doneCount, total: fileList.length })
    }
    setUploading(false)
    setUploadProgress(null)
    const total = files.length
    if (failedNames.length === 0) toast.success(`Đã tải lên ${successCount}/${total} ảnh.`)
    else toast.error(`Đã tải lên ${successCount}/${total} ảnh. ${failedNames.length} ảnh lỗi: ${failedNames.join(', ')}`)
  }

  // Bug thật: trước đây dùng `confirm()` gốc trình duyệt — không đồng bộ giao diện với mọi xác nhận
  // xoá khác trong app (đều dùng `ConfirmModal`, xem FamilyGroupPage.tsx/ElderCarePage.tsx...), và
  // dialog gốc trình duyệt chặn hoàn toàn tương tác cho tới khi người dùng tự đóng — phát hiện khi
  // test tay qua Chrome, dialog `confirm()` làm trình duyệt không phản hồi được thao tác tự động
  // nào khác nữa. Đổi sang `ConfirmModal` như mọi hành động xoá khác trong app.
  const [pendingDeletePhotoId, setPendingDeletePhotoId] = useState<string | null>(null)
  const [deletingPhoto, setDeletingPhoto] = useState(false)
  const handleDelete = async () => {
    if (!currentFamily || !id || !pendingDeletePhotoId) return
    setDeletingPhoto(true)
    try {
      await memoryService.deletePhoto(currentFamily.id, id, pendingDeletePhotoId)
      setMemory(prev => prev ? { ...prev, photos: prev.photos.filter(p => p.id !== pendingDeletePhotoId) } : prev)
      setViewPhotoIdx(null)
      setPendingDeletePhotoId(null)
    } catch {
      toast.error('Không thể xoá ảnh. Vui lòng thử lại.')
    } finally {
      setDeletingPhoto(false)
    }
  }

  if (loading) return <PageLoader />
  if (!memory) return (
    <div className="page-container animate-fade-in">
      <PageHeader icon={<Icon name="image" size={22} />} title="Không tìm thấy kỷ niệm" subtitle="Kỷ niệm có thể đã bị xoá hoặc bạn không có quyền xem." backTo="/memories" backLabel="Quay lại Dòng thời gian" />
    </div>
  )

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Memory hero */}
      <PageHeader
        variant="hero"
        icon={<Icon name="image" size={22} />}
        eyebrow={<span className="inline-flex items-center gap-1.5"><Icon name="calendar" size={14} /> {new Date(memory.event_date).toLocaleDateString('vi-VN')} <span className="mx-0.5">•</span> <Icon name="edit" size={14} /> {memory.created_by.name}</span>}
        title={memory.title}
        backTo="/memories"
        backLabel="Quay lại Dòng thời gian"
      />

      {memory.family_id !== currentFamily?.id && memory.family_name && (
        <Badge color="gray">{memory.family_name}</Badge>
      )}

      {memory.description && (
        <p className="text-base text-ink-soft leading-relaxed border-l-4 border-primary/40 pl-4 py-2 italic bg-surface rounded-r-2xl border-y border-r border-border/50 shadow-card">
          {memory.description}
        </p>
      )}

      {currentFamily && memory.family_id === currentFamily.id && (
        <MemoryEditCard
          familyId={currentFamily.id}
          memory={memory}
          canEdit={memory.created_by.id === user?.id || currentFamily.my_role === 'admin'}
          onSaved={() => { if (id) memoryService.getDetail(currentFamily.id, id).then(r => setMemory(r.data.data.memory)).catch(() => {}) }}
        />
      )}

      {currentFamily && id && (
        <MemoryPeopleSection
          familyId={currentFamily.id}
          groupId={currentFamily.family_group_id}
          memoryId={id}
          canEdit={memory.family_id === currentFamily.id && (memory.created_by.id === user?.id || currentFamily.my_role === 'admin')}
        />
      )}

      {/* Thả cảm xúc + số bình luận + gửi lời chúc */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={handleToggleHeart}
          disabled={reacting}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border font-bold text-sm transition-[transform,border-color,background-color,color,opacity] active:scale-95 disabled:opacity-60 ${
            memory.user_reaction === 'heart'
              ? 'bg-danger-light border-danger/30 text-danger'
              : 'bg-surface border-border/60 text-ink-soft hover:border-danger/30 hover:text-danger'
          }`}
        >
          <Icon name="heart" size={18} weight={memory.user_reaction === 'heart' ? 'fill' : 'regular'} />
          {memory.reaction_count > 0 ? memory.reaction_count : 'Thả tim'}
        </button>
        <a href="#comments" className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-border/60 bg-surface text-ink-soft font-bold text-sm hover:text-primary hover:border-primary/30 transition-colors">
          <Icon name="chat-circle" size={18} />
          {memory.comment_count > 0 ? `${memory.comment_count} bình luận` : 'Bình luận'}
        </a>
        {/* P0 #4: gửi lời chúc từ kỷ niệm — ngữ cảnh sẵn có (tên kỷ niệm + event nếu có) */}
        <button
          onClick={() => navigate(`/greetings/send?occasion=${encodeURIComponent(memory.event_id && memory.event_title ? memory.event_title : memory.title)}`)}
          className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-border/60 bg-surface text-ink-soft font-bold text-sm hover:text-primary hover:border-primary/30 transition-colors"
        >
          💌 Gửi lời chúc
        </button>
      </div>

      {/* Kể chuyện: nghe lại lời kể, văn bản, ghi âm thêm (ADR-0010) */}
      <MemoryAudioSection
        memoryId={memory.id}
        audio={memory.audio ?? []}
        onChanged={() => { if (currentFamily && id) memoryService.getDetail(currentFamily.id, id).then(r => setMemory(r.data.data.memory)).catch(() => {}) }}
      />

      {/* Upload and Title */}
      <div className="flex items-center justify-between pt-2 gap-3">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <Icon name="image" size={18} className="text-primary" /> Thư viện ảnh <span className="text-sm font-semibold text-muted bg-warm-100 px-2.5 py-0.5 rounded-full">{memory.photos.length}</span>
        </h2>
        <div className="flex items-center gap-3">
          {uploadProgress && (
            <p className="text-xs font-semibold text-ink-soft whitespace-nowrap">Đang tải {uploadProgress.current}/{uploadProgress.total} ảnh...</p>
          )}
          {storageFull ? (
            <button
              className="text-xs font-semibold text-danger border border-danger/30 bg-danger-light rounded-xl px-3 py-1.5"
              onClick={() => navigate('/subscription')}
            >
              Hết dung lượng — Nâng cấp
            </button>
          ) : (
            <Button variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
              <Icon name="plus" size={15} /> Tải ảnh lên
            </Button>
          )}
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
          icon={<Icon name="image" size={22} />}
          title="Chưa có bức ảnh nào trong kỷ niệm này"
          message="Hãy tải lên những bức ảnh đầu tiên để cùng chia sẻ."
          action={<Button size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>Chọn ảnh tải lên</Button>}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 stagger-list">
          {memory.photos.map((p, idx) => (
            <LazyImage
              key={p.id}
              src={p.thumbnail_url}
              wrapperClassName="aspect-square rounded-2xl cursor-pointer hover:shadow-md border border-border/40 hover:border-primary/20 group transition-[box-shadow,border-color,transform] duration-300 hover:-translate-y-0.5"
              imgClassName="object-cover group-hover:scale-105 transition-transform duration-300"
              onClick={() => setViewPhotoIdx(idx)}
            />
          ))}
        </div>
      )}

      {/* Bình luận */}
      <div id="comments" className="pt-2 space-y-4 scroll-mt-6">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <Icon name="chat-circle" size={18} className="text-primary" /> Bình luận <span className="text-sm font-semibold text-muted bg-warm-100 px-2.5 py-0.5 rounded-full">{memory.comment_count}</span>
        </h2>

        {/* Bình luận chỉ dành cho Con cháu (thả tim vẫn mở cho cả 2 vai) — khớp thiết kế ghi ở
            tasks/state/current-state.md. Backend cũng gate 403 cho elder, đây chỉ là ẩn UI. */}
        {user?.role !== 'elder' && (
          <div className="flex items-start gap-3">
            <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
            <div className="flex-1 flex gap-2">
              <input
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handlePostComment() }}
                placeholder="Viết bình luận cho kỷ niệm này..."
                className="flex-1 rounded-2xl border border-border/70 bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary/40 transition-colors"
              />
              <Button size="sm" onClick={handlePostComment} loading={posting} disabled={!commentText.trim()}>Gửi</Button>
            </div>
          </div>
        )}

        {comments.length === 0 ? (
          <p className="text-sm text-muted italic pl-1">Chưa có bình luận nào — hãy là người đầu tiên!</p>
        ) : (
          <div className="space-y-3">
            {comments.map(c => (
              <div key={c.id} className="flex items-start gap-3 group">
                <Avatar src={c.user.avatar_url} name={c.user.name} size="sm" />
                <div className="flex-1 bg-surface border border-border/50 rounded-2xl px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink">{c.user.name}</p>
                    <div className="flex items-center gap-2">
                      {/* Bỏ giây — toLocaleString('vi-VN') mặc định in cả giây, rối mắt và không
                          cần thiết (cùng fix đã áp dụng ở NotificationsPage.tsx). */}
                      <span className="text-xs text-ink-faint">
                        {new Date(c.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {c.user.id === user?.id && (
                        <button onClick={() => handleDeleteComment(c.id)} className="text-xs font-bold text-danger opacity-0 group-hover:opacity-100 transition-opacity">Xoá</button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-ink-soft mt-0.5 whitespace-pre-wrap">{c.content}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox — điều hướng ← → và Escape */}
      {viewPhotoIdx !== null && (() => {
        const viewPhoto = memory.photos[viewPhotoIdx]
        const total = memory.photos.length
        if (!viewPhoto) return null
        return (
          <Modal open onClose={() => setViewPhotoIdx(null)} size="lg" title={`Ảnh ${viewPhotoIdx + 1} / ${total}`}>
            <div className="space-y-5">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-ink h-[60vh] flex items-center justify-center">
                <LazyImage
                  src={viewPhoto.original_url}
                  eager
                  wrapperClassName="w-full h-full"
                  imgClassName="object-contain"
                />
                {total > 1 && (
                  <>
                    <button
                      onClick={() => setViewPhotoIdx((viewPhotoIdx - 1 + total) % total)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
                      aria-label="Ảnh trước"
                    >
                      <Icon name="caret-left" size={20} />
                    </button>
                    <button
                      onClick={() => setViewPhotoIdx((viewPhotoIdx + 1) % total)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
                      aria-label="Ảnh sau"
                    >
                      <Icon name="caret-left" size={20} className="rotate-180" />
                    </button>
                  </>
                )}
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-muted border-t border-border pt-4">
                <span className="flex items-center gap-1.5">
                  <Icon name="user" size={14} /> Tải lên bởi <span className="text-ink-soft">{viewPhoto.uploaded_by.name}</span>
                </span>
                <Button variant="danger" size="sm" onClick={() => setPendingDeletePhotoId(viewPhoto.id)}>Xóa ảnh</Button>
              </div>
            </div>
          </Modal>
        )
      })()}

      <ConfirmModal
        open={pendingDeletePhotoId !== null}
        title="Xoá ảnh"
        message="Xoá ảnh này khỏi kỷ niệm? Không thể hoàn tác."
        confirmLabel="Xoá ảnh"
        danger
        loading={deletingPhoto}
        onConfirm={handleDelete}
        onCancel={() => setPendingDeletePhotoId(null)}
      />
    </div>
  )
}
