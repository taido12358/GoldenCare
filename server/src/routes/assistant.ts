import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { answerQuestion } from '../services/assistant/answer'
import { forwardQuestionToFamily } from '../services/careAlerts'
import { isTTSEnabled, synthesizeToFile, findAudioFile } from '../services/ttsService'
import { logger } from '../utils/logger'

const router = Router()

const MAX_TEXT = 300
const askLimiter = rateLimit({ windowMs: 10 * 60_000, max: 40, message: 'Ông bà hỏi nhanh quá, xin đợi một chút rồi hỏi lại ạ.' })
const forwardLimiter = rateLimit({ windowMs: 10 * 60_000, max: 10, message: 'Ông bà đã nhắn nhiều lần rồi ạ, xin đợi một chút.' })

/** Gia đình dùng để trả lời: family_id người dùng gửi (phải thuộc về họ) hoặc gia đình đầu tiên của họ. */
async function resolveFamily(userId: string, requested: unknown): Promise<string | null> {
  if (typeof requested === 'string' && requested) {
    const row = await queryOne<{ family_id: string }>('SELECT family_id FROM family_members WHERE family_id=? AND user_id=?', [requested, userId])
    return row?.family_id ?? null
  }
  const first = await queryOne<{ family_id: string }>('SELECT family_id FROM family_members WHERE user_id=? ORDER BY joined_at ASC LIMIT 1', [userId])
  return first?.family_id ?? null
}

function readText(body: unknown): string | null {
  const t = (body as { text?: unknown })?.text
  if (typeof t !== 'string') return null
  const s = t.trim()
  return s.length > 0 && s.length <= MAX_TEXT ? s : null
}

/** Giọng đọc (Supertonic) nếu bật — cache theo nội dung; quá 12 giây thì bỏ (web tự đọc bằng speechSynthesis). */
async function speechUrl(text: string): Promise<string | null> {
  if (!isTTSEnabled()) return null
  try {
    const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
    const base = `voice-assistant-${createHash('sha1').update(text).digest('hex').slice(0, 16)}`
    const publicBase = (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '')
    const cachedFile = findAudioFile(uploadsDir, base)
    if (cachedFile) return `${publicBase}/static/${cachedFile}`
    const file = await Promise.race([
      synthesizeToFile(text, uploadsDir, base),
      new Promise<null>(resolve => setTimeout(() => resolve(null), 12_000)),
    ])
    return file ? `${publicBase}/static/${file}` : null
  } catch {
    return null
  }
}

// POST /v1/assistant/ask { text, family_id? } — hỏi trợ lý (không LLM: an toàn → dữ liệu của chính họ → FAQ → chuyển con cháu).
router.post('/ask', requireAuth, askLimiter, async (req: Request, res: Response): Promise<void> => {
  const text = readText(req.body)
  if (!text) { res.status(400).json({ success: false, error: `Ông bà hãy nói hoặc gõ câu hỏi (tối đa ${MAX_TEXT} ký tự) ạ` }); return }
  const familyId = await resolveFamily(req.user!.id, (req.body as { family_id?: unknown }).family_id)
  if (!familyId) { res.status(403).json({ success: false, error: 'Bạn chưa thuộc gia đình nào' }); return }

  const answer = await answerQuestion({ userId: req.user!.id, familyId, text, healthFaqEnabled: process.env.ASSISTANT_HEALTH_FAQ === '1' })

  // Nhật ký để mở rộng FAQ: chỉ giữ NỘI DUNG khi trợ lý không hiểu / chuyển bác sĩ (xem migration 025)
  const keepText = answer.kind === 'unknown' || answer.kind === 'deferred'
  void query('INSERT INTO assistant_queries (id, user_id, family_id, intent, kind, text) VALUES (?, ?, ?, ?, ?, ?)',
    [uuid(), req.user!.id, familyId, answer.intent.slice(0, 60), answer.kind, keepText ? text.slice(0, MAX_TEXT) : null])
    .catch(err => logger.warn('[ASSISTANT] không ghi được nhật ký:', err instanceof Error ? err.message : String(err)))

  const audio_url = await speechUrl(answer.text)
  res.json({ success: true, data: { ...answer, audio_url } })
})

// POST /v1/assistant/forward { text } — ông bà CHỦ ĐỘNG bấm "Nhắn con cháu": gửi câu hỏi tới con cháu trong gia đình.
router.post('/forward', requireAuth, forwardLimiter, async (req: Request, res: Response): Promise<void> => {
  const text = readText(req.body)
  if (!text) { res.status(400).json({ success: false, error: 'Câu cần nhắn không hợp lệ' }); return }
  const sent = await forwardQuestionToFamily(req.user!.id, text)
  res.json({ success: true, data: { sent, message: sent ? 'Con đã nhắn cho con cháu rồi ạ.' : 'Con chưa nhắn được — ông bà gọi điện cho con cháu giúp con nhé.' } })
})

export default router
