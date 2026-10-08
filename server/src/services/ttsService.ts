/**
 * Text-to-Speech qua Supertonic (Commad.md #8).
 * Supertonic chạy server HTTP cục bộ (OpenAI-compatible). Backend gọi sang để
 * tổng hợp giọng tiếng Việt rồi lưu file WAV vào thư mục uploads → phục vụ /static.
 *
 * Bật bằng .env:
 *   TTS_PROVIDER=http            # 'none' (mặc định) | 'http' (Supertonic) | 'openrouter'
 *   (openrouter) OPENROUTER_API_KEY, OPENROUTER_TTS_MODEL, OPENROUTER_TTS_VOICE — xem hằng số bên dưới
 *   TTS_HTTP_URL=http://127.0.0.1:7788/v1/audio/speech
 *   TTS_VOICE=M1
 *   TTS_LANG=vi
 *
 * Chạy Supertonic server (xem C:\Users\ADMIN\Downloads\Git\supertonic):
 *   pip install 'supertonic[serve]'
 *   supertonic serve --host 127.0.0.1 --port 7788
 *
 * Khi TTS_PROVIDER=none hoặc lỗi → trả null, client hiển thị/đọc văn bản thay thế.
 */
import fs from 'fs'
import path from 'path'
import { logger } from '../utils/logger'

const PROVIDER = process.env.TTS_PROVIDER || 'none'
const HTTP_URL = process.env.TTS_HTTP_URL || 'http://127.0.0.1:7788/v1/audio/speech'
const VOICE = process.env.TTS_VOICE || 'M1'
const LANG = process.env.TTS_LANG || 'vi'
// Giới hạn thời gian chờ 1 lượt tổng hợp. Server Supertonic xử lý TUẦN TỰ 1 câu/lần — nếu hàng
// đợi dồn (vd cron 08:00 chạy cho nhiều gia đình) mà không có timeout, request API sẽ treo vô hạn.
const TIMEOUT_MS = parseInt(process.env.TTS_TIMEOUT_MS || '60000')

// TTS_PROVIDER=openrouter: gọi POST https://openrouter.ai/api/v1/audio/speech (tương thích OpenAI Audio
// Speech). Dùng chung OPENROUTER_API_KEY với quét đơn thuốc. OpenRouter CHỈ trả mp3/pcm (không có wav).
const OPENROUTER_TTS_URL = 'https://openrouter.ai/api/v1/audio/speech'
// Mặc định: Gemini 3.8 Flash Lite TTS (rẻ, đọc tiếng Việt tốt — đã thử). Gemini TTS chỉ trả PCM thô (24 kHz, 16-bit, mono) và dùng tên giọng riêng
// (mặc định "Kore") nên được bọc thành WAV; model khác (OpenAI/ElevenLabs…) vẫn trả mp3 và cần OPENROUTER_TTS_VOICE đúng của model đó.
const OPENROUTER_TTS_MODEL = process.env.OPENROUTER_TTS_MODEL || 'google/gemini-3.8-flash-lite-tts'
const isGeminiTts = (model: string): boolean => /^google\/gemini.*tts/i.test(model)
const OPENROUTER_TTS_VOICE = process.env.OPENROUTER_TTS_VOICE || (isGeminiTts(OPENROUTER_TTS_MODEL) ? 'Kore' : 'alloy')
const PCM_SAMPLE_RATE = 24000

/** Bọc PCM 16-bit mono thành file WAV (trình duyệt phát được; không cần ffmpeg). */
export function pcmToWav(pcm: Buffer, sampleRate = PCM_SAMPLE_RATE): Buffer {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sampleRate, 24); h.writeUInt32LE(sampleRate * 2, 28)
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}
// TTS đám mây tính tiền theo ký tự: từ chối văn bản dài bất thường thay vì gửi đi.
const MAX_INPUT_CHARS = 1000
const MAX_AUDIO_BYTES = 5 * 1024 * 1024

export function isTTSEnabled(): boolean {
  if (PROVIDER === 'openrouter') return !!process.env.OPENROUTER_API_KEY
  return PROVIDER === 'http'
}

/** Đuôi file âm thanh theo provider: OpenRouter → mp3 (Gemini TTS: wav, vì trả PCM), Supertonic → wav. */
export function audioExt(): 'mp3' | 'wav' {
  return PROVIDER === 'openrouter' && !isGeminiTts(OPENROUTER_TTS_MODEL) ? 'mp3' : 'wav'
}

/** Tên file âm thanh đã có sẵn (cache) cho `baseName`, hoặc null — chấp nhận cả mp3 lẫn wav (đổi provider vẫn dùng lại được). */
export function findAudioFile(uploadsDir: string, baseName: string): string | null {
  for (const ext of [audioExt(), audioExt() === 'mp3' ? 'wav' : 'mp3']) {
    const name = `${baseName}.${ext}`
    if (fs.existsSync(path.join(uploadsDir, name))) return name
  }
  return null
}

