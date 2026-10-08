/**
 * Client OpenRouter dùng chung cho các tính năng AI (chat/vision/nhận dạng giọng nói).
 * - Một nơi duy nhất giữ khoá, timeout, thử lại và che thông tin nhạy cảm trong lỗi.
 * - Không bao giờ ghi khoá, nội dung đầu vào (ảnh/giọng/văn bản) vào log.
 * Dùng native fetch — không SDK.
 */
import { logger } from '../../utils/logger'

const BASE = 'https://openrouter.ai/api/v1'
const MAX_RESPONSE_CHARS = 200_000

export class OpenRouterError extends Error {
  constructor(message: string, public readonly status: number | null, public readonly retryable: boolean) {
    super(message)
    this.name = 'OpenRouterError'
  }
}

export interface OrResult<T> { data: T; costUsd: number | null }

interface OrOptions { timeoutMs?: number; retries?: number }

function authHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://goldenmemories.vn',
    'X-Title': 'GoldenCare',
  }
}

function sleep(ms: number): Promise<void> { return new Promise(r => setTimeout(r, ms)) }

/** POST JSON tới OpenRouter; thử lại tối đa `retries` lần (mặc định 1) với 429/5xx/lỗi mạng. */
export async function orPost<T>(path: string, body: unknown, opts: OrOptions = {}): Promise<OrResult<T>> {
  if (!process.env.OPENROUTER_API_KEY) throw new OpenRouterError('Thiếu OPENROUTER_API_KEY', null, false)
  const timeoutMs = opts.timeoutMs ?? 30_000
  const retries = opts.retries ?? 1
  let lastErr: OpenRouterError | null = null

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(800 * attempt)
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body), signal: ctrl.signal })
      if (!res.ok) {
        const detail = (await res.text().catch(() => '')).slice(0, 200)
        const retryable = res.status === 429 || res.status >= 500
        lastErr = new OpenRouterError(`OpenRouter ${res.status}: ${detail}`, res.status, retryable)
        logger.warn('[AI] OpenRouter lỗi', path, res.status)
        if (!retryable) throw lastErr
        continue
      }
      const text = await res.text()
      if (text.length > MAX_RESPONSE_CHARS) throw new OpenRouterError('Phản hồi quá lớn', res.status, false)
      let data: T
      try { data = JSON.parse(text) as T } catch { throw new OpenRouterError('Phản hồi không phải JSON', res.status, false) }
      return { data, costUsd: extractCost(data) }
    } catch (e) {
      if (e instanceof OpenRouterError) { if (!e.retryable) throw e; lastErr = e; continue }
      const msg = (e as Error).name === 'AbortError' ? 'Quá thời gian chờ OpenRouter' : `Lỗi mạng: ${(e as Error).message}`
      lastErr = new OpenRouterError(msg, null, true)
      logger.warn('[AI] Không gọi được OpenRouter', path, msg)
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr ?? new OpenRouterError('Không gọi được OpenRouter', null, true)
}

/** Chi phí (USD) nếu nhà cung cấp trả `usage.cost`; ngược lại null (nơi gọi dùng ước lượng). */
export function extractCost(data: unknown): number | null {
  const cost = (data as { usage?: { cost?: unknown } } | null)?.usage?.cost
  return typeof cost === 'number' && Number.isFinite(cost) && cost >= 0 ? cost : null
}

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string | Array<Record<string, unknown>> }

/** Gọi chat completions, trả văn bản của lựa chọn đầu tiên. `maxTokens` luôn được đặt để giới hạn chi phí. */
export async function chatCompletion(
  model: string, messages: ChatMessage[], opts: OrOptions & { maxTokens: number; temperature?: number; json?: boolean },
): Promise<{ text: string; costUsd: number | null }> {
  const { data, costUsd } = await orPost<{ choices?: Array<{ message?: { content?: string } }> }>('/chat/completions', {
    model,
    messages,
    max_tokens: opts.maxTokens,
    temperature: opts.temperature ?? 0.4,
    // Mọi việc ở đây là ngắn/đơn giản (JSON nhỏ, lời chúc, đọc đơn thuốc). Model "suy luận" như Qwen3.7 mặc định BẬT thinking: với max_tokens ~400
    // toàn bộ token bị suy luận ăn hết → nội dung rỗng (đã gặp khi thử thật) và tốn tiền. Tắt hẳn; model không có tham số này thì bị bỏ qua.
    reasoning: { enabled: false },
    ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
  }, opts)
  const text = data.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) throw new OpenRouterError('Phản hồi rỗng', 200, false)
  return { text, costUsd }
}
