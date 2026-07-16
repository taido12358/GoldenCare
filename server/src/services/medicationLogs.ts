import { v4 as uuid } from 'uuid'
import { query } from '../config/db'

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
  for (const m of meds) {
    const times: string[] = typeof m.reminder_times === 'string'
      ? JSON.parse(m.reminder_times)
      : ((m.reminder_times as string[]) ?? [])
    for (const t of times) {
      await query(
        'INSERT IGNORE INTO medication_logs (id, medication_id, user_id, scheduled_time, log_date, status) VALUES (?, ?, ?, ?, ?, ?)',
        [uuid(), m.id, userId, t, date, 'pending']
      )
    }
  }
}

/** Sinh log 'pending' còn thiếu cho TẤT CẢ người có thuốc đang áp dụng trong ngày (cron). */
export async function ensureLogsForAllUsers(date: string): Promise<number> {
  const users = await query<{ user_id: string }>(
    `SELECT DISTINCT user_id FROM medications
     WHERE is_active=1 AND start_date<=? AND (end_date IS NULL OR end_date>=?)`,
    [date, date]
  )
  for (const u of users) {
    await ensureLogsForUser(u.user_id, date)
  }
  return users.length
}

/**
 * Chuyển log 'pending' đã quá giờ thành 'missed'. Ân hạn `graceHours` tiếng sau giờ
 * hẹn (mặc định 2) — uống muộn một chút chưa tính là bỏ lỡ. Trả về số log đã chuyển.
 * So sánh theo mốc cắt (ngày + giờ VN trừ ân hạn) — không dùng "hôm nay" trực tiếp,
 * vì lúc 0h–2h sáng mốc cắt còn thuộc ngày hôm trước.
 */
export async function markOverdueAsMissed(graceHours = 2): Promise<number> {
  const vn = new Date(Date.now() + (7 - graceHours) * 3600 * 1000)
  const cutoffDate = vn.toISOString().slice(0, 10)   // YYYY-MM-DD của mốc cắt
  const cutoffTime = vn.toISOString().slice(11, 16)  // HH:MM của mốc cắt
  const result = await query(
    `UPDATE medication_logs SET status='missed'
     WHERE status='pending' AND (log_date < ? OR (log_date = ? AND scheduled_time <= ?))`,
    [cutoffDate, cutoffDate, cutoffTime]
  ) as unknown as { affectedRows: number }
  return result.affectedRows ?? 0
}
