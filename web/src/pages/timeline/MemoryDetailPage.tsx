import { useEffect, useState, useRef } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, MemoryDetail, MemoryComment } from '../../services/memoryService'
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
import { canComment, canEditMemory, canDeleteMemory, canDeletePhoto, canDeleteComment, isElderActor } from '../../utils/memoryPermissions'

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
  const [showAudioRecorder, setShowAudioRecorder] = useState(false)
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
      toast.error('Không thể xoá bình luận. Có thể bạn không còn quyền, hãy tải lại trang.')
      // Đã xoá lạc quan khỏi danh sách → tải lại để khớp thực tế
      memoryService.getComments(currentFamily.id, id).then(r => { setComments(r.data.data.comments); setMemory(prev => prev ? { ...prev, comment_count: r.data.data.comments.length } : prev) }).catch(() => {})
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
        const { thumbnail, full, outputType, outputExt } = await resizePhotoForUpload(file)
        const baseName = file.name.replace(/\.[^.]+$/, '')

        const [thumbPre, fullPre] = await Promise.all([
          memoryService.getPresignedUrl({ family_id: currentFamily.id, file_name: `${baseName}_thumb${outputExt}`, file_size_bytes: thumbnail.blob.size, content_type: outputType }),
          memoryService.getPresignedUrl({ family_id: currentFamily.id, file_name: `${baseName}_full${outputExt}`, file_size_bytes: full.blob.size, content_type: outputType }),
        ])
        const { upload_url: thumbUploadUrl, public_url: thumbPublicUrl } = thumbPre.data.data
        const { upload_url: fullUploadUrl, public_url: fullPublicUrl } = fullPre.data.data

        await Promise.all([
          putToStorage(thumbUploadUrl, thumbnail.blob, outputType),
          putToStorage(fullUploadUrl, full.blob, outputType),
        ])

        const res = await memoryService.savePhotoMetadata(currentFamily.id, id, {
          original_url: fullPublicUrl,
          thumbnail_url: thumbPublicUrl,
          file_size_bytes: thumbnail.blob.size + full.blob.size,
        })
        setMemory(prev => prev ? { ...prev, photos: [...prev.photos, res.data.data.photo] } : prev)
        successCount++
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi không xác định'
        toast.error(`${file.name}: ${msg}`)
        failedNames.push(file.name)
      }
      doneCount++
      setUploadProgress({ current: doneCount, total: fileList.length })
    }
    setUploading(false)
    setUploadProgress(null)
    const total = files.length
    if (failedNames.length === 0) toast.success(`Đã tải lên ${successCount}/${total} ảnh.`)
    else if (successCount > 0) toast.success(`Đã tải lên ${successCount}/${total} ảnh. ${failedNames.length} ảnh không tải được.`)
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

  // Xoá cả kỷ niệm (TASK-053): người tạo hoặc quản trị gia đình; không hiện cho ông bà.
  const [confirmDeleteMemory, setConfirmDeleteMemory] = useState(false)
  const [deletingMemory, setDeletingMemory] = useState(false)
  const handleDeleteMemory = async () => {
    if (!currentFamily || !id) return
    setDeletingMemory(true)
    try {
      await memoryService.deleteMemory(currentFamily.id, id)
      toast.success('Đã xoá kỷ niệm.')
      navigate('/memories', { replace: true })
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      toast.error(status === 404 ? 'Kỷ niệm này đã bị xoá trước đó.' : status === 403 ? 'Bạn không còn quyền xoá kỷ niệm này.' : 'Không xoá được kỷ niệm. Vui lòng thử lại.')
      setConfirmDeleteMemory(false)
      if (status === 404) navigate('/memories', { replace: true })
    } finally {
      setDeletingMemory(false)
    }
  }

  if (loading) return <PageLoader />
  if (!memory) return (
    <div className="page-container animate-fade-in">
      <PageHeader icon={<Icon name="image" size={22} />} title="Không tìm thấy kỷ niệm" subtitle="Kỷ niệm có thể đã bị xoá hoặc bạn không có quyền xem." backTo="/memories" backLabel="Quay lại Dòng thời gian" />
    </div>
  )

  const mayComment = canComment(user, currentFamily)
  const hasPhotos = memory.photos.length > 0
  const hasAudio = (memory.audio ?? []).length > 0
  // Mọi thành viên không phải ông bà đều thêm ảnh/ghi âm được (khác với canEditMemory chỉ cho người tạo/admin)
  const canContribute = !!user && !!currentFamily && !isElderActor(user, currentFamily) && memory.family_id === currentFamily?.id
  const hasMissingContent = canContribute && (!hasPhotos || !hasAudio)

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
          canEdit={canEditMemory(user, currentFamily, memory)}
          onSaved={() => { if (id) memoryService.getDetail(currentFamily.id, id).then(r => setMemory(r.data.data.memory)).catch(() => {}) }}
        />
      )}

      {currentFamily && id && (
        <MemoryPeopleSection
          familyId={currentFamily.id}
          groupId={currentFamily.family_group_id}
          memoryId={id}
          canEdit={canEditMemory(user, currentFamily, memory)}
        />
      )}

      {/* Task card — chỉ hiện khi thiếu ảnh hoặc lời kể, chỉ với thành viên có thể đóng góp */}
      {hasMissingContent && (
        <div className="rounded-3xl border border-primary/20 bg-primary-light p-5 space-y-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-primary/15 flex items-center justify-center text-primary flex-shrink-0">
              <Icon name="star" size={20} />
            </span>
            <div>
              <p className="font-bold text-ink">Hoàn thiện kỷ niệm này</p>
              <p className="text-sm text-muted">Làm cho kỷ niệm sống động hơn với ảnh và lời kể</p>
            </div>
          </div>
          <div className="space-y-2">
            {!hasPhotos && (
              <button
                onClick={() => fileRef.current?.click()}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/80 hover:bg-white border border-border/60 text-left transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                  <Icon name="image" size={16} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-ink">Thêm ảnh kỷ niệm</p>
                  <p className="text-xs text-muted">Chia sẻ những khoảnh khắc của ngày hôm đó</p>
                </div>
                <Icon name="arrow-right" size={14} className="text-muted flex-shrink-0" />
              </button>
            )}
            {!hasAudio && (
              <button
                onClick={() => setShowAudioRecorder(true)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/80 hover:bg-white border border-border/60 text-left transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                  <Icon name="microphone" size={16} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-ink">Ghi lại lời kể</p>
                  <p className="text-xs text-muted">Ghi âm câu chuyện về kỷ niệm này</p>
                </div>
                <Icon name="arrow-right" size={14} className="text-muted flex-shrink-0" />
              </button>
            )}
          </div>
        </div>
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
        {(mayComment || memory.comment_count > 0) && (
          <a href="#comments" className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-border/60 bg-surface text-ink-soft font-bold text-sm hover:text-primary hover:border-primary/30 transition-colors">
            <Icon name="chat-circle" size={18} />
            {memory.comment_count > 0 ? `${memory.comment_count} bình luận` : 'Bình luận'}
          </a>
        )}
        {/* P0 #4: gửi lời chúc từ kỷ niệm — ngữ cảnh sẵn có (tên kỷ niệm + event nếu có) */}
        <button
          onClick={() => navigate(`/greetings/send?occasion=${encodeURIComponent(memory.event_id && memory.event_title ? memory.event_title : memory.title)}`)}
          className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-border/60 bg-surface text-ink-soft font-bold text-sm hover:text-primary hover:border-primary/30 transition-colors"
        >
          <Icon name="mail-heart" size={16} /> Gửi lời chúc
        </button>
      </div>

      {/* Kể chuyện: ẩn khi chưa có lời kể nào (task card bên trên nhắc người dùng); hiện lại khi click "Ghi lại lời kể" */}
      {(hasAudio || showAudioRecorder) && (
        <MemoryAudioSection
          memoryId={memory.id}
          audio={memory.audio ?? []}
          autoOpen={showAudioRecorder && !hasAudio}
          onChanged={() => {
            setShowAudioRecorder(false)
            if (currentFamily && id) memoryService.getDetail(currentFamily.id, id).then(r => setMemory(r.data.data.memory)).catch(() => {})
          }}
        />
      )}

      {/* File input luôn có để task card trigger được */}
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/*,image/heic,image/heif,.heic,.heif"
        className="hidden"
        onChange={e => handleUpload(e.target.files)}
      />

      {/* Upload progress toast */}
      {uploadProgress && (
        <p className="text-xs font-semibold text-ink-soft">Đang tải {uploadProgress.current}/{uploadProgress.total} ảnh...</p>
      )}

      {/* Photo section — ẩn khi chưa có ảnh (task card bên trên nhắc người dùng) */}
      {hasPhotos && (
        <>
          <div className="flex items-center justify-between pt-2 gap-3">
            <h2 className="text-lg font-bold text-ink flex items-center gap-2">
              <Icon name="image" size={18} className="text-primary" /> Thư viện ảnh <span className="text-sm font-semibold text-muted bg-warm-100 px-2.5 py-0.5 rounded-full">{memory.photos.length}</span>
            </h2>
            <div className="flex items-center gap-3">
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
            </div>
          </div>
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
        </>
      )}

      {/* Bình luận — ông bà chỉ ĐỌC (không có ô viết); không có bình luận nào thì ẩn cả mục với ông bà */}
      {(mayComment || comments.length > 0 || memory.comment_count > 0) && <div id="comments" className="pt-2 space-y-4 scroll-mt-6">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <Icon name="chat-circle" size={18} className="text-primary" /> Bình luận <span className="text-sm font-semibold text-muted bg-warm-100 px-2.5 py-0.5 rounded-full">{memory.comment_count}</span>
        </h2>

        {/* Bình luận chỉ dành cho Con cháu/Bố mẹ (thả tim vẫn mở cho cả 2 vai). Cùng quy tắc với server (TASK-054): ông bà theo vai trò tài khoản HOẶC vai trò gia đình. */}
        {mayComment && (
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
          <p className="text-sm text-muted italic pl-1">{mayComment ? 'Chưa có bình luận nào — hãy là người đầu tiên!' : 'Chưa có bình luận nào.'}</p>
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
                      {canDeleteComment(user, currentFamily, c) && (
                        // Luôn hiện trên thiết bị cảm ứng (không có rê chuột); trên máy tính chỉ hiện khi rê/focus.
                        <button onClick={() => handleDeleteComment(c.id)} className="text-xs font-bold text-danger transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:!opacity-100">Xoá</button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-ink-soft mt-0.5 whitespace-pre-wrap">{c.content}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>}

      {/* Xoá cả kỷ niệm: người tạo hoặc quản trị gia đình (không hiện cho ông bà) */}
      {canDeleteMemory(user, currentFamily, memory) && (
        <div className="pt-6 border-t border-border/60 flex justify-end">
          <Button variant="danger" size="sm" onClick={() => setConfirmDeleteMemory(true)}><Icon name="trash" size={15} /> Xoá kỷ niệm</Button>
        </div>
      )}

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
                {canDeletePhoto(user, currentFamily, memory, viewPhoto) && (
                  <Button variant="danger" size="sm" onClick={() => setPendingDeletePhotoId(viewPhoto.id)}>Xóa ảnh</Button>
                )}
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

      <ConfirmModal
        open={confirmDeleteMemory}
        title="Xoá kỷ niệm"
        message={`Xoá “${memory.title}”? Sẽ mất ${memory.photos.length} ảnh, ${(memory.audio ?? []).length} lời kể và ${memory.comment_count} bình luận. Không thể hoàn tác.${memory.created_by.id !== user?.id ? ` Kỷ niệm này do ${memory.created_by.name ?? 'người khác'} tạo, họ sẽ được báo.` : ''}`}
        confirmLabel="Xoá kỷ niệm"
        danger
        loading={deletingMemory}
        onConfirm={handleDeleteMemory}
        onCancel={() => setConfirmDeleteMemory(false)}
      />
    </div>
  )
}
