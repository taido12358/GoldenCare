import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import { ConfirmModal } from './ConfirmModal'
import { Icon } from './Icon'
import { VoiceRecorder, type RecordedStory } from './VoiceRecorder'
import { memoryService, type MemoryAudio } from '../services/memoryService'
import { saveStoryAudio } from '../services/storyService'
import { authService } from '../services/authService'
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

/** "Kể chuyện" của một kỷ niệm: nghe lại lời kể, đọc/sửa văn bản, ghi âm thêm, xoá (ADR-0010). */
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
  // AI nhận dạng giọng nói: cờ hệ thống (ẩn nút khi chưa bật) + trạng thái đang chạy của từng bản ghi
  const [aiStt, setAiStt] = useState(false)
  const [busyAiId, setBusyAiId] = useState<string | null>(null)
  const [regenId, setRegenId] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    authService.getConfig().then(r => { if (alive) setAiStt(!!r.data.data.ai?.stt) }).catch(() => {})
    return () => { alive = false }
  }, [])

  // Đang tạo văn bản (chạy nền ở server) → tự tải lại mỗi 4 giây, tối đa 5 phút.
  // onChanged của trang cha là hàm mới mỗi lần render → giữ qua ref để bộ đếm 5 phút không bị đặt lại.
  const onChangedRef = useRef(onChanged)
  onChangedRef.current = onChanged
  const hasPending = audio.some(a => a.transcript_status === 'pending')
  useEffect(() => {
    if (!hasPending) return
    let ticks = 0
    const t = setInterval(() => { if (++ticks > 75) clearInterval(t); else onChangedRef.current() }, 4000)
    return () => clearInterval(t)
  }, [hasPending])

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

  const runTranscribe = async (a: MemoryAudio, force: boolean) => {
    setBusyAiId(a.id)
    try {
      await memoryService.transcribeAudio(fid, memoryId, a.id, force)
      toast.success('Đang tạo văn bản, vui lòng chờ một chút.')
      setRegenId(null)
      onChanged()
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa tạo được văn bản bằng AI, vui lòng thử lại.'))
    } finally {
      setBusyAiId(null)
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
    <section aria-label="Kể chuyện" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <Icon name="microphone" size={18} className="text-primary" /> Kể chuyện
          <span className="text-sm font-semibold text-muted bg-warm-100 px-2.5 py-0.5 rounded-full">{audio.length}</span>
        </h2>
        {!recording && <Button variant="outline" size="sm" onClick={() => setRecording(true)}><Icon name="plus" size={15} /> Ghi âm thêm</Button>}
      </div>

      {recording && (
        <div className="rounded-3xl border border-border bg-surface p-5 space-y-3">
          <VoiceRecorder onSave={onSave} saving={saving} large={isElder} />
          <Button variant="ghost" size="sm" onClick={() => setRecording(false)} disabled={saving}>Đóng</Button>
        </div>
      )}

      {audio.length === 0 && !recording && (
        <p className="text-sm font-medium text-ink-soft">Chưa có câu chuyện nào. Ghi âm lời kể của ông bà để cả nhà cùng nghe lại nhé.</p>
      )}

      {audio.map(a => {
        const mine = a.created_by.id === user.id
        const canEdit = mine || !isElder
        const canDelete = mine || currentFamily.my_role === 'admin'
        const src = a.transcript_source ?? 'none'
        const pending = a.transcript_status === 'pending'
        const failed = a.transcript_status === 'failed'
        // Không cho AI đè chữ người dùng đã sửa tay (server cũng chặn).
        const canAi = aiStt && canEdit && !pending && src !== 'manual'
        return (
          <article key={a.id} className="rounded-3xl border border-border bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-ink">{a.created_by.name ?? 'Người thân'} kể <span className="font-medium text-muted">· {formatDuration(a.duration_sec)}</span></p>
              {canDelete && (
                <button type="button" onClick={() => setDeleteId(a.id)} aria-label="Xoá bản ghi âm" className="text-muted hover:text-danger transition-colors p-1"><Icon name="trash" size={18} /></button>
              )}
            </div>
            <audio controls preload="none" src={a.audio_url} className="w-full" />
            {editingId === a.id ? (
              <div className="space-y-2">
                <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={6} maxLength={20000}
                  className="w-full rounded-2xl border border-border bg-surface p-3 text-sm text-ink focus:border-primary focus:ring-4 focus:ring-primary/10" />
                <div className="flex gap-2">
                  <Button size="sm" loading={savingText} onClick={() => saveText(a)}>Lưu văn bản</Button>
                  <Button size="sm" variant="ghost" disabled={savingText} onClick={() => setEditingId(null)}>Huỷ</Button>
                </div>
              </div>
            ) : (
              <>
                {pending && (
                  <p role="status" className="text-sm font-semibold text-primary flex items-center gap-2">
                    <Icon name="sparkles" size={16} /> Đang tạo văn bản bằng AI… thường mất vài phút.
                  </p>
                )}
                {failed && <p className="text-sm font-medium text-danger">{a.transcript_error ?? 'Chưa tạo được văn bản bằng AI.'}</p>}
                {a.transcript
                  ? <p className="text-ink-soft leading-relaxed whitespace-pre-wrap text-[15px]">{a.transcript}</p>
                  : !pending && <p className="text-sm text-muted italic">Chưa có văn bản cho lời kể này.</p>}
                {a.transcript && src === 'ai' && <p className="text-xs font-medium text-muted">Do AI tạo — có thể sai, hãy kiểm tra lại.</p>}
                {a.transcript && src === 'browser' && <p className="text-xs font-medium text-muted">Do máy nhận dạng — có thể sai, hãy kiểm tra lại.</p>}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  {canEdit && !pending && (
                    <button type="button" className="text-sm font-semibold text-primary underline underline-offset-4" onClick={() => { setDraft(a.transcript ?? ''); setEditingId(a.id) }}>
                      {a.transcript ? 'Sửa văn bản' : 'Thêm văn bản'}
                    </button>
                  )}
                  {canAi && (
                    <button type="button" disabled={busyAiId === a.id}
                      className="text-sm font-semibold text-primary underline underline-offset-4 disabled:opacity-60 inline-flex items-center gap-1"
                      onClick={() => (a.transcript ? setRegenId(a.id) : void runTranscribe(a, false))}>
                      <Icon name="sparkles" size={14} /> {a.transcript ? 'Tạo lại bằng AI' : failed ? 'Thử lại bằng AI' : 'Tạo văn bản bằng AI'}
                    </button>
                  )}
                </div>
              </>
            )}
          </article>
        )
      })}

      <ConfirmModal
        open={regenId !== null}
        title="Tạo lại văn bản bằng AI"
        message="Thay văn bản hiện tại bằng văn bản do AI tạo? Văn bản cũ sẽ mất, không khôi phục được."
        confirmLabel="Tạo lại"
        loading={busyAiId !== null}
        onConfirm={() => { const a = audio.find(x => x.id === regenId); if (a) void runTranscribe(a, true) }}
        onCancel={() => setRegenId(null)}
      />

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
