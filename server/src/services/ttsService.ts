/**
 * Text-to-Speech qua Supertonic (Commad.md #8).
 * Supertonic chạy server HTTP cục bộ (OpenAI-compatible). Backend gọi sang để
 * tổng hợp giọng tiếng Việt rồi lưu file WAV vào thư mục uploads → phục vụ /static.
 *
 * Bật bằng .env:
 *   TTS_PROVIDER=http            # 'none' (mặc định) | 'http'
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

export function isTTSEnabled(): boolean {
  return PROVIDER === 'http'
}

/**
 * Tổng hợp `text` thành file WAV trong `uploadsDir`, trả về tên file (hoặc null nếu lỗi/tắt).
 */
export async function synthesizeToFile(text: string, uploadsDir: string, baseName: string): Promise<string | null> {
  if (!isTTSEnabled()) return null
  // AbortController thay AbortSignal.timeout — typings của project chưa có hàm này.
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(HTTP_URL, {
      method: 'POST',
      signal: ctrl.signal,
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
    const buf = Buffer.from(await res.arrayBuffer())
    const fileName = `${baseName}.wav`
    fs.writeFileSync(path.join(uploadsDir, fileName), buf)
    return fileName
  } catch (e) {
    logger.error('[TTS] Không gọi được Supertonic:', (e as Error).message)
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
    if (!/^voice-.+\.wav$/.test(name)) continue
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
