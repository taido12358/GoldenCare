import { query, queryOne } from '../config/db'
import { ensureLogsForUser, nowHHMMVN } from './medicationLogs'
import { getOccurrences } from '../routes/calendar'
import { todayISO, addDaysISO } from '../utils/dateUtils'

// Tách từ server/src/routes/today.ts (route GET /families/:fid/members/:uid/today) để dùng lại được
// cho API tổng hợp cross-nhánh (ADR-0012, TASK-018: GET /family-groups/:gid/elders/today) — cùng 1
// logic gom "Hôm nay" cho 1 người, không viết lại lần 2.

interface MedLog { id: string; medication_id: string; scheduled_time: string; status: 'pending' | 'taken' | 'skipped' | 'missed'; taken_at: string | null; medication_name: string; dosage: string | null; photo_url: string | null }

export interface TodaySummary {
  date: string
  person: { id: string; name: string | null; role: string }
  medications: {
    total: number
    taken: number
    missed: number
    next: (MedLog & { is_overdue: boolean }) | null
    logs: MedLog[]
  }
  water: { ml: number; goal_ml: number }
  steps: { steps: number; goal: number } | null
  events: ReturnType<typeof mapEvent>[]
  unread_greetings: number | null
}

function mapEvent(e: Awaited<ReturnType<typeof getOccurrences>>[number]) {
  return {
    id: e.id, title: e.title, event_type: e.event_type, solar_date: e.solar_date, days_until: e.days_until,
    lunar_day: e.lunar_day, lunar_month: e.lunar_month, is_holiday: e.is_holiday, category_icon: e.category_icon,
  }
}

/**
 * Gom "Hôm nay" cho 1 người (uid, thành viên của gia đình fid): thuốc, nước, bước chân, sự kiện sắp
 * tới 7 ngày, lời chúc chưa đọc (chỉ khi viewerId === uid — người khác không cần biết ông bà còn lời
 * chúc chưa đọc). Không kiểm tra quyền ở đây — nơi gọi (route) tự chịu trách nhiệm xác thực trước.
 * `person` do nơi gọi truyền vào (đã có sẵn từ query riêng của route/endpoint đó — vd today.ts đã
 * query để kiểm tra quyền, familyGroups.ts đã query lúc liệt kê ông bà trong dòng họ) — tránh query
 * lặp lần 2 không cần thiết cho cùng 1 dữ liệu.
 */
export async function buildTodaySummary(
  fid: string, uid: string, date: string, viewerId: string,
  person: { id: string; name: string | null; role: string },
): Promise<TodaySummary> {
  await ensureLogsForUser(uid, date) // sinh log thuốc còn thiếu (INSERT IGNORE — an toàn gọi lặp)
  const logs = await query<MedLog>(
    `SELECT l.id, l.medication_id, l.scheduled_time, l.status, l.taken_at, m.medication_name, m.dosage, m.photo_url
     FROM medication_logs l INNER JOIN medications m ON l.medication_id = m.id
     WHERE l.user_id=? AND l.log_date=? ORDER BY l.scheduled_time ASC`, [uid, date])
  const now = nowHHMMVN()
  const isToday = date === todayISO()
  const pending = logs.filter(l => l.status === 'pending')
  const next = pending[0] ?? null

  const record = await queryOne<{ steps: number | null; step_goal: number | null; water_intake_ml: number | null; water_goal_ml: number | null }>(
    'SELECT steps, step_goal, water_intake_ml, water_goal_ml FROM health_records WHERE user_id=? AND record_date=?', [uid, date])

  const occ = await getOccurrences(fid, viewerId, date, addDaysISO(date, 7))
  const events = occ.slice(0, 6).map(mapEvent)

  let unreadGreetings: number | null = null
  if (uid === viewerId) {
    const row = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM greetings WHERE receiver_id=? AND family_id=? AND read_at IS NULL', [uid, fid])
    unreadGreetings = Number(row?.n ?? 0)
  }

  return {
    date,
    person,
    medications: {
      total: logs.length,
      taken: logs.filter(l => l.status === 'taken').length,
      missed: logs.filter(l => l.status === 'missed').length,
      next: next ? { ...next, is_overdue: isToday && next.scheduled_time < now } : null,
      logs,
    },
    water: { ml: record?.water_intake_ml ?? 0, goal_ml: record?.water_goal_ml ?? 2000 },
    // Web không tự đo bước chân: null khi chưa có dữ liệu để giao diện ẩn thẻ thay vì hiện "0 bước" gây lo lắng.
    steps: record && (record.steps ?? 0) > 0 ? { steps: record.steps ?? 0, goal: record.step_goal ?? 8000 } : null,
    events,
    unread_greetings: unreadGreetings,
  }
}
