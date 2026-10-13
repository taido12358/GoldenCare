import { v4 as uuid } from 'uuid'
import { query } from '../config/db'
import { parseReminderTimes } from '../utils/reminderTimes'

/**
 * Nhật ký uống thuốc — helper dùng chung giữa route GET /health/medications/today
 * (sinh lazy khi có người mở app) và cron server (sinh chủ động để việc theo dõi
 * "bỏ lỡ liều" vẫn chính xác kể cả khi ông bà không mở app cả ngày).
 */

/** Giờ hiện tại theo VN (+7) dạng HH:MM — không phụ thuộc múi giờ máy chủ. */
export function nowHHMMVN(): string {
  const vn = new Date(Date.now() + 7 * 3600 * 1000)
  return vn.toISOString().slice(11, 16)
}

/** Sinh log 'pending' còn thiếu cho MỘT người trong một ngày (INSERT IGNORE — an toàn gọi lặp). */
export async function ensureLogsForUser(userId: string, date: string): Promise<void> {
  const meds = await query<{ id: string; reminder_times: unknown }>(
    `SELECT id, reminder_times FROM medications
     WHERE user_id=? AND is_active=1 AND start_date<=? AND (end_date IS NULL OR end_date>=?)`,
    [userId, date, date]
  )
  const rows: unknown[][] = []
  for (const m of meds) {
    // parseReminderTimes loại phần tử không hợp lệ thay vì ném ngoại lệ — thuốc hỏng chỉ bị bỏ qua
    for (const t of parseReminderTimes(m.reminder_times)) rows.push([uuid(), m.id, userId, t, date, 'pending'])
  }
  for (let i = 0; i < rows.length; i += LOG_INSERT_BATCH) {
    const batch = rows.slice(i, i + LOG_INSERT_BATCH)
    await query(
      `INSERT IGNORE INTO medication_logs (id, medication_id, user_id, scheduled_time, log_date, status) VALUES ${batch.map(() => '(?,?,?,?,?,?)').join(',')}`,
      batch.flat()
    )
  }
}

/** Sinh log 'pending' còn thiếu cho TẤT CẢ người có thuốc đang áp dụng trong ngày (cron). */
// Số dòng tối đa mỗi câu INSERT gộp (6 tham số/dòng → 3000 tham số, dưới giới hạn 65535 của MySQL).
const LOG_INSERT_BATCH = 500

/**
 * Trước đây: 1 truy vấn thuốc cho MỖI người + 1 INSERT cho MỖI (thuốc × giờ) → N+1 round-trip tăng
 * tuyến tính theo số người dùng, chạy mỗi 30 phút trong tiến trình Node duy nhất. Nay: 1 truy vấn lấy
 * toàn bộ thuốc còn hiệu lực + INSERT IGNORE gộp theo lô. Kết quả (dòng log được tạo) không đổi.
 */
export async function ensureLogsForAllUsers(date: string): Promise<number> {
  const meds = await query<{ id: string; user_id: string; reminder_times: unknown }>(
    `SELECT id, user_id, reminder_times FROM medications
     WHERE is_active=1 AND start_date<=? AND (end_date IS NULL OR end_date>=?)`,
    [date, date]
  )
  const rows: unknown[][] = []
  for (const m of meds) {
    // Một thuốc reminder_times hỏng chỉ bị bỏ qua, không làm dừng toàn bộ cron (F-004)
    const times = parseReminderTimes(m.reminder_times)
    for (const t of times) rows.push([uuid(), m.id, m.user_id, t, date, 'pending'])
  }
  for (let i = 0; i < rows.length; i += LOG_INSERT_BATCH) {
    const batch = rows.slice(i, i + LOG_INSERT_BATCH)
    await query(
      `INSERT IGNORE INTO medication_logs (id, medication_id, user_id, scheduled_time, log_date, status) VALUES ${batch.map(() => '(?,?,?,?,?,?)').join(',')}`,
      batch.flat()
    )
  }
  return new Set(meds.map(m => m.user_id)).size
}

/**
 * Chuyển log 'pending' đã quá giờ thành 'missed'. Ân hạn `graceHours` tiếng sau giờ
 * hẹn (mặc định 2) — uống muộn một chút chưa tính là bỏ lỡ. Trả về số log đã chuyển.
 * So sánh theo mốc cắt (ngày + giờ VN trừ ân hạn) — không dùng "hôm nay" trực tiếp,
 * vì lúc 0h–2h sáng mốc cắt còn thuộc ngày hôm trước.
 */
export async function markOverdueAsMissed(graceHours = 2): Promise<number> {
  return (await markOverdueAsMissedWithDetails(graceHours)).length
}

export interface MissedDose { id: string; user_id: string; scheduled_time: string; log_date: string }

/**
 * Như markOverdueAsMissed nhưng trả CHÍNH các liều vừa chuyển sang 'missed' (để báo con cháu đúng 1 lần lúc chuyển trạng thái).
 * Chọn trước → cập nhật theo id với điều kiện vẫn 'pending' → đọc lại những dòng thật sự thành 'missed', nên nếu ông bà kịp bấm
 * "đã uống" giữa chừng thì liều đó không bị báo nhầm là bỏ lỡ.
 */
export async function markOverdueAsMissedWithDetails(graceHours = 2): Promise<MissedDose[]> {
  const vn = new Date(Date.now() + (7 - graceHours) * 3600 * 1000)
  const cutoffDate = vn.toISOString().slice(0, 10)   // YYYY-MM-DD của mốc cắt
  const cutoffTime = vn.toISOString().slice(11, 16)  // HH:MM của mốc cắt
  const due = await query<MissedDose>(
    `SELECT id, user_id, scheduled_time, DATE_FORMAT(log_date,'%Y-%m-%d') AS log_date FROM medication_logs
     WHERE status='pending' AND (log_date < ? OR (log_date = ? AND scheduled_time <= ?))`,
    [cutoffDate, cutoffDate, cutoffTime]
  )
  if (due.length === 0) return []
  const marked: MissedDose[] = []
  for (let i = 0; i < due.length; i += LOG_INSERT_BATCH) {
    const ids = due.slice(i, i + LOG_INSERT_BATCH).map(d => d.id)
    const marks = ids.map(() => '?').join(',')
    await query(`UPDATE medication_logs SET status='missed' WHERE status='pending' AND id IN (${marks})`, ids)
    const done = await query<{ id: string }>(`SELECT id FROM medication_logs WHERE status='missed' AND id IN (${marks})`, ids)
    const ok = new Set(done.map(d => d.id))
    marked.push(...due.slice(i, i + LOG_INSERT_BATCH).filter(d => ok.has(d.id)))
  }
  return marked
}
