import { query, queryOne } from '../../config/db'
import { todayISO, addDaysISO, parseISO } from '../../utils/dateUtils'
import { solarToLunar } from '../../utils/lunarCalendar'
import { getOccurrences } from '../../routes/calendar'
import { ensureLogsForUser } from '../medicationLogs'
import { notifyAssistantAlert } from '../careAlerts'
import { normalize } from './normalize'
import { detectDanger, type DangerKind } from './safety'
import { classify } from './intents'
import { DISCLAIMER, matchFaq } from './faq'

/**
 * Trợ lý hỏi–đáp cho ông bà — KHÔNG dùng LLM (ADR-0010, giai đoạn 3B). Quy trình cố định, dễ kiểm chứng:
 *   1) lớp an toàn (dấu hiệu nguy hiểm → hướng dẫn gọi 115 + báo con cháu, KHÔNG trả lời thường);
 *   2) câu hỏi về DỮ LIỆU CỦA CHÍNH HỌ (lịch, giờ uống thuốc, thuốc còn lại, nước, ngày Âm) — đọc từ DB;
 *   3) xin tư vấn liều/uống chung thuốc → từ chối lịch sự, chuyển bác sĩ/dược sĩ;
 *   4) FAQ sức khỏe soạn sẵn (chỉ khi ASSISTANT_HEALTH_FAQ=1 — chờ bác sĩ duyệt), luôn kèm cảnh báo "chỉ để tham khảo";
 *   5) không hiểu → đề nghị nhắn con cháu (ông bà bấm đồng ý mới gửi).
 */
export interface AssistantAction { type: 'call' | 'forward' | 'open'; label: string; phone?: string; path?: string }
export type AnswerKind = 'info' | 'emergency' | 'deferred' | 'unknown'
export interface AssistantAnswer {
  intent: string
  kind: AnswerKind
  text: string
  /** Cảnh báo "chỉ để tham khảo" — có với mọi câu trả lời về sức khỏe. */
  disclaimer: string | null
  actions: AssistantAction[]
  /** Đã báo con cháu (chỉ với tình huống nguy hiểm). */
  notified: boolean
}
export interface AssistantContext { userId: string; familyId: string; text: string; healthFaqEnabled: boolean }

const CALL_115: AssistantAction = { type: 'call', label: 'Gọi 115 cấp cứu', phone: '115' }
const FORWARD: AssistantAction = { type: 'forward', label: 'Nhắn con cháu giúp ông bà' }

/** Con cháu của gia đình có số điện thoại (để hiện nút gọi). */
async function caregiverCalls(familyId: string, userId: string): Promise<AssistantAction[]> {
  const rows = await query<{ name: string | null; phone: string | null }>(
    `SELECT u.name, COALESCE(u.contact_phone, u.phone) AS phone
     FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
     WHERE fm.family_id=? AND fm.user_id<>? AND fm.role IN ('admin','member') AND u.role<>'elder'
     ORDER BY fm.joined_at ASC LIMIT 4`,
    [familyId, userId],
  )
  return rows.filter(r => !!r.phone).map(r => ({ type: 'call' as const, label: `Gọi ${r.name?.trim() || 'con cháu'}`, phone: r.phone as string }))
}

function base(intent: string, kind: AnswerKind, text: string, extra: Partial<AssistantAnswer> = {}): AssistantAnswer {
  return { intent, kind, text, disclaimer: null, actions: [], notified: false, ...extra }
}

