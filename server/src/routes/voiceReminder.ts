/**
 * Nhắc bằng giọng nói (Commad.md #8).
 * Tổng hợp câu nhắc cho hôm nay (vd "Hôm nay là ngày giỗ ông.") + audio qua Supertonic.
 * Mount dưới /v1/families.
 */
import { Router, Request, Response, NextFunction } from 'express'
import path from 'path'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { getOccurrences } from './calendar'
import { todayISO, addDaysISO, parseISO } from '../utils/dateUtils'
import { synthesizeToFile, isTTSEnabled } from '../services/ttsService'
import { rateLimit } from '../middleware/rateLimit'

const router = Router()

const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')

interface OccLite {
  title: string
  event_type: string
  solar_date: string
  days_until: number
}

/** Soạn câu nhắc giọng nói cho hôm nay từ danh sách sự kiện. */
export function buildVoiceText(todayEvents: OccLite[], soonEvents: OccLite[]): string {
  const { day, month } = parseISO(todayISO())
  const dateStr = `ngày ${day} tháng ${month}`

  if (todayEvents.length > 0) {
    const parts = todayEvents.map(e => {
      if (e.event_type === 'death_anniversary') return `ngày giỗ ${stripLead(e.title)}`
      if (e.event_type === 'birthday') return `sinh nhật ${stripLead(e.title)}`
      if (e.event_type === 'holiday') return e.title
      return e.title
    })
    return `Chào buổi sáng cả nhà. Hôm nay, ${dateStr}, là ${joinVi(parts)}. Cả nhà mình nhớ chuẩn bị nhé.`
  }

  if (soonEvents.length > 0) {
    const e = soonEvents[0]
    const when = e.days_until === 1 ? 'ngày mai' : `còn ${e.days_until} ngày nữa`
    return `Chào buổi sáng cả nhà. Hôm nay ${dateStr}. Sắp tới, ${when}, sẽ có ${e.title}. Cả nhà mình chuẩn bị dần nhé.`
  }

  return `Chào buổi sáng cả nhà. Hôm nay ${dateStr}, gia đình mình không có sự kiện nào đặc biệt. Chúc cả nhà một ngày vui khỏe.`
}

/** Bỏ tiền tố "Giỗ "/"Sinh nhật " để câu đọc tự nhiên hơn. */
function stripLead(title: string): string {
  return title.replace(/^(giỗ|sinh nhật|lễ)\s+/i, '').trim() || title
}

function joinVi(parts: string[]): string {
  if (parts.length === 1) return parts[0]
  return parts.slice(0, -1).join(', ') + ' và ' + parts[parts.length - 1]
}

function publicUrl(fileName: string): string {
  const base = (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '')
  return `${base}/static/${fileName}`
}

/** Soạn (và lưu cache) câu nhắc + audio cho 1 gia đình vào ngày `date`. */
export async function ensureVoiceReminder(
  familyId: string,
  userId: string,
  date: string,
  regenerate = false,
): Promise<{ text: string; audio_url: string | null; date: string }> {
  const cached = await queryOne<{ id: string; text: string; audio_url: string | null }>(
    'SELECT id, text, audio_url FROM voice_reminders WHERE family_id=? AND reminder_date=?',
    [familyId, date],
  )
  // Dùng cache nếu đã có; nhưng nếu bật TTS mà cache chưa có audio thì tạo lại audio.
  if (cached && !regenerate && (cached.audio_url || !isTTSEnabled())) {
    return { text: cached.text, audio_url: cached.audio_url, date }
  }

  // Bug thật (rò rỉ riêng tư): audio/text ở đây được CACHE DÙNG CHUNG cho cả gia đình theo
  // (family_id, date) — không theo user (xem UNIQUE KEY voice_reminders). Trước đây gọi
  // getOccurrences(familyId, userId, ...) không truyền publicOnly, nên câu nhắc được tạo lần ĐẦU
  // TIÊN trong ngày sẽ lẫn cả sự kiện RIÊNG TƯ của đúng người gọi request đó — mọi người khác
  // trong gia đình gọi API sau đó nhận lại NGUYÊN VĂN cache này (kể cả không phải người tạo sự
  // kiện riêng tư đó), lộ thông tin riêng tư qua giọng đọc chung. Bắt buộc publicOnly=true — nội
  // dung dùng chung tuyệt đối không được chứa sự kiện riêng tư của bất kỳ ai.
  const todayEvents = (await getOccurrences(familyId, userId, date, date, true, true)) as unknown as OccLite[]
  const soonEvents = (await getOccurrences(familyId, userId, addDaysISO(date, 1), addDaysISO(date, 14), true, true)) as unknown as OccLite[]
  const text = buildVoiceText(todayEvents, soonEvents)

  let audioUrl: string | null = cached?.audio_url ?? null
  // Nội dung không đổi và đã có audio → không tổng hợp lại (TTS tuần tự, chậm và tốn CPU; cron 08:00
  // và `?refresh=1` trước đây luôn tổng hợp lại dù câu nhắc y hệt).
  const unchanged = !!cached && cached.text === text && !!cached.audio_url
  if (isTTSEnabled() && !unchanged && (regenerate || !audioUrl)) {
    const fileName = await synthesizeToFile(text, uploadsDir, `voice-${familyId}-${date}`)
    audioUrl = fileName ? publicUrl(fileName) : null
  }

  await query(
    `INSERT INTO voice_reminders (id, family_id, reminder_date, text, audio_url)
     VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE text=VALUES(text), audio_url=VALUES(audio_url)`,
    [uuid(), familyId, date, text, audioUrl],
  )
  return { text, audio_url: audioUrl, date }
}

// `?refresh=1` ép soạn lại (có thể kích hoạt 1 lượt tổng hợp TTS nặng CPU) — trước đây không
// giới hạn nên 1 người dùng có thể spam làm nghẽn hàng đợi TTS dùng chung. Chỉ áp giới hạn cho
// request có refresh; lượt đọc cache bình thường không bị ảnh hưởng.
const refreshLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 5 })
function limitRefresh(req: Request, res: Response, next: NextFunction): void {
  if (req.query.refresh === '1') { refreshLimiter(req, res, next); return }
  next()
}

// GET /v1/families/:fid/voice-reminder/today
router.get('/:fid/voice-reminder/today', requireAuth, requireFamilyMember, limitRefresh, async (req: Request, res: Response): Promise<void> => {
  const regenerate = req.query.refresh === '1'
  const result = await ensureVoiceReminder(req.params.fid, req.user!.id, todayISO(), regenerate)
  res.json({ success: true, data: { reminder: result, tts_enabled: isTTSEnabled() } })
})

export default router
