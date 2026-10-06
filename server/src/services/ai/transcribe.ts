/**
 * Nhận dạng giọng nói cho "Kể chuyện" qua OpenRouter (POST /api/v1/audio/transcriptions).
 * Thiết kế tiết kiệm chi phí (ngân sách 10 USD/tháng, docs/project/ai-integration-plan.md mục 9):
 *  - chỉ tự chạy khi trình duyệt không tạo được chữ; bản ghi quá ngắn bị bỏ qua;
 *  - model tính theo GIÂY, rẻ nhất mà tiếng Việt chấp nhận được (đổi bằng OPENROUTER_STT_MODEL sau spike);
 *  - đọc file từ ổ đĩa của máy chủ (không fetch URL).
 */
import fs from 'fs'
import { orPost, OpenRouterError } from './openrouter'

export const MIN_AI_SECONDS = 10
export const MIN_BROWSER_CHARS = 20
export const MAX_TRANSCRIPT_CHARS = 20_000
const MAX_AUDIO_BYTES = 15 * 1024 * 1024
const FORMAT_BY_EXT: Record<string, string> = { '.webm': 'webm', '.ogg': 'ogg', '.m4a': 'm4a' }
/** Ước lượng thận trọng (giá whisper-large-v3 ≈ 0,0000075 USD/giây) khi nhà cung cấp không trả `usage.cost`. */
const FALLBACK_USD_PER_SECOND = 0.0000075

export function sttModel(): string {
  return process.env.OPENROUTER_STT_MODEL || 'openai/whisper-large-v3-turbo'
}

export function estimateSttUsd(seconds: number): number {
  return Math.max(0, seconds) * FALLBACK_USD_PER_SECOND
}

/** Có nên TỰ nhận dạng không: đủ dài và trình duyệt không tạo được chữ đáng kể. */
export function needsAiTranscript(browserTranscript: string | null | undefined, durationSec: number): boolean {
  return durationSec >= MIN_AI_SECONDS && (browserTranscript ?? '').trim().length < MIN_BROWSER_CHARS
}

export interface TranscribeResult { text: string; costUsd: number | null; seconds: number | null; model: string }

export async function transcribeLocalFile(file: { fullPath: string; ext: string }): Promise<TranscribeResult> {
  const format = FORMAT_BY_EXT[file.ext]
  if (!format) throw new OpenRouterError('Định dạng âm thanh không được hỗ trợ', null, false)
  const stat = await fs.promises.stat(file.fullPath)
  if (stat.size === 0 || stat.size > MAX_AUDIO_BYTES) throw new OpenRouterError('Kích thước âm thanh không hợp lệ', null, false)
  const data = (await fs.promises.readFile(file.fullPath)).toString('base64')
  const model = sttModel()

  // Nhà cung cấp phía trên có thể mất đến ~60 giây cho bản ghi dài → đặt timeout 90 giây, thử lại tối đa 1 lần.
  const { data: resp, costUsd } = await orPost<{ text?: unknown; usage?: { seconds?: unknown } }>(
    '/audio/transcriptions',
    { model, input_audio: { data, format }, language: process.env.OPENROUTER_STT_LANGUAGE || 'vi' },
    { timeoutMs: 90_000, retries: 1 },
  )
  const text = typeof resp.text === 'string' ? resp.text.trim().slice(0, MAX_TRANSCRIPT_CHARS) : ''
  if (!text) throw new OpenRouterError('Không nhận dạng được giọng nói', 200, false)
  const seconds = typeof resp.usage?.seconds === 'number' ? resp.usage.seconds : null
  return { text, costUsd, seconds, model }
}
