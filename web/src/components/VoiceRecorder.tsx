import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioPlayerBar } from './AudioPlayerBar'
import { Button } from './Button'
import { Icon } from './Icon'
import {
  createSpeechRecognizer, finalTextOf, formatDuration, isRecordingSupported, pickAudioMime,
  type SpeechRecognizer,
} from '../utils/audioRecorder'

export interface RecordedStory { blob: Blob; mimeType: string; durationSec: number; transcript: string }

interface VoiceRecorderProps {
  onSave: (story: RecordedStory) => void | Promise<void>
  saving?: boolean
  /** Chế độ ông bà (Rule/05): chữ và nút lớn hơn. */
  large?: boolean
  maxSeconds?: number
}

type Phase = 'idle' | 'recording' | 'review'

/**
 * Ghi âm giọng kể (MediaRecorder) + văn bản kèm theo do trình duyệt nhận dạng (best-effort, LUÔN cho sửa tay).
 * Luồng 3 bước, mỗi bước một nút to: Bấm để kể → Dừng → Lưu (hoặc Thu lại). Không bao giờ tự lưu khi chưa bấm Lưu.
 */
export function VoiceRecorder({ onSave, saving = false, large = false, maxSeconds = 600 }: VoiceRecorderProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [seconds, setSeconds] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ url: string; blob: Blob; mime: string; duration: number } | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startedAtRef = useRef(0)
  const speechRef = useRef<SpeechRecognizer | null>(null)
  const recordingRef = useRef(false)

  const cleanupStream = useCallback(() => {
    recordingRef.current = false
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    try { speechRef.current?.abort() } catch { /* đã dừng */ }
    speechRef.current = null
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
  }, [])

  // Rời trang giữa chừng: tắt micro, không rò rỉ luồng ghi âm/URL tạm.
  useEffect(() => () => cleanupStream(), [cleanupStream])
  // URL tạm của bản nghe thử: thu hồi khi đổi bản ghi hoặc rời trang
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
  }, [])

  const you = large ? 'Bác' : 'Bạn' // giọng văn: ông bà (chế độ lớn) hoặc con cháu
  const start = async () => {
    setError('')
    if (!isRecordingSupported()) { setError(`Trình duyệt này chưa hỗ trợ ghi âm. ${you} thử mở bằng Chrome (Android) hoặc Safari (iPhone) nhé.`); return }
    const mime = pickAudioMime()
    if (!mime) { setError('Trình duyệt này chưa ghi âm được định dạng phù hợp.'); return }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      const name = (err as DOMException).name
      setError(name === 'NotAllowedError' || name === 'SecurityError'
        ? `Chưa được phép dùng micro. ${you} bấm “Cho phép” khi trình duyệt hỏi, hoặc bật lại quyền micro trong cài đặt của trang web.`
        : 'Không tìm thấy micro trên thiết bị này.')
      return
    }
    streamRef.current = stream
    chunksRef.current = []
    const rec = new MediaRecorder(stream, { mimeType: mime })
    recorderRef.current = rec
    rec.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
    rec.onstop = () => {
      const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
      const blob = new Blob(chunksRef.current, { type: mime })
      cleanupStream()
      if (blob.size === 0) { setError(`Chưa thu được âm thanh nào. ${you} thử lại nhé.`); setPhase('idle'); return }
      setPreview({ url: URL.createObjectURL(blob), blob, mime, duration })
      setPhase('review')
    }

    // Nhận dạng giọng nói chạy song song (nếu trình duyệt có): tự khởi động lại khi bị ngắt lúc im lặng
    setTranscript('')
    const speech = createSpeechRecognizer('vi-VN')
    if (speech) {
      speech.onresult = e => { const t = finalTextOf(e); if (t) setTranscript(prev => (prev ? prev + ' ' : '') + t.trim()) }
      speech.onerror = () => { /* thiếu quyền/không hỗ trợ: bỏ qua — vẫn có file ghi âm */ }
      speech.onend = () => { if (recordingRef.current) { try { speech.start() } catch { /* đã chạy */ } } }
      speechRef.current = speech
      try { speech.start() } catch { speechRef.current = null }
    }

    startedAtRef.current = Date.now()
    recordingRef.current = true
    rec.start()
    setSeconds(0)
    setPhase('recording')
    timerRef.current = setInterval(() => {
      const s = Math.round((Date.now() - startedAtRef.current) / 1000)
      setSeconds(s)
      if (s >= maxSeconds) stop()
    }, 500)
  }

  const redo = () => {
    setPreview(null); setTranscript(''); setSeconds(0); setError(''); setPhase('idle')
  }

  const save = async () => {
    if (!preview || saving) return
    await onSave({ blob: preview.blob, mimeType: preview.mime, durationSec: preview.duration, transcript: transcript.trim() })
  }

  // `!` vì Button size="lg" tự đặt cỡ chữ và đè text-2xl (đo được 20,25px ở cỡ chữ large) — ràng buộc (ii).
  const big = large ? 'min-h-[64px] !text-2xl' : 'min-h-[48px] text-base'
  return (
    <section aria-label="Ghi âm kể chuyện" className="space-y-4 animate-slide-up" style={{ opacity: 0 }}>
      {error && <p role="alert" className={`font-semibold text-danger bg-danger-light rounded-2xl px-4 py-3 ${large ? 'text-2xl' : 'text-sm'}`}>{error}</p>}

      {phase === 'idle' && (
        <Button onClick={start} size="lg" className={`w-full ${big}`}>
          <Icon name="microphone" size={large ? 30 : 22} weight="fill" /> Bấm để bắt đầu kể
        </Button>
      )}

      {phase === 'recording' && (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-3 rounded-3xl bg-danger-light px-4 py-5" role="status" aria-live="polite">
            <span className="w-4 h-4 rounded-full bg-danger" aria-hidden />
            <span className={`font-bold text-danger tabular-nums ${large ? 'text-4xl' : 'text-2xl'}`}>{formatDuration(seconds)}</span>
            <span className={`font-semibold text-danger ${large ? 'text-2xl' : 'text-sm'}`}>Đang nghe…</span>
          </div>
          {transcript && <p className={`text-ink-soft leading-relaxed rounded-2xl bg-surface border border-border p-4 ${large ? 'text-2xl' : 'text-sm'}`}>{transcript}</p>}
          <Button onClick={stop} variant="danger" size="lg" className={`w-full ${big}`}>Dừng lại</Button>
        </div>
      )}

      {phase === 'review' && preview && (
        <div className="space-y-4">
          <AudioPlayerBar src={preview.url} durationSec={preview.duration} big={large} />
          <p className={`font-semibold text-ink-soft ${large ? 'text-2xl' : 'text-sm'}`}>Đã ghi {formatDuration(preview.duration)}. {you} nghe lại rồi bấm Lưu nhé.</p>
          <label className="block space-y-1.5">
            <span className={`font-semibold text-ink ${large ? 'text-2xl' : 'text-sm'}`}>Lời kể bằng chữ (không bắt buộc — có thể sửa cho đúng)</span>
            <textarea
              value={transcript}
              onChange={e => setTranscript(e.target.value)}
              rows={5}
              maxLength={20000}
              placeholder="Máy có thể tự ghi lại lời kể. Nếu chưa đúng, bác hoặc con cháu gõ sửa ở đây."
              className={`w-full rounded-2xl border border-border bg-surface p-4 text-ink focus:border-primary focus:ring-4 focus:ring-primary/10 ${large ? 'text-2xl' : 'text-sm'}`}
            />
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button variant="success" onClick={save} loading={saving} size="lg" className={`flex-1 ${big}`}>Lưu câu chuyện</Button>
            <Button onClick={redo} disabled={saving} variant="outline" size="lg" className={`flex-1 ${big}`}>Thu lại</Button>
          </div>
        </div>
      )}
    </section>
  )
}
