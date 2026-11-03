import { useState } from 'react'
import { AudioPlayerBar } from './AudioPlayerBar'
import { Button } from './Button'
import { ConfirmModal } from './ConfirmModal'
import { Icon } from './Icon'
import { VoiceRecorder, type RecordedStory } from './VoiceRecorder'
import { memoryService, type MemoryAudio } from '../services/memoryService'
import { saveStoryAudio } from '../services/storyService'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { toast } from '../store/useToastStore'
import { getFriendlyErrorMessage } from '../utils/errorMessage'
import { formatDuration } from '../utils/audioRecorder'

interface MemoryAudioSectionProps {
  memoryId: string
  audio: MemoryAudio[]
  /** Gọi khi danh sách đổi (thêm/sửa/xoá) — trang cha tải lại chi tiết kỷ niệm. */
  onChanged: () => void
}

/** "Kể chuyện" của một kỷ niệm: nghe lại lời kể, đọc/sửa văn bản (tay), ghi âm thêm, xoá (ADR-0010). Không có AI chép lời. */
export function MemoryAudioSection({ memoryId, audio, onChanged }: MemoryAudioSectionProps) {
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [recording, setRecording] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [savingText, setSavingText] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  if (!currentFamily || !user) return null
  const fid = currentFamily.id
  const isElder = user.role === 'elder'

  const onSave = async (story: RecordedStory) => {
    setSaving(true)
    try {
      await saveStoryAudio(fid, memoryId, story)
      toast.success('Đã lưu câu chuyện.')
      setRecording(false)
      onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Chưa lưu được câu chuyện.')
    } finally {
      setSaving(false)
    }
  }

  const saveText = async (a: MemoryAudio) => {
    setSavingText(true)
    try {
      await memoryService.updateAudioTranscript(fid, memoryId, a.id, draft)
      setEditingId(null)
      onChanged()
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không lưu được văn bản, vui lòng thử lại.'))
    } finally {
      setSavingText(false)
    }
  }

  const doDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      await memoryService.deleteAudio(fid, memoryId, deleteId)
      setDeleteId(null)
      onChanged()
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không xoá được bản ghi âm, vui lòng thử lại.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section aria-label="Kể chuyện" className="space-y-4 animate-slide-up" style={{ opacity: 0 }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={`font-display font-extrabold text-ink flex items-center gap-2 ${isElder ? 'text-[28px]' : 'text-lg'}`}>
          <Icon name="microphone" size={isElder ? 28 : 18} className="text-primary" /> Kể chuyện
          <span className={`font-semibold text-ink-soft bg-warm-100 px-2.5 py-0.5 rounded-full ${isElder ? 'text-2xl' : 'text-sm'}`}>{audio.length}</span>
        </h2>
        {!recording && (
          <Button variant="outline" size={isElder ? 'lg' : 'sm'} onClick={() => setRecording(true)} className={isElder ? 'min-h-[64px] !text-2xl' : ''}>
            <Icon name="plus" size={isElder ? 24 : 15} /> Ghi âm thêm
          </Button>
        )}
      </div>

      {recording && (
        <div className="rounded-3xl border border-border bg-surface p-5 space-y-3">
          <VoiceRecorder onSave={onSave} saving={saving} large={isElder} />
          <Button variant="ghost" size={isElder ? 'lg' : 'sm'} onClick={() => setRecording(false)} disabled={saving} className={isElder ? 'min-h-[64px] !text-2xl' : ''}>Đóng</Button>
        </div>
      )}

      {audio.length === 0 && !recording && (
        <p className={`font-medium text-ink-soft ${isElder ? 'text-2xl' : 'text-sm'}`}>Chưa có câu chuyện nào. Ghi âm lời kể của người thân để cả nhà cùng nghe lại nhé.</p>
      )}

      {audio.map((a, i) => {
        const mine = a.created_by.id === user.id
        const canEdit = mine || !isElder
        const canDelete = mine || currentFamily.my_role === 'admin'
        const src = a.transcript_source ?? 'none'
        return (
          <article key={a.id} className="rounded-3xl border border-border bg-surface p-5 space-y-3 animate-slide-up" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
            <div className="flex items-center justify-between gap-3">
              <p className={`font-bold text-ink ${isElder ? 'text-2xl' : 'text-sm'}`}>{a.created_by.name ?? 'Người thân'} kể <span className="font-medium text-ink-soft">· {formatDuration(a.duration_sec)}</span></p>
              {canDelete && (
                <button type="button" onClick={() => setDeleteId(a.id)} aria-label="Xoá bản ghi âm" className={`text-ink-soft hover:text-danger transition-colors flex items-center justify-center ${isElder ? 'w-16 h-16' : 'p-1'}`}><Icon name="trash" size={isElder ? 28 : 18} /></button>
              )}
            </div>
            <AudioPlayerBar src={a.audio_url} durationSec={a.duration_sec} big={isElder} />
            {editingId === a.id ? (
              <div className="space-y-2">
                <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={6} maxLength={20000}
                  className={`w-full rounded-2xl border border-border bg-surface p-3 text-ink focus:border-primary focus:ring-4 focus:ring-primary/10 ${isElder ? 'text-2xl' : 'text-sm'}`} />
                <div className="flex flex-wrap gap-2">
                  <Button size={isElder ? 'lg' : 'sm'} loading={savingText} onClick={() => saveText(a)} className={isElder ? 'min-h-[64px] !text-2xl' : ''}>Lưu văn bản</Button>
                  <Button size={isElder ? 'lg' : 'sm'} variant="ghost" disabled={savingText} onClick={() => setEditingId(null)} className={isElder ? 'min-h-[64px] !text-2xl' : ''}>Huỷ</Button>
                </div>
              </div>
            ) : (
              <>
                {a.transcript
                  ? <p className={`text-ink-soft leading-relaxed whitespace-pre-wrap ${isElder ? 'text-2xl' : 'text-[15px]'}`}>{a.transcript}</p>
                  : <p className={`text-ink-soft italic ${isElder ? 'text-2xl' : 'text-sm'}`}>Chưa có văn bản cho lời kể này.</p>}
                {a.transcript && src === 'ai' && <p className={`font-medium text-ink-soft ${isElder ? 'text-2xl' : 'text-xs'}`}>Do AI tạo — có thể sai, hãy kiểm tra lại.</p>}
                {a.transcript && src === 'browser' && <p className={`font-medium text-ink-soft ${isElder ? 'text-2xl' : 'text-xs'}`}>Do máy nhận dạng — có thể sai, hãy kiểm tra lại.</p>}
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <button type="button" className={`font-semibold text-primary-dark underline underline-offset-4 ${isElder ? 'text-2xl min-h-[56px]' : 'text-sm'}`} onClick={() => { setDraft(a.transcript ?? ''); setEditingId(a.id) }}>
                      {a.transcript ? 'Sửa văn bản' : 'Thêm văn bản'}
                    </button>
                  </div>
                )}
              </>
            )}
          </article>
        )
      })}

      <ConfirmModal
        open={deleteId !== null}
        title="Xoá bản ghi âm"
        message="Xoá lời kể này? Bản ghi âm và văn bản sẽ mất, không khôi phục được."
        confirmLabel="Xoá"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setDeleteId(null)}
      />
    </section>
  )
}