async function handleDanger(kind: DangerKind, ctx: AssistantContext): Promise<AssistantAnswer> {
  const notified = await notifyAssistantAlert(ctx.userId, kind)
  const calls = await caregiverCalls(ctx.familyId, ctx.userId)
  const tell = notified ? 'Con đã báo cho con cháu rồi ạ.' : 'Ông bà cũng gọi ngay cho con cháu nhé.'
  if (kind === 'self_harm') {
    return base('danger_self_harm', 'emergency',
      'Con rất lo cho ông bà. Ông bà đừng ở một mình lúc này nhé. Ông bà gọi ngay cho con cháu hoặc người thân bên cạnh, và nếu thấy nguy hiểm thì gọi 115 ạ. ' + tell,
      { actions: [...calls, CALL_115], notified })
  }
  if (kind === 'overdose') {
    return base('danger_overdose', 'emergency',
      'Uống nhầm hoặc uống quá nhiều thuốc cần được kiểm tra ngay ạ. Ông bà gọi 115 hoặc đến cơ sở y tế gần nhất, mang theo vỏ hộp thuốc. ' + tell,
      { actions: [CALL_115, ...calls], notified })
  }
  return base('danger_emergency', 'emergency',
    'Ông bà đừng chờ ạ. Những dấu hiệu này có thể rất nguy hiểm. Ông bà hãy gọi 115 ngay, hoặc nhờ người bên cạnh đưa đến bệnh viện gần nhất. ' + tell,
    { actions: [CALL_115, ...calls], notified })
}

async function nextMedication(ctx: AssistantContext): Promise<AssistantAnswer> {
  const date = todayISO()
  await ensureLogsForUser(ctx.userId, date)
  const logs = await query<{ scheduled_time: string; status: string; medication_name: string; dosage: string | null }>(
    `SELECT l.scheduled_time, l.status, m.medication_name, m.dosage
     FROM medication_logs l INNER JOIN medications m ON l.medication_id = m.id
     WHERE l.user_id=? AND l.log_date=? ORDER BY l.scheduled_time ASC`, [ctx.userId, date])
  if (logs.length === 0) return base('medication_next', 'info', 'Con chưa thấy lịch uống thuốc nào của ông bà hôm nay. Con cháu có thể thêm lịch giúp ông bà ạ.')
  const next = logs.find(l => l.status === 'pending')
  if (!next) return base('medication_next', 'info', 'Hôm nay ông bà đã uống đủ thuốc rồi ạ. Giỏi quá!')
  return base('medication_next', 'info', `Liều thuốc kế tiếp của ông bà là lúc ${next.scheduled_time}: ${next.medication_name}${next.dosage ? `, ${next.dosage}` : ''}.`,
    { actions: [{ type: 'open', label: 'Mở màn hình Hôm nay', path: '/elder-home' }] })
}

async function remainingMedication(ctx: AssistantContext): Promise<AssistantAnswer> {
  const rows = await query<{ medication_name: string; quantity_remaining: number }>(
    'SELECT medication_name, quantity_remaining FROM medications WHERE user_id=? AND is_active=1 AND quantity_remaining IS NOT NULL ORDER BY quantity_remaining ASC LIMIT 5', [ctx.userId])
  if (rows.length === 0) return base('medication_remaining', 'info', 'Con chưa có thông tin số thuốc còn lại của ông bà. Con cháu có thể ghi số viên thuốc giúp ông bà ạ.')
  const list = rows.map(r => `${r.medication_name} còn ${r.quantity_remaining} viên`).join('; ')
  return base('medication_remaining', 'info', `${list}.`)
}

async function waterStatus(ctx: AssistantContext): Promise<AssistantAnswer> {
  const r = await queryOne<{ water_intake_ml: number | null; water_goal_ml: number | null }>(
    'SELECT water_intake_ml, water_goal_ml FROM health_records WHERE user_id=? AND record_date=?', [ctx.userId, todayISO()])
  const ml = r?.water_intake_ml ?? 0
  const goal = r?.water_goal_ml ?? 2000
  return base('water', 'info', ml === 0 ? `Hôm nay ông bà chưa ghi lần uống nước nào. Mục tiêu là ${goal} ml ạ.` : `Hôm nay ông bà đã uống ${ml} ml, mục tiêu là ${goal} ml ạ.`,
    { actions: [{ type: 'open', label: 'Mở màn hình Hôm nay', path: '/elder-home' }] })
}

