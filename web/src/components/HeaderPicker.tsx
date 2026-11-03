import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal } from './Modal'
import { Button } from './Button'
import { Icon } from './Icon'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useHeaderStore } from '../store/useHeaderStore'
import { toast } from '../store/useToastStore'
import { authService } from '../services/authService'
import { memoryService, type FamilyPhoto } from '../services/memoryService'
import { putToPresignedUrl } from '../services/uploadService'
import { resizePhotoForUpload } from '../utils/imageResize'
import { HEADER_PRESETS } from '../config/headerPresets'
import { getFriendlyErrorMessage } from '../utils/errorMessage'

type Patch = { header_mode: 'default' | 'memories' | 'custom'; header_preset?: string | null; header_photo_url?: string | null }

const PAGE = 18

/** Hộp thoại đổi ảnh bìa: ảnh có sẵn · tự xoay theo ảnh gia đình · chọn/tải một ảnh riêng. Lưu ngay khi chọn. */
export function HeaderPicker() {
  const open = useHeaderStore(s => s.pickerOpen)
  const close = useHeaderStore(s => s.closePicker)
  const loadPhotos = useHeaderStore(s => s.loadPhotos)
  const { user, setUser } = useAuthStore()
  const familyId = useFamilyStore(s => s.currentFamily?.id ?? null)
  const [photos, setPhotos] = useState<FamilyPhoto[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const mode = user?.header_mode ?? 'default'

  const fetchPage = useCallback(async (p: number) => {
    if (!familyId) return
    setLoading(true)
    try {
      const res = await memoryService.getPhotos(familyId, { page: p, limit: PAGE })
      setPhotos(prev => (p === 1 ? res.data.data.photos : [...prev, ...res.data.data.photos]))
      setHasMore(res.data.data.pagination.has_more)
      setPage(p)
    } catch { /* hiện lưới trống, người dùng vẫn chọn được ảnh có sẵn */ } finally { setLoading(false) }
  }, [familyId])

  useEffect(() => { if (open) void fetchPage(1) }, [open, fetchPage])

  const save = async (patch: Patch, okMsg = 'Đã đổi ảnh bìa') => {
    setSaving(true)
    try {
      const res = await authService.updateProfile(patch)
      setUser(res.data.data.user)
      if (patch.header_mode === 'memories' && familyId) void loadPhotos(familyId)
      toast.success(okMsg)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa đổi được ảnh bìa, bạn thử lại nhé'))
    } finally { setSaving(false) }
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    setSaving(true)
    try {
      const { full } = await resizePhotoForUpload(file)
      const presigned = await memoryService.getPresignedUrl({ file_name: 'header.jpg', file_size_bytes: full.blob.size, content_type: 'image/jpeg' })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, full.blob)
      const res = await authService.updateProfile({ header_mode: 'custom', header_photo_url: public_url })
      setUser(res.data.data.user)
      toast.success('Đã đổi ảnh bìa')
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa tải được ảnh, bạn thử ảnh khác nhé'))
    } finally {
      setSaving(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const ring = (on: boolean) => `ring-4 ${on ? 'ring-primary' : 'ring-transparent hover:ring-primary/30'} transition-shadow`

  return (
    <Modal open={open} onClose={close} title="Đổi ảnh bìa" size="lg">
      <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1" aria-busy={saving}>
        <section>
          <h3 className="text-sm font-extrabold text-ink mb-2">Ảnh có sẵn</h3>
          <div className="grid grid-cols-2 gap-3">
            {HEADER_PRESETS.map((p, i) => {
              const on = mode === 'default' && (user?.header_preset ?? HEADER_PRESETS[0].key) === p.key
              return (
                <button key={p.key} type="button" disabled={saving} onClick={() => save({ header_mode: 'default', header_preset: p.key })}
                  className={`relative rounded-2xl overflow-hidden aspect-[16/6] animate-scale-in hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 ${ring(on)}`}
                  style={{ animationDelay: `${i * 50}ms`, opacity: 0 }} aria-pressed={on}>
                  <img src={p.src} alt="" className="w-full h-full object-cover" />
                  <span className="absolute left-2 bottom-2 rounded-full bg-black/45 text-white text-xs font-bold px-2.5 py-1">{p.label}</span>
                  {on && <span className="absolute right-2 top-2 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center"><Icon name="check" size={14} weight="bold" /></span>}
                </button>
              )
            })}
          </div>
        </section>

        <section>
          <h3 className="text-sm font-extrabold text-ink mb-2">Ảnh kỷ niệm của cả nhà</h3>
          <button type="button" disabled={saving || photos.length === 0} onClick={() => save({ header_mode: 'memories' }, 'Ảnh bìa sẽ tự đổi theo ảnh của cả nhà')}
            className={`w-full text-left rounded-2xl border-2 px-4 py-3 flex items-center gap-3 disabled:opacity-50 ${mode === 'memories' ? 'border-primary bg-primary-light/50' : 'border-border hover:border-primary/40'}`} aria-pressed={mode === 'memories'}>
            <span className="w-10 h-10 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="sparkle" size={20} /></span>
            <span className="flex-1">
              <span className="block text-sm font-bold text-ink">Tự đổi mỗi ngày theo ảnh cả nhà đã đăng</span>
              <span className="block text-xs text-muted">{photos.length === 0 ? 'Chưa có ảnh nào — đăng ảnh đầu tiên để dùng nhé' : 'Mỗi ngày một ảnh khác, luôn là kỷ niệm của nhà mình'}</span>
            </span>
            {mode === 'memories' && <Icon name="check" size={18} weight="bold" className="text-primary" />}
          </button>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-extrabold text-ink">Chọn một ảnh của mình</h3>
            <Button size="sm" variant="outline" loading={saving} onClick={() => fileRef.current?.click()}>
              <Icon name="plus" size={14} weight="bold" /> Tải ảnh mới
            </Button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => upload(e.target.files?.[0])} />
          </div>
          {photos.length === 0 && !loading ? (
            <p className="text-sm text-muted bg-warm-50 rounded-2xl px-4 py-5 text-center">Gia đình chưa có ảnh. Bạn có thể bấm “Tải ảnh mới” để dùng ảnh riêng.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {photos.map((ph, i) => {
                const on = mode === 'custom' && user?.header_photo_url === ph.original_url
                return (
                  <button key={ph.id} type="button" disabled={saving} onClick={() => save({ header_mode: 'custom', header_photo_url: ph.original_url })}
                    className={`relative rounded-xl overflow-hidden aspect-square animate-scale-in hover:brightness-90 transition-all duration-200 ${ring(on)}`}
                    style={{ animationDelay: `${i * 25}ms`, opacity: 0 }} aria-pressed={on} aria-label={ph.memory_title || 'Ảnh'}>
                    <img src={ph.thumbnail_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    {on && <span className="absolute right-1.5 top-1.5 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center"><Icon name="check" size={14} weight="bold" /></span>}
                  </button>
                )
              })}
            </div>
          )}
          {hasMore && (
            <div className="text-center mt-3">
              <Button size="sm" variant="ghost" loading={loading} onClick={() => fetchPage(page + 1)}>Xem thêm ảnh</Button>
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
