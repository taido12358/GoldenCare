import { useEffect, useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { memoryService, type MemoryDetail } from '../services/memoryService'
import { authService } from '../services/authService'
import { toast } from '../store/useToastStore'
import { getFriendlyErrorMessage } from '../utils/errorMessage'

interface Props {
  familyId: string
  memory: MemoryDetail
  /** Chỉ người tạo hoặc quản trị gia đình (server cũng kiểm tra lại). */
  canEdit: boolean
  /** Gọi sau khi lưu thành công — trang cha tải lại chi tiết. */
  onSaved: () => void
}

/**
 * Sửa tiêu đề/mô tả của kỷ niệm + nút "Gợi ý từ ảnh" (AI). Gợi ý chỉ điền vào ô nhập để người dùng xem và chỉnh —
 * không bao giờ tự lưu (docs/project/ai-integration-plan.md mục 3).
 */
export function MemoryEditCard({ familyId, memory, canEdit, onSaved }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(memory.title)
  const [desc, setDesc] = useState(memory.description ?? '')
  const [saving, setSaving] = useState(false)
  const [aiPhoto, setAiPhoto] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [suggestion, setSuggestion] = useState<{ title: string; description: string } | null>(null)

  useEffect(() => {
    let alive = true
    authService.getConfig().then(r => { if (alive) setAiPhoto(!!r.data.data.ai?.photo_suggest) }).catch(() => {})
    return () => { alive = false }
  }, [])

  if (!canEdit) return null

  const openEditor = () => { setTitle(memory.title); setDesc(memory.description ?? ''); setSuggestion(null); setOpen(true) }

  const suggest = async () => {
    setSuggesting(true)
    try {
      const res = await memoryService.suggestFromPhotos(familyId, memory.id)
      setSuggestion({ title: res.data.data.title, description: res.data.data.description })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa gợi ý được lúc này. Bạn có thể tự nhập.'))
    } finally {
      setSuggesting(false)
    }
  }

  const save = async () => {
    if (!title.trim()) { toast.error('Hãy nhập tiêu đề.'); return }
    setSaving(true)
    try {
      await memoryService.updateMemory(familyId, memory.id, { title: title.trim(), description: desc.trim() || null })
      toast.success('Đã lưu kỷ niệm.')
      setOpen(false)
      onSaved()
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không lưu được, vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={openEditor}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-border/60 bg-surface text-ink-soft font-bold text-sm hover:text-primary hover:border-primary/30 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
        <Icon name="edit" size={16} /> Sửa tiêu đề &amp; mô tả
      </button>
    )
  }

  return (
    <section aria-label="Sửa kỷ niệm" className="rounded-3xl border border-border bg-surface p-5 space-y-4 animate-scale-in" style={{ opacity: 0 }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Sửa kỷ niệm</h2>
        {aiPhoto && memory.photos.length > 0 && (
          <Button variant="outline" size="sm" loading={suggesting} onClick={suggest}>
            <Icon name="sparkles" size={15} /> Gợi ý từ ảnh
          </Button>
        )}
      </div>

      {suggestion && (
        <div className="rounded-2xl border border-primary/30 bg-primary-light/40 p-4 space-y-3" role="region" aria-label="Gợi ý của AI">
          <p className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5"><Icon name="sparkles" size={14} /> Gợi ý của AI — hãy kiểm tra lại</p>
          <p className="font-bold text-ink">{suggestion.title}</p>
          <p className="text-sm text-ink-soft leading-relaxed">{suggestion.description}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => { setTitle(suggestion.title); setDesc(suggestion.description); setSuggestion(null) }}>Dùng gợi ý</Button>
            <Button size="sm" variant="outline" onClick={() => { setTitle(suggestion.title); setSuggestion(null) }}>Chỉ lấy tiêu đề</Button>
            <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}>Bỏ qua</Button>
          </div>
        </div>
      )}

      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">Tiêu đề</span>
        <input value={title} onChange={e => setTitle(e.target.value)} maxLength={200}
          className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-ink focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-ink">Mô tả</span>
        <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={4} maxLength={5000}
          className="w-full rounded-2xl border border-border bg-surface p-4 text-ink focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <div className="flex gap-2">
        <Button loading={saving} onClick={save}>Lưu</Button>
        <Button variant="ghost" disabled={saving} onClick={() => setOpen(false)}>Huỷ</Button>
      </div>
    </section>
  )
}
