import { query } from '../config/db'
import { ensureLogsForUser, nowHHMMVN } from './medicationLogs'
import { getOccurrences } from '../routes/calendar'
import { todayISO, addDaysISO } from '../utils/dateUtils'

/**
 * "Nhiệm vụ hôm nay" ở Trang chủ Con cháu (TASK-058). Mọi nhiệm vụ được TÍNH TỪ DỮ LIỆU THẬT mỗi lần gọi
 * (không có danh sách nhiệm vụ lưu sẵn, không số liệu giả):
 *   - medication : liều thuốc hôm nay của ông bà còn `pending` / đã `missed` (ông bà tự bấm "đã uống" thì liều
 *                  đổi trạng thái và nhiệm vụ tự biến mất — con cháu KHÔNG thể tích hộ, giữ đúng luật PUT logs).
 *   - checkin    : ông bà báo "cần gọi" (call_me) hoặc "mệt" (tired) trong 24 giờ qua; tự biến mất khi ông bà báo
 *                  lại trạng thái khác / quá 24 giờ.
 *   - todo       : việc cần làm (event_todos) chưa xong của các sự kiện trong 14 ngày tới mà người xem thấy được.
 * Với `medication` và `checkin`, con cháu bấm "đã nhắc / đã gọi" → lưu ở `task_acks` (dùng chung cả gia đình, theo
 * ngày) để người khác thấy ai đã lo, khỏi nhắc trùng. Với `todo`, tích hoàn thành là sửa đúng `event_todos.is_done`.
 * Chỉ lấy ông bà ĐANG chia sẻ sức khỏe (users.share_health=1) — đồng bộ với /dashboard (F-007).
 */

export type HomeTaskType = 'medication' | 'checkin' | 'todo'
export type HomeTaskState = 'open' | 'acked'

export interface HomeTask {
  key: string
  type: HomeTaskType
  title: string
  subtitle: string
  person_id: string | null
  person_name: string | null
  /** true = đã trễ giờ / khẩn (xếp lên đầu, tô đỏ) */
  urgent: boolean
  state: HomeTaskState
  /** 'ack' = bấm "đã nhắc"; 'todo' = tích xong việc thật (PUT event todo); null = chỉ xem */
  completable: 'ack' | 'todo' | null
  acked_by_name: string | null
  acked_at: string | null
  event_id: string | null
  todo_id: string | null
}

export interface HomeTasksResult {
  date: string
  tasks: HomeTask[]
  summary: { open: number; acked: number }
}

const MAX_TODOS = 12
const MAX_TASKS = 40

interface ElderRow { id: string; name: string | null }
interface MedRow { id: string; user_id: string; scheduled_time: string; status: 'pending' | 'missed'; medication_name: string; dosage: string | null }
interface CheckinRow { id: string; name: string | null; health_status: 'tired' | 'call_me'; status_epoch: number | string }
interface TodoRow { id: string; event_id: string; title: string }
interface AckRow { task_key: string; acked_by_name: string | null; acked_at: string | Date | null }

const placeholders = (n: number) => Array(n).fill('?').join(',')
const shortName = (n: string | null) => (n && n.trim()) || 'Người thân'

function whenLabel(daysUntil: number): string {
  if (daysUntil <= 0) return 'Hôm nay'
  if (daysUntil === 1) return 'Ngày mai'
  return `Còn ${daysUntil} ngày`
}

