import { useEffect, useState, useRef } from 'react'
import { Link, useParams, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService, MemoryDetail, MemoryComment } from '../../services/memoryService'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { ConfirmModal } from '../../components/ConfirmModal'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { LazyImage } from '../../components/LazyImage'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { toast } from '../../store/useToastStore'
import { uploadPhotoToMemory } from '../../services/photoUpload'
import { MemoryAudioSection } from '../../components/MemoryAudioSection'
import { MemoryEditCard } from '../../components/MemoryEditCard'
import { MemoryPeopleSection } from '../../components/familyTree/MemoryPeopleSection'
import { subscriptionService } from '../../services/subscriptionService'
import { canComment, canEditMemory, canDeleteMemory, canDeletePhoto, canDeleteComment } from '../../utils/memoryPermissions'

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
  // Ảnh đang hiện trong khung lớn (dải ảnh nhỏ bên dưới chọn ảnh).
  const [activePhoto, setActivePhoto] = useState(0)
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
    // Ông bà không bao giờ thấy dung lượng (ràng buộc i) — không tải dữ liệu gói về máy ông bà.
    if (user?.role !== 'elder') subscriptionService.getCurrentSubscription(currentFamily.id)
      .then(r => {
        const s = r.data.data
        if (s.storage_limit_bytes > 0 && s.storage_used_bytes >= s.storage_limit_bytes) setStorageFull(true)
      })
      .catch(() => {})
    memoryService.getComments(currentFamily.id, id)
      .then(r => setComments(r.data.data.comments))
      .catch(() => {})
  }, [currentFamily, id, user?.role])

  // Vừa tạo kỷ niệm xong (CreateMemoryPage.tsx điều hướng tới đây với cờ justCreated) — trang chi
  // tiết mới tạo trống trơn, chưa có ảnh nào, dễ khiến người dùng tưởng đã "xong" và quên bấm nút
  // "Tải ảnh lên" riêng biệt bên dưới. Chủ động nhắc 1 lần (theo góp ý Gemini UI/UX).
  useEffect(() => {
    if ((location.state as { justCreated?: boolean } | null)?.justCreated) {
      toast.success('Đã tạo kỷ niệm! Hãy thêm ngay những bức ảnh đầu tiên.')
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
      try {
        // Nén 2 cỡ + URL ký sẵn + lưu thông tin ảnh — xem services/photoUpload.ts (dùng chung với Tạo kỷ niệm).
        const photo = await uploadPhotoToMemory(currentFamily.id, id, file)
        setMemory(prev => prev ? { ...prev, photos: [...prev.photos, photo] } : prev)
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

  if (loading) return <MemoryDetailSkeleton />
  if (!memory) return (
    <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8">
      <StateError
        title="Chưa xem được kỷ niệm này"
        message="Kỷ niệm có thể đã bị xoá hoặc bạn không có quyền xem. Bấm Thử lại, hoặc quay về Ảnh của cả nhà."
        onRetry={() => window.location.reload()}
      />
    </div>
  )

  const mayComment = canComment(user, currentFamily)
  const isElder = user?.role === 'elder'
  const big = isElder // Ông bà mở được màn này: chữ ≥ 24px, nút ≥ 64px ở các phần chính (ràng buộc ii)
  const mainPhoto = memory.photos[Math.min(activePhoto, Math.max(memory.photos.length - 1, 0))]
  const otherBranch = memory.family_id !== currentFamily?.id && !!memory.family_name
  const actionBtn = `w-full flex items-center justify-center gap-2 rounded-2xl border font-bold transition-[background-color,border-color,color] disabled:opacity-60 ${big ? 'min-h-[64px] text-2xl' : 'px-4 py-2.5 text-sm'}`

  // Thiết kế `05 · Timeline & Kỷ niệm` → "Chi tiết kỷ niệm".
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <div className="space-y-3">
        <Link to="/photos" className={`inline-flex items-center gap-1.5 font-bold text-ink-soft hover:text-ink ${big ? 'text-2xl min-h-[64px]' : 'text-sm'}`}>
          <Icon name="arrow-left" size={big ? 28 : 18} /> Quay lại Ảnh của cả nhà
        </Link>
        <h1 className="font-display text-[28px] md:text-[36px] font-extrabold text-ink leading-tight break-words animate-slide-down" style={{ animationDelay: '60ms', opacity: 0 }}>{memory.title}</h1>
        <div className={`flex flex-wrap items-center gap-2 ${big ? 'text-2xl' : 'text-sm'}`}>
          <span className="font-bold text-ink-soft">{new Date(memory.event_date).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          {memory.event_title && (
            <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-secondary-light text-secondary-dark font-bold">
              <Icon name="calendar" size={big ? 24 : 16} /> {memory.event_title}
            </span>
          )}
          {otherBranch && <span className="px-3 py-0.5 rounded-full bg-primary-light text-primary-dark font-bold">{memory.family_name}</span>}
          <span className="text-ink-soft basis-full sm:basis-auto"><span className="hidden sm:inline">· </span>Đăng bởi {memory.created_by.name}</span>
        </div>
        {memory.description && (
          <p className={`text-ink leading-relaxed max-w-3xl whitespace-pre-wrap ${big ? 'text-2xl' : 'text-lg'}`}>{memory.description}</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        {/* Cột trái: ảnh, giọng kể, bình luận */}
        <div className="space-y-5 min-w-0">
          <section aria-label="Ảnh của kỷ niệm" className="bg-surface border border-border rounded-3xl p-4 md:p-5 space-y-3 animate-scale-in" style={{ animationDelay: '100ms', opacity: 0 }}>
            {memory.photos.length === 0 ? (
              <StateEmpty
                icon="image"
                title="Chưa có ảnh nào trong kỷ niệm này"
                message="Tải lên những tấm ảnh đầu tiên để cả nhà cùng xem."
                actionLabel={storageFull ? undefined : 'Chọn ảnh tải lên'}
                onAction={storageFull ? undefined : () => fileRef.current?.click()}
                className="!border-0 !py-6"
              />
            ) : (
              <>
                <button type="button" onClick={() => setViewPhotoIdx(memory.photos.indexOf(mainPhoto))} aria-label="Xem ảnh lớn" className="block w-full">
                  <LazyImage
                    src={mainPhoto.original_url}
                    eager
                    wrapperClassName="w-full aspect-[16/10] rounded-2xl bg-ink/5"
                    imgClassName="object-contain"
                  />
                </button>
                {memory.photos.length > 1 && (
                  <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Các ảnh khác">
                    {memory.photos.map((p, idx) => (
                      <li key={p.id} className="flex-shrink-0 animate-scale-in" style={{ animationDelay: `${idx * 30}ms`, opacity: 0 }}>
                        <button
                          type="button"
                          onClick={() => setActivePhoto(idx)}
                          aria-label={`Ảnh ${idx + 1}`}
                          aria-current={p.id === mainPhoto.id ? 'true' : undefined}
                          className={`block rounded-xl overflow-hidden border-2 hover:scale-105 transition-transform duration-150 ${p.id === mainPhoto.id ? 'border-primary' : 'border-transparent hover:border-border'}`}
                        >
                          <LazyImage src={p.thumbnail_url} wrapperClassName={big ? 'w-32 h-24' : 'w-[86px] h-16 md:w-32 md:h-24'} imgClassName="object-cover" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {uploadProgress && (
              <p className={`font-semibold text-ink-soft ${big ? 'text-2xl' : 'text-xs'}`}>Đang tải {uploadProgress.current}/{uploadProgress.total} ảnh…</p>
            )}
            <input ref={fileRef} type="file" multiple accept="image/*,image/heic,image/heif,.heic,.heif" className="hidden" onChange={e => handleUpload(e.target.files)} />
          </section>

          {/* Kể chuyện: nghe lại lời kể, văn bản, ghi âm thêm (ADR-0010) */}
          <MemoryAudioSection
            memoryId={memory.id}
            audio={memory.audio ?? []}
            onChanged={() => { if (currentFamily && id) memoryService.getDetail(currentFamily.id, id).then(r => setMemory(r.data.data.memory)).catch(() => {}) }}
          />

          {/* Bình luận — ông bà chỉ ĐỌC (không có ô viết); không có bình luận nào thì ẩn cả mục với ông bà */}
          {(mayComment || comments.length > 0 || memory.comment_count > 0) && (
            <section id="comments" className="bg-surface border border-border rounded-3xl p-5 md:p-6 space-y-4 scroll-mt-24 animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
              <h2 className={`font-display font-extrabold text-ink ${big ? 'text-[28px]' : 'text-lg'}`}>Bình luận · {memory.comment_count}</h2>
              {mayComment && (
                <div className="flex items-start gap-3">
                  <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
                  <div className="flex-1 flex gap-2">
                    <input
                      value={commentText}
                      onChange={e => setCommentText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handlePostComment() }}
                      placeholder="Viết bình luận cho kỷ niệm này..."
                      aria-label="Viết bình luận"
                      className="flex-1 min-w-0 rounded-full border-2 border-border bg-surface px-4 py-2.5 text-sm text-ink focus:border-primary transition-colors"
                    />
                    <Button size="sm" onClick={handlePostComment} loading={posting} disabled={!commentText.trim()}>Gửi</Button>
                  </div>
                </div>
              )}
              {comments.length === 0 ? (
                <p className={`text-ink-soft ${big ? 'text-2xl' : 'text-sm'}`}>{mayComment ? 'Chưa có bình luận nào — hãy là người đầu tiên!' : 'Chưa có bình luận nào.'}</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((c, ci) => (
                    <li key={c.id} className="flex items-start gap-3 group animate-slide-up" style={{ animationDelay: `${ci * 30}ms`, opacity: 0 }}>
                      <Avatar src={c.user.avatar_url} name={c.user.name} size="sm" />
                      <div className="flex-1 min-w-0 bg-bg rounded-2xl px-4 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`font-bold text-ink ${big ? 'text-2xl' : 'text-sm'}`}>{c.user.name}</p>
                          <div className="flex items-center gap-2">
                            <span className={`text-ink-soft ${big ? 'text-2xl' : 'text-xs'}`}>
                              {new Date(c.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {canDeleteComment(user, currentFamily, c) && (
                              // Luôn hiện trên thiết bị cảm ứng; trên máy tính chỉ hiện khi rê/focus.
                              <button onClick={() => handleDeleteComment(c.id)} className="text-xs font-bold text-danger transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:!opacity-100">Xoá</button>
                            )}
                          </div>
                        </div>
                        <p className={`text-ink mt-0.5 whitespace-pre-wrap ${big ? 'text-2xl' : 'text-sm'}`}>{c.content}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* Cột phải: thao tác, sửa, người trong ảnh, thông tin */}
        <div className="space-y-5 min-w-0">
          <section aria-label="Thao tác" className="bg-surface border border-border rounded-3xl p-5 space-y-3">
            <button
              onClick={handleToggleHeart}
              disabled={reacting}
              className={`${actionBtn} ${memory.user_reaction === 'heart' ? 'bg-danger-light border-danger/30 text-danger' : 'bg-surface border-border text-ink hover:border-danger/40 hover:text-danger'}`}
            >
              <Icon name="heart" size={big ? 28 : 20} weight={memory.user_reaction === 'heart' ? 'fill' : 'regular'} />
              {memory.user_reaction === 'heart' ? 'Đã thả tim' : 'Thả tim'}{memory.reaction_count > 0 ? ` · ${memory.reaction_count}` : ''}
            </button>
            {(mayComment || memory.comment_count > 0) && (
              <a href="#comments" className={`${actionBtn} bg-surface border-border text-ink hover:border-primary/40 hover:text-primary-dark`}>
                <Icon name="chat-circle" size={big ? 28 : 20} /> {memory.comment_count > 0 ? `${memory.comment_count} bình luận` : 'Bình luận'}
              </a>
            )}
            {/* Gửi lời chúc từ kỷ niệm — ngữ cảnh sẵn có (tên kỷ niệm + sự kiện nếu có) */}
            <button
              onClick={() => navigate(`/greetings/send?occasion=${encodeURIComponent(memory.event_id && memory.event_title ? memory.event_title : memory.title)}`)}
              className={`${actionBtn} bg-primary-light border-primary-light text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}
            >
              <Icon name="mail-heart" size={big ? 28 : 20} /> Gửi lời chúc
            </button>
            {/* Ràng buộc (i): ông bà không bao giờ thấy nút nâng cấp / cảnh báo dung lượng. */}
            {storageFull ? (
              isElder ? null : (
                <div className="rounded-2xl bg-secondary-light px-4 py-3 space-y-2">
                  <p className="text-sm font-bold text-secondary-dark">Gia đình đã dùng hết dung lượng</p>
                  <p className="text-xs text-ink">Chỉ khoá việc tải ảnh mới — ảnh cũ vẫn còn nguyên.</p>
                  <Button variant="outline" size="sm" className="w-full" onClick={() => navigate('/subscription')}>Xem các gói</Button>
                </div>
              )
            ) : (
              <Button size={big ? 'lg' : 'md'} loading={uploading} onClick={() => fileRef.current?.click()} className={`w-full ${big ? 'min-h-[64px] !text-2xl' : ''}`}>
                <Icon name="plus" size={big ? 28 : 20} /> Tải ảnh lên
              </Button>
            )}
          </section>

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

          <section aria-label="Thông tin" className={`bg-surface border border-border rounded-3xl p-5 space-y-2 animate-slide-up ${big ? 'text-2xl' : 'text-sm'}`} style={{ animationDelay: '240ms', opacity: 0 }}>
            <h2 className={`font-display font-extrabold text-ink ${big ? 'text-[28px]' : 'text-lg'}`}>Thông tin</h2>
            <p className="text-ink-soft">{memory.photos.length} ảnh · {(memory.audio ?? []).length} lời kể</p>
            <p className="text-ink-soft">Đăng bởi <span className="font-bold text-ink">{memory.created_by.name}</span></p>
            {/* Xoá cả kỷ niệm: người tạo hoặc quản trị gia đình (không hiện cho ông bà) */}
            {canDeleteMemory(user, currentFamily, memory) && (
              <Button variant="ghost" size="sm" className="!text-danger !px-0" onClick={() => setConfirmDeleteMemory(true)}>
                <Icon name="trash" size={18} /> Xoá kỷ niệm
              </Button>
            )}
          </section>
        </div>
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
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 hover:scale-105 text-white flex items-center justify-center transition-all duration-200"
                      aria-label="Ảnh trước"
                    >
                      <Icon name="caret-left" size={20} />
                    </button>
                    <button
                      onClick={() => setViewPhotoIdx((viewPhotoIdx + 1) % total)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 hover:scale-105 text-white flex items-center justify-center transition-all duration-200"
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

/** Trạng thái "Đang tải": giữ bố cục hai cột thật, thay chữ bằng thanh xám bo 8px. */
function MemoryDetailSkeleton() {
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6" aria-busy="true" aria-label="Đang tải kỷ niệm">
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6">
        <div className="bg-surface border border-border rounded-3xl p-5 space-y-3">
          <Skeleton className="w-full aspect-[16/10] !rounded-2xl" />
          <div className="flex gap-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="w-20 h-20 !rounded-xl" />)}</div>
        </div>
        <div className="bg-surface border border-border rounded-3xl p-5 space-y-3">
          {[0, 1, 2].map(i => <Skeleton key={i} className="h-11 w-full !rounded-2xl" />)}
        </div>
      </div>
    </div>
  )
}
