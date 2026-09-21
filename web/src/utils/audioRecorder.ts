/**
 * Tiện ích ghi âm "Kể chuyện" (ADR-0010, giai đoạn 3): chọn định dạng ghi âm mà trình duyệt hỗ trợ và nhận dạng giọng nói
 * tiếng Việt (Web Speech API) làm văn bản ĐI KÈM — best-effort, luôn cho sửa tay. File ghi âm mới là thứ được giữ.
 */

/** Định dạng ghi âm theo thứ tự ưu tiên: webm/opus (Chrome, Android, Firefox) → mp4/aac (Safari, iPhone) → ogg. */
const CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']

export function isRecordingSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
}

export function pickAudioMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  return CANDIDATES.find(m => MediaRecorder.isTypeSupported(m)) ?? null
}

/** "audio/webm;codecs=opus" → "audio/webm" (Content-Type gửi lên máy chủ không kèm tham số codecs). */
export function baseMime(mime: string): string { return mime.split(';')[0].trim().toLowerCase() }

/** Đuôi file cho presigned URL — máy chủ chỉ nhận .webm / .m4a / .ogg. */
export function extensionForMime(mime: string): '.webm' | '.m4a' | '.ogg' {
  const m = baseMime(mime)
  if (m === 'audio/mp4' || m === 'audio/x-m4a' || m === 'audio/m4a') return '.m4a'
  if (m === 'audio/ogg') return '.ogg'
  return '.webm'
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ── Nhận dạng giọng nói (Web Speech API) ──────────────────────────────────────
interface SpeechResultLike { isFinal: boolean; 0: { transcript: string } }
interface SpeechEventLike { resultIndex: number; results: ArrayLike<SpeechResultLike> }
export interface SpeechRecognizer {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((e: SpeechEventLike) => void) | null
  onend: (() => void) | null
  onerror: ((e: unknown) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type SpeechCtor = new () => SpeechRecognizer

export function createSpeechRecognizer(lang = 'vi-VN'): SpeechRecognizer | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!Ctor) return null
  const r = new Ctor()
  r.lang = lang
  r.continuous = true
  r.interimResults = false // chỉ lấy câu đã chốt: văn bản ổn định, dễ sửa
  return r
}

/** Nối các câu đã chốt từ một sự kiện nhận dạng. */
export function finalTextOf(e: SpeechEventLike): string {
  let out = ''
  for (let i = e.resultIndex; i < e.results.length; i++) {
    if (e.results[i].isFinal) out += e.results[i][0].transcript.trim() + ' '
  }
  return out
}