export async function buildHomeTasks(fid: string, viewerId: string): Promise<HomeTasksResult> {
  const date = todayISO()
  const now = nowHHMMVN()
  const tasks: HomeTask[] = []

  // ── Ông bà đang chia sẻ sức khỏe ─────────────────────────────────────────────
  const elders = await query<ElderRow>(
    `SELECT u.id, u.name FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
     WHERE fm.family_id=? AND fm.role='elder' AND u.share_health=1 ORDER BY u.name ASC`, [fid])

  if (elders.length > 0) {
    const ids = elders.map(e => e.id)
    for (const id of ids) await ensureLogsForUser(id, date) // sinh log còn thiếu (INSERT IGNORE — an toàn gọi lặp)
    const byId = new Map(elders.map(e => [e.id, e]))

    const meds = await query<MedRow>(
      `SELECT l.id, l.user_id, l.scheduled_time, l.status, m.medication_name, m.dosage
       FROM medication_logs l INNER JOIN medications m ON m.id = l.medication_id
       WHERE l.user_id IN (${placeholders(ids.length)}) AND l.log_date=? AND l.status IN ('pending','missed')
       ORDER BY l.scheduled_time ASC`, [...ids, date])
    for (const l of meds) {
      const name = shortName(byId.get(l.user_id)?.name ?? null)
      const late = l.status === 'missed' || l.scheduled_time < now
      tasks.push({
        key: `med:${l.id}`, type: 'medication',
        title: `Nhắc ${name} uống ${l.medication_name}`,
        subtitle: `${l.scheduled_time}${l.dosage ? ` · ${l.dosage}` : ''}${late ? ' · Đã trễ giờ' : ''}`,
        person_id: l.user_id, person_name: name, urgent: late, state: 'open', completable: 'ack',
        acked_by_name: null, acked_at: null, event_id: null, todo_id: null,
      })
    }

    // Ông bà báo "cần gọi"/"mệt" trong 24 giờ qua (so sánh bằng SQL cùng múi giờ với lúc ghi NOW() — tránh lệch 7 giờ ở JS)
    const checkins = await query<CheckinRow>(
      `SELECT u.id, u.name, u.health_status, UNIX_TIMESTAMP(u.health_status_at) AS status_epoch
       FROM users u WHERE u.id IN (${placeholders(ids.length)}) AND u.health_status IN ('tired','call_me')
         AND u.health_status_at IS NOT NULL AND u.health_status_at >= NOW() - INTERVAL 24 HOUR`, ids)
    for (const c of checkins) {
      const name = shortName(c.name)
      const callMe = c.health_status === 'call_me'
      tasks.push({
        key: `checkin:${c.id}:${Number(c.status_epoch)}`, type: 'checkin',
        title: callMe ? `Gọi cho ${name}` : `Hỏi thăm ${name}`,
        subtitle: callMe ? `${name} vừa bấm "Gọi cho tôi"` : `${name} báo hôm nay thấy mệt`,
        person_id: c.id, person_name: name, urgent: callMe, state: 'open', completable: 'ack',
        acked_by_name: null, acked_at: null, event_id: null, todo_id: null,
      })
    }
  }

  // ── Việc cần làm của sự kiện sắp tới (đúng quyền: sự kiện riêng tư của người khác không lộ) ──
  const occ = (await getOccurrences(fid, viewerId, date, addDaysISO(date, 14), false))
    .filter(o => o.family_id === fid && !o.is_holiday)
  if (occ.length > 0) {
    const nearest = new Map<string, { title: string; days: number }>()
    for (const o of occ) {
      const cur = nearest.get(o.id)
      if (!cur || o.days_until < cur.days) nearest.set(o.id, { title: o.title, days: o.days_until })
    }
    const eventIds = [...nearest.keys()]
    const todos = await query<TodoRow>(
      `SELECT t.id, t.event_id, t.title FROM event_todos t
       WHERE t.event_id IN (${placeholders(eventIds.length)}) AND t.is_done=0
       ORDER BY t.sort_order ASC, t.created_at ASC`, eventIds)
    const withDays = todos
      .map(t => ({ t, ev: nearest.get(t.event_id)! }))
      .sort((a, b) => a.ev.days - b.ev.days)
      .slice(0, MAX_TODOS)
    for (const { t, ev } of withDays) {
      tasks.push({
        key: `todo:${t.id}`, type: 'todo', title: t.title,
        subtitle: `${ev.title} · ${whenLabel(ev.days)}`,
        person_id: null, person_name: null, urgent: ev.days <= 1, state: 'open', completable: 'todo',
        acked_by_name: null, acked_at: null, event_id: t.event_id, todo_id: t.id,
      })
    }
  }

  // ── Dấu "đã nhắc / đã gọi" của cả gia đình trong ngày ─────────────────────────
  const acks = await query<AckRow>(
    `SELECT a.task_key, u.name AS acked_by_name, a.acked_at FROM task_acks a LEFT JOIN users u ON u.id = a.acked_by
     WHERE a.family_id=? AND a.task_date=?`, [fid, date])
  const ackMap = new Map(acks.map(a => [a.task_key, a]))
  for (const t of tasks) {
    const a = t.completable === 'ack' ? ackMap.get(t.key) : undefined
    if (a) {
      t.state = 'acked'
      t.acked_by_name = a.acked_by_name
      t.acked_at = a.acked_at instanceof Date ? a.acked_at.toISOString() : (a.acked_at ?? null)
    }
  }

  // Việc còn mở + khẩn lên trước; việc đã nhắc xuống cuối.
  const rank = (t: HomeTask) => (t.state === 'acked' ? 2 : 0) + (t.urgent ? 0 : 1)
  tasks.sort((a, b) => rank(a) - rank(b))
  const out = tasks.slice(0, MAX_TASKS)
  return {
    date,
    tasks: out,
    summary: { open: out.filter(t => t.state === 'open').length, acked: out.filter(t => t.state === 'acked').length },
  }
}

/** Khoá nhiệm vụ có thể "đã nhắc" — chỉ nhận loại medication/checkin, độ dài/ký tự hợp lệ. */
export const ACK_KEY_RE = /^(med|checkin):[A-Za-z0-9_-]{1,64}(:\d{1,12})?$/