async function schedule(ctx: AssistantContext): Promise<AssistantAnswer> {
  const today = todayISO()
  const events = await getOccurrences(ctx.familyId, ctx.userId, today, addDaysISO(today, 7))
  if (events.length === 0) return base('schedule', 'info', 'Trong 7 ngày tới nhà mình chưa có sự kiện nào ạ.')
  const parts = events.slice(0, 3).map(e => (e.days_until === 0 ? `hôm nay là ${e.title}` : e.days_until === 1 ? `ngày mai là ${e.title}` : `còn ${e.days_until} ngày nữa là ${e.title}`))
  return base('schedule', 'info', `${parts.join('; ')}.`.replace(/^./, c => c.toUpperCase()), { actions: [{ type: 'open', label: 'Mở lịch', path: '/calendar' }] })
}

function lunarToday(): AssistantAnswer {
  const { year, month, day } = parseISO(todayISO())
  const l = solarToLunar(year, month, day)
  return base('lunar_today', 'info', `Hôm nay là ngày ${l.lunarDay} tháng ${l.lunarMonth}${l.isLeapMonth ? ' nhuận' : ''} âm lịch ạ.`)
}

export async function answerQuestion(ctx: AssistantContext): Promise<AssistantAnswer> {
  const n = normalize(ctx.text)

  // 1) An toàn trước hết
  const danger = detectDanger(n)
  if (danger) return handleDanger(danger, ctx)

  // 2–3) Ý định
  const intent = classify(n)
  switch (intent) {
    case 'greeting': return base('greeting', 'info', 'Con chào ông bà ạ. Ông bà cần con giúp gì ạ? Ông bà có thể hỏi về lịch, giờ uống thuốc, hoặc nhờ con nhắn con cháu.')
    case 'thanks': return base('thanks', 'info', 'Dạ, không có gì ạ.')
    case 'lunar_today': return lunarToday()
    case 'schedule': return schedule(ctx)
    case 'medication_next': return nextMedication(ctx)
    case 'medication_remaining': return remainingMedication(ctx)
    case 'water': return waterStatus(ctx)
    case 'call_family': {
      const calls = await caregiverCalls(ctx.familyId, ctx.userId)
      return calls.length > 0
        ? base('call_family', 'info', 'Ông bà bấm nút bên dưới để gọi ạ.', { actions: calls })
        : base('call_family', 'info', 'Con chưa có số điện thoại của con cháu. Con cháu có thể thêm số ở trang Thành viên ạ.')
    }
    case 'medication_advice':
      return base('medication_advice', 'deferred',
        'Về liều lượng, uống chung thuốc hay ngừng thuốc, ông bà hỏi bác sĩ hoặc dược sĩ cho chắc chắn ạ, con không tự tư vấn được. Ông bà có muốn con nhắn câu hỏi này cho con cháu không?',
        { disclaimer: DISCLAIMER, actions: [FORWARD] })
    default: break
  }

  // 4) FAQ sức khỏe (đã bật + đã có bác sĩ duyệt)
  const faq = matchFaq(n)
  if (faq) {
    if (ctx.healthFaqEnabled) return base(`faq:${faq.id}`, 'info', faq.answer, { disclaimer: DISCLAIMER })
    return base('faq_disabled', 'deferred',
      'Câu hỏi về sức khỏe này con xin phép chuyển cho con cháu hoặc ông bà hỏi bác sĩ ạ. Ông bà có muốn con nhắn câu hỏi này cho con cháu không?',
      { disclaimer: DISCLAIMER, actions: [FORWARD] })
  }

  // 5) Không hiểu
  return base('unknown', 'unknown', 'Con chưa hiểu ý ông bà ạ. Ông bà nói lại giúp con, hoặc con nhắn câu hỏi này cho con cháu nhé?', { actions: [FORWARD] })
}
