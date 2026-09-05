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

export function isTTSEnabled(): boolean {
  return PROVIDER === 'http'
}

/**
 * Tổng hợp `text` thành file WAV trong `uploadsDir`, trả về tên file (hoặc null nếu lỗi/tắt).
 */
export async function synthesizeToFile(text: string, uploadsDir: string, baseName: string): Promise<string | null> {
  if (!isTTSEnabled()) return null
  try {
    const res = await fetch(HTTP_URL, {
      method: 'POST',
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
  }
}
