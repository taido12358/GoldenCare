import { query } from '../config/db'
import { getOccurrences } from '../routes/calendar'
import { createNotification } from '../utils/notify'
import { addDaysISO, daysBetween, todayISO } from '../utils/dateUtils'
import { logger } from '../utils/logger'

/**
 * Nhắc "sắp đến ngày" — đúng nghĩa của ô "Nhắc trước" ở form thêm sự kiện (calendar_events.remind_days_before).
 * Trước đây giá trị này chỉ được lưu mà không có cron nào dùng; giờ mỗi sáng:
 *   - với mỗi gia đình có sự kiện cần nhắc, khai triển các lần xảy ra trong MAX_LEAD_DAYS ngày tới;
 *   - lần nào còn đúng `remind_days_before` ngày (so sánh BẰNG, không phải ≤ → không dồn thông báo cũ khi mới bật);
 *   - báo cho mọi thành viên không phải người lớn tuổi (người lớn tuổi không nhận thông báo — luật giao diện tối giản);
 *   - mỗi (sự kiện, ngày xảy ra, người nhận) chỉ một lần nhờ `event_reminder_log` (UNIQUE) → cron chạy lại không báo trùng.
 * Chỉ sự kiện công khai trong gia đình (không riêng tư) — form mới không còn tạo sự kiện riêng tư.
 * Công tắc tắt khẩn cấp: EVENT_REMINDERS_DISABLED=1 (xử lý ở nơi gọi, index.ts).
 */
export const MAX_LEAD_DAYS = 30
const LOG_RETENTION_DAYS = 120

function whenText(daysLeft: number, dateISO: string): string {
  const [, m, d] = dateISO.split('-')
  const dm = `${Number(d)}/${Number(m)}`
  if (daysLeft === 1) return `Ngày mai (${dm})`
  return `Còn ${daysLeft} ngày nữa (${dm})`
}

async function remindFamily(familyId: string, today: string): Promise<number> {
  const occurrences = await getOccurrences(familyId, '', today, addDaysISO(today, MAX_LEAD_DAYS), false, true)
  const due = occurrences.filter(o => {
    const lead = o.remind_days_before ?? 0
    return !o.is_holiday && lead > 0 && daysBetween(today, o.solar_date) === lead
  })
  if (due.length === 0) return 0

  const members = await query<{ user_id: string }>(
    `SELECT fm.user_id
     FROM family_members fm JOIN users u ON u.id = fm.user_id
     WHERE fm.family_id = ? AND fm.role <> 'elder' AND u.role <> 'elder' AND u.is_locked = 0`,
    [familyId],
  )

  let sent = 0
  for (const occ of due) {
    for (const m of members) {
      const ins = await query(
        'INSERT IGNORE INTO event_reminder_log (event_id, occurrence_date, user_id) VALUES (?, ?, ?)',
        [occ.id, occ.solar_date, m.user_id],
      ) as unknown as { affectedRows: number }
      if (!ins.affectedRows) continue // đã nhắc rồi
      await createNotification({
        userId: m.user_id,
        familyId,
        type: 'event_reminder',
        title: `Sắp đến: ${occ.title}`,
        body: whenText(daysBetween(today, occ.solar_date), occ.solar_date),
        data: { event_id: occ.id, occurrence_date: occ.solar_date },
      })
      sent++
    }
  }
  return sent
}

/** Chạy một lượt nhắc cho mọi gia đình; trả số thông báo đã gửi. Lỗi một gia đình không làm dừng cả lượt. */
export async function runEventReminders(today: string = todayISO()): Promise<number> {
  const families = await query<{ id: string }>(
    `SELECT DISTINCT f.id
     FROM families f
     WHERE EXISTS (
       SELECT 1 FROM calendar_events e
       WHERE e.remind_days_before > 0
         AND (e.family_id = f.id OR (e.visibility_scope = 'group' AND e.family_group_id = f.family_group_id))
     )`,
  )
  let total = 0
  for (const f of families) {
    try {
      total += await remindFamily(f.id, today)
    } catch (e) {
      logger.error('[EVENT REMINDER] lỗi gia đình', f.id, e)
    }
  }
  try {
    await query('DELETE FROM event_reminder_log WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)', [LOG_RETENTION_DAYS])
  } catch (e) {
    logger.error('[EVENT REMINDER] dọn nhật ký lỗi', e)
  }
  return total
}
