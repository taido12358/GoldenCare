import { useEffect, useRef, useState } from 'react'
import { Modal } from '../Modal'
import { Button } from '../Button'
import { Input } from '../Input'
import { Avatar } from '../Avatar'
import { ImageCropModal } from '../ImageCropModal'
import { PartialDateField } from './PartialDateField'
import { familyTreeService, TreePerson } from '../../services/familyTreeService'
import { memoryService } from '../../services/memoryService'
import { putToPresignedUrl } from '../../services/uploadService'
import { buildPersonPayload, composeDisplayName, EMPTY_FORM, PersonFormState, stateFromPerson } from '../../utils/personForm'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'

interface BranchOpt { id: string; name: string }
interface PersonFormProps {
  open: boolean
  gid: string
  /** có = sửa; không = tạo mới */
  person?: TreePerson
  branches: BranchOpt[]
  /** nhánh mặc định khi tạo mới */
  defaultFamilyId?: string
  /** gia đình hiện tại — dùng để xin presigned URL tải ảnh */
  uploadFamilyId?: string
  onClose: () => void
  onSaved: (p: TreePerson) => void
}

const sel = 'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:ring-4 focus:ring-primary/10 focus:border-primary'

/** Biểu mẫu thêm/sửa một người trên cây (họ tên, giới tính, ngày sinh/mất chỉ-năm + âm lịch, nơi an táng, tiểu sử, nhánh, hiển thị). */
export function PersonForm({ open, gid, person, branches, defaultFamilyId, uploadFamilyId, onClose, onSaved }: PersonFormProps) {
  const [s, setS] = useState<PersonFormState>(EMPTY_FORM)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [avatar, setAvatar] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setErrors([]); setAvatar(person?.avatar_url ?? null)
    setS(person ? stateFromPerson(person) : { ...EMPTY_FORM, family_id: defaultFamilyId ?? '' })
  }, [open, person, defaultFamilyId])

  const upd = (patch: Partial<PersonFormState>): void => setS(prev => {
    const next = { ...prev, ...patch }
    if (!next.display_touched && ('family_name' in patch || 'given_name' in patch)) next.display_name = composeDisplayName(next.family_name, next.given_name)
    return next
  })

  const openCrop = (file: File | undefined): void => {
    if (!file || !person || !uploadFamilyId) return
    const url = URL.createObjectURL(file)
    setCropSrc(url)
    if (fileRef.current) fileRef.current.value = ''
  }

  const closeCrop = (): void => {
    if (cropSrc) URL.revokeObjectURL(cropSrc)
    setCropSrc(null)
  }

  const uploadCropped = async (blob: Blob): Promise<void> => {
    if (!person || !uploadFamilyId) return
    closeCrop()
    setUploading(true)
    try {
      const pre = await memoryService.getPresignedUrl({ family_id: uploadFamilyId, file_name: 'person.jpg', file_size_bytes: blob.size, content_type: 'image/jpeg' })
      await putToPresignedUrl(pre.data.data.upload_url, blob)
      const r = await familyTreeService.updatePerson(gid, person.id, { avatar_url: pre.data.data.public_url })
      setAvatar(r.data.data.avatar_url); onSaved(r.data.data); toast.success('Đã cập nhật ảnh')
    } catch (e) { setErrors([getFriendlyErrorMessage(e, 'Không tải được ảnh lên')]) } finally { setUploading(false) }
  }

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const built = buildPersonPayload(s, person)
    if (built.errors.length) { setErrors(built.errors); return }
    if (person && Object.keys(built.payload).length === 0) { onClose(); return }
    setBusy(true); setErrors([])
    try {
      const r = person ? await familyTreeService.updatePerson(gid, person.id, built.payload) : await familyTreeService.createPerson(gid, built.payload)
      toast.success(person ? 'Đã lưu thay đổi' : 'Đã thêm người vào cây')
      onSaved(r.data.data); onClose()
    } catch (err) { setErrors([getFriendlyErrorMessage(err, 'Không lưu được. Kiểm tra lại thông tin.')]) } finally { setBusy(false) }
  }

  return (
    <>
    <Modal open={open} onClose={onClose} title={person ? 'Sửa thông tin' : 'Thêm người vào cây'} size="lg">
      <form onSubmit={e => void submit(e)} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1 animate-scale-in" style={{ opacity: 0 }}>
        {person && uploadFamilyId && (
          <div className="flex items-center gap-3">
            <Avatar src={avatar} name={s.display_name} size="xl" />
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={e => openCrop(e.target.files?.[0])} aria-label="Chọn ảnh đại diện" />
            <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>Đổi ảnh</Button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Input label="Họ" value={s.family_name} onChange={e => upd({ family_name: e.target.value })} maxLength={60} placeholder="Nguyễn" />
          <Input label="Tên đệm và tên" value={s.given_name} onChange={e => upd({ given_name: e.target.value })} maxLength={100} placeholder="Văn An" />
        </div>
        <Input label="Tên hiển thị" value={s.display_name} onChange={e => upd({ display_name: e.target.value, display_touched: true })} maxLength={160} hint="Tự ghép từ họ + tên; sửa tay nếu muốn (vd. “Cụ Đồ Nguyễn”)." />
        <Input label="Tên gọi khác (tên húy, tự, hiệu — cách nhau bằng dấu phẩy)" value={s.aliases} onChange={e => upd({ aliases: e.target.value })} />

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-ink-soft ml-0.5">Giới tính</span>
          <select value={s.gender} onChange={e => upd({ gender: e.target.value as PersonFormState['gender'] })} className={sel}>
            <option value="unknown">Chưa rõ</option><option value="male">Nam</option><option value="female">Nữ</option>
          </select>
        </label>

        <PartialDateField label="Ngày sinh (dương lịch)" value={s.birth} onChange={birth => upd({ birth })} />
        <div className="grid grid-cols-[1fr,1fr,auto] gap-2 items-end">
          <Input label="Ngày sinh âm lịch — ngày" inputMode="numeric" value={s.birth_lunar_day} maxLength={2} onChange={e => upd({ birth_lunar_day: e.target.value.replace(/\D/g, '') })} />
          <Input label="tháng" inputMode="numeric" value={s.birth_lunar_month} maxLength={2} onChange={e => upd({ birth_lunar_month: e.target.value.replace(/\D/g, '') })} />
          <label className="flex items-center gap-1.5 pb-3 text-sm text-ink-soft"><input type="checkbox" checked={s.birth_lunar_is_leap} onChange={e => upd({ birth_lunar_is_leap: e.target.checked })} /> nhuận</label>
        </div>
        <p className="text-xs text-muted -mt-2">Để trống âm lịch nếu đã nhập đủ ngày dương — hệ thống tự quy đổi.</p>

        <label className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
          <input type="checkbox" checked={s.is_deceased} onChange={e => upd({ is_deceased: e.target.checked })} /> Người này đã mất
        </label>
        {s.is_deceased && (
          <div className="space-y-3 rounded-2xl bg-warm-50 p-3">
            <PartialDateField label="Ngày mất (dương lịch)" value={s.death} onChange={death => upd({ death })} hint="Không nhớ ngày dương cũng được — nhập ngày giỗ âm lịch bên dưới." />
            <div className="grid grid-cols-[1fr,1fr,auto] gap-2 items-end">
              <Input label="Ngày giỗ âm lịch — ngày" inputMode="numeric" value={s.death_lunar_day} maxLength={2} onChange={e => upd({ death_lunar_day: e.target.value.replace(/\D/g, '') })} />
              <Input label="tháng" inputMode="numeric" value={s.death_lunar_month} maxLength={2} onChange={e => upd({ death_lunar_month: e.target.value.replace(/\D/g, '') })} />
              <label className="flex items-center gap-1.5 pb-3 text-sm text-ink-soft"><input type="checkbox" checked={s.death_lunar_is_leap} onChange={e => upd({ death_lunar_is_leap: e.target.checked })} /> nhuận</label>
            </div>
            <Input label="Nơi an táng" value={s.burial_place} onChange={e => upd({ burial_place: e.target.value })} maxLength={255} />
          </div>
        )}

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-ink-soft ml-0.5">Tiểu sử</span>
          <textarea value={s.bio} onChange={e => upd({ bio: e.target.value })} rows={4} maxLength={5000} className={sel} placeholder="Quê quán, nghề nghiệp, công trạng, kỷ niệm…" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink-soft ml-0.5">Nhánh</span>
            <select value={s.family_id} onChange={e => upd({ family_id: e.target.value })} className={sel}>
              <option value="">Chưa gắn nhánh</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink-soft ml-0.5">Ai xem được chi tiết</span>
            <select value={s.visibility} onChange={e => upd({ visibility: e.target.value as PersonFormState['visibility'] })} className={sel}>
              <option value="group">Cả dòng họ</option><option value="branch">Chỉ trong nhánh</option><option value="private_details">Chỉ quản trị và chính chủ</option>
            </select>
          </label>
        </div>

        {errors.length > 0 && <ul role="alert" className="text-sm text-danger space-y-0.5">{errors.map(m => <li key={m}>{m}</li>)}</ul>}
        <div className="flex justify-end gap-2.5 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
          <Button type="submit" loading={busy}>{person ? 'Lưu' : 'Thêm vào cây'}</Button>
        </div>
      </form>
    </Modal>

    {cropSrc && (
      <ImageCropModal src={cropSrc} onConfirm={blob => void uploadCropped(blob)} onClose={closeCrop} />
    )}
  </>
  )
}