async function fetchOpenRouterAudio(text: string, signal: AbortSignal): Promise<Buffer | null> {
  const res = await fetch(OPENROUTER_TTS_URL, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    body: JSON.stringify({ model: OPENROUTER_TTS_MODEL, input: text, voice: OPENROUTER_TTS_VOICE, response_format: isGeminiTts(OPENROUTER_TTS_MODEL) ? 'pcm' : 'mp3' }),
  })
  if (!res.ok) {
    // Chỉ ghi mã trạng thái + phần đầu thân lỗi (không bao giờ ghi header/khoá).
    const detail = (await res.text().catch(() => '')).slice(0, 200)
    logger.error('[TTS] OpenRouter trả lỗi', res.status, detail)
    return null
  }
  const type = res.headers.get('content-type') || ''
  if (!type.startsWith('audio/')) {
    logger.error('[TTS] OpenRouter trả nội dung không phải audio:', type)
    return null
  }
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length === 0 || buf.length > MAX_AUDIO_BYTES) {
    logger.error('[TTS] OpenRouter trả audio kích thước bất thường:', buf.length)
    return null
  }
  // PCM: content-type nêu rõ tần số ("audio/pcm;rate=24000;channels=1") — dùng nếu có, không thì 24 kHz.
  const rate = Number(/rate=(\d{4,6})/.exec(type)?.[1])
  return isGeminiTts(OPENROUTER_TTS_MODEL) ? pcmToWav(buf, rate >= 8000 && rate <= 48000 ? rate : PCM_SAMPLE_RATE) : buf
}

async function fetchSupertonicAudio(text: string, signal: AbortSignal): Promise<Buffer | null> {
  const res = await fetch(HTTP_URL, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    // Gửi đủ field cho cả endpoint OpenAI-compatible lẫn native của Supertonic.
    body: JSON.stringify({
      model: 'supertonic',
      input: text,
      text,
      voice: VOICE,
      lang: LANG,
      language: LANG,
      response_format: 'wav',
    }),
  })
  if (!res.ok) {
    logger.error('[TTS] Supertonic trả lỗi', res.status)
    return null
  }
  return Buffer.from(await res.arrayBuffer())
}

/**
 * Tổng hợp `text` thành file âm thanh (mp3 với OpenRouter, wav với Supertonic) trong `uploadsDir`,
 * trả về tên file (hoặc null nếu lỗi/tắt — client tự đọc bằng giọng trình duyệt/hiển thị chữ).
 */
export async function synthesizeToFile(text: string, uploadsDir: string, baseName: string): Promise<string | null> {
  if (!isTTSEnabled()) return null
  if (!text.trim() || text.length > MAX_INPUT_CHARS) {
    logger.warn('[TTS] Bỏ qua văn bản rỗng/quá dài:', text.length)
    return null
  }
  // AbortController thay AbortSignal.timeout — typings của project chưa có hàm này.
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const buf = PROVIDER === 'openrouter'
      ? await fetchOpenRouterAudio(text, ctrl.signal)
      : await fetchSupertonicAudio(text, ctrl.signal)
    if (!buf) return null
    const fileName = `${baseName}.${audioExt()}`
    fs.writeFileSync(path.join(uploadsDir, fileName), buf)
    return fileName
  } catch (e) {
    logger.error(`[TTS] Không gọi được ${PROVIDER === 'openrouter' ? 'OpenRouter' : 'Supertonic'}:`, (e as Error).message)
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Xoá file nhắc giọng nói theo ngày (`voice-<familyId>-<date>.wav`) đã cũ hơn `maxAgeDays`.
 * Chỉ file của ngày hôm nay còn được client phát — các file cũ không bao giờ được đọc lại nhưng
 * trước đây cũng không bao giờ bị xoá (~1MB/gia đình/ngày → đầy ổ đĩa sau vài tháng).
 * Không đụng file `med-voice-*` (giọng nhắc thuốc, cache theo thuốc+giờ, dùng lại lâu dài).
 */
export async function cleanupOldVoiceFiles(uploadsDir: string, maxAgeDays = 2): Promise<number> {
  const cutoff = Date.now() - maxAgeDays * 24 * 3600 * 1000
  let removed = 0
  for (const name of await fs.promises.readdir(uploadsDir)) {
    if (!/^voice-.+\.(wav|mp3)$/.test(name)) continue
    const file = path.join(uploadsDir, name)
    try {
      const st = await fs.promises.stat(file)
      if (st.mtimeMs < cutoff) {
        await fs.promises.unlink(file)
        removed++
      }
    } catch {
      // File bị xoá/đổi giữa chừng — bỏ qua, lần dọn sau sẽ xử lý.
    }
  }
  return removed
}
