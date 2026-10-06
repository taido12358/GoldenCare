import { createSpeechRecognizer } from './audioRecorder'

/**
 * Nói và nghe bằng chính trình duyệt (Web Speech API) cho trợ lý (ADR-0010, giai đoạn 3B).
 * Không có TTS trên máy chủ (Supertonic chưa bật) → đọc bằng speechSynthesis vi-VN; nếu máy chủ trả audio_url thì phát file đó.
 */
export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
}

export function speak(text: string, onEnd?: () => void): void {
  if (!canSpeak() || !text.trim()) { onEnd?.(); return }
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'vi-VN'
  u.rate = 0.9 // chậm hơn một chút cho dễ nghe
  const vi = synth.getVoices().find(v => v.lang.toLowerCase().startsWith('vi'))
  if (vi) u.voice = vi
  if (onEnd) { u.onend = onEnd; u.onerror = onEnd }
  synth.speak(u)
}

export function canListen(): boolean {
  return createSpeechRecognizer() !== null
}

/**
 * Nghe MỘT câu rồi dừng. `promise` trả văn bản (chuỗi rỗng nếu không nghe được); `stop()` dừng sớm.
 * Lỗi/không hỗ trợ → resolve('') để giao diện chuyển sang gõ chữ, không bao giờ treo.
 */
export function listenOnce(): { promise: Promise<string>; stop: () => void } {
  const rec = createSpeechRecognizer('vi-VN')
  if (!rec) return { promise: Promise.resolve(''), stop: () => {} }
  rec.continuous = false
  let text = ''
  const promise = new Promise<string>(resolve => {
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript + ' '
    }
    rec.onerror = () => resolve(text.trim())
    rec.onend = () => resolve(text.trim())
    try { rec.start() } catch { resolve('') }
  })
  return { promise, stop: () => { try { rec.stop() } catch { /* đã dừng */ } } }
}
