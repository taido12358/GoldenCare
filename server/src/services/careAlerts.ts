import { query, queryOne } from '../config/db'
import { notifyOtherFamilyMembers } from '../utils/notify'
import { logger } from '../utils/logger'
import type { MissedDose } from './medicationLogs'

/**
 * Vòng chăm sóc (ADR-0010, giai đoạn 2): báo CON CHÁU khi ông bà uống thuốc / bỏ lỡ liều / lâu chưa mở ứng dụng.
 * Nguyên tắc:
 *  - chỉ báo khi người đó còn chia sẻ sức khỏe với gia đình (users.share_health=1);
 *  - chỉ tới con cháu (caregiversOnly) — ông bà không bao giờ nhận (Rule/05);
 *  - KHÔNG ghi tên thuốc vào nội dung (hiện trên màn hình khoá điện thoại) — chi tiết xem trong ứng dụng;
 *  - lỗi ở đây không được làm hỏng thao tác chính (không throw).
 */

interface Person { name: string | null; share_health: number }

async function loadPerson(userId: string): Promise<Person | null> {
  return queryOne<Person>('SELECT name, share_health FROM users WHERE id=?', [userId])
}

async function familiesOf(userId: string): Promise<string[]> {
  const rows = await query<{ family_id: string }>('SELECT family_id FROM family_members WHERE user_id=?', [userId])
  return rows.map(r => r.family_id)
}

async function notifyCaregivers(elderUserId: string, type: 'medication_taken' | 'medication_missed' | 'inactive_elder', title: (name: string) => string, body: string): Promise<boolean> {
  const person = await loadPerson(elderUserId)
  if (!person || !person.share_health) return false
  const name = person.name?.trim() || 'Ông bà'
  for (const familyId of await familiesOf(elderUserId)) {
    await notifyOtherFamilyMembers({
      familyId, excludeUserId: elderUserId, caregiversOnly: true,
      type, title: title(name), body, data: { user_id: elderUserId, kind: type },
    })
  }
  return true
}

/** Giờ VN dạng HH:MM (không phụ thuộc múi giờ máy chủ). */
function hhmmVN(d = new Date()): string {
  return new Date(d.getTime() + 7 * 3600_000).toISOString().slice(11, 16)
}

export async function notifyMedicationTaken(userId: string): Promise<void> {
  try {
    await notifyCaregivers(userId, 'medication_taken', n => `${n} đã uống thuốc`, `Lúc ${hhmmVN()}. Xem chi tiết trong ứng dụng.`)
  } catch (err) {
    logger.warn('[CARE] thông báo đã uống thuốc thất bại (bỏ qua):', err instanceof Error ? err.message : String(err))
  }
}

/**
 * Báo các liều vừa bị đánh dấu 'missed' — gộp MỖI NGƯỜI 1 thông báo cho mỗi lượt chạy (nhiều thuốc cùng giờ không làm
 * tràn thông báo). Bỏ qua liều quá cũ (> 1 ngày, vd máy chủ tắt lâu) để không "báo bù" hàng loạt.
 */
export async function notifyMissedDoses(missed: MissedDose[], todayISO: string, yesterdayISO: string): Promise<number> {
  const byUser = new Map<string, MissedDose[]>()
  for (const m of missed) {
    if (m.log_date !== todayISO && m.log_date !== yesterdayISO) continue
    byUser.set(m.user_id, [...(byUser.get(m.user_id) ?? []), m])
  }
  let sent = 0
  for (const [userId, doses] of byUser) {
    try {
      const times = [...new Set(doses.map(d => d.scheduled_time))].sort()
      const body = times.length === 1
        ? `Đã quá giờ hẹn ${times[0]} một lúc lâu. Bạn có thể gọi hỏi thăm.`
        : `Đã quá giờ hẹn ${times.length} lần uống thuốc. Bạn có thể gọi hỏi thăm.`
      if (await notifyCaregivers(userId, 'medication_missed', n => `${n} chưa uống thuốc`, body)) sent++
    } catch (err) {
      logger.warn('[CARE] thông báo bỏ lỡ liều thất bại (bỏ qua):', err instanceof Error ? err.message : String(err))
    }
  }
  return sent
}

/**
 * Ông bà (users.role='elder', còn chia sẻ) lâu chưa mở ứng dụng → nhắc con cháu gọi hỏi thăm, tối đa 1 lần/24 giờ.
 * "Lần hoạt động cuối" = lần gọi API cuối (users.last_active_at), KHÔNG phải tín hiệu sức khỏe. Chưa từng mở → tính từ lúc
 * tạo tài khoản (vd chưa quét QR). So sánh thời gian trong SQL (NOW()) cùng nguồn với cột được ghi bằng NOW().
 */
export async function runInactivityAlerts(thresholdHours: number): Promise<number> {
  if (!Number.isFinite(thresholdHours) || thresholdHours <= 0) return 0
  const idle = await query<{ id: string; ever_active: number; idle_hours: number }>(
    `SELECT u.id, (u.last_active_at IS NOT NULL) AS ever_active,
            TIMESTAMPDIFF(HOUR, COALESCE(u.last_active_at, u.created_at), NOW()) AS idle_hours
     FROM users u
     WHERE u.role='elder' AND u.share_health=1
       AND COALESCE(u.last_active_at, u.created_at) < DATE_SUB(NOW(), INTERVAL ? HOUR)
       AND (u.last_inactive_alert_at IS NULL OR u.last_inactive_alert_at < DATE_SUB(NOW(), INTERVAL 24 HOUR))
       AND EXISTS (SELECT 1 FROM family_members fm WHERE fm.user_id = u.id)`,
    [thresholdHours],
  )
  let sent = 0
  for (const row of idle) {
    try {
      const body = row.ever_active
        ? `Lần mở ứng dụng gần nhất cách đây khoảng ${row.idle_hours} giờ. Bạn có thể gọi hỏi thăm.`
        : 'Chưa mở ứng dụng lần nào. Có thể cần giúp quét lại mã QR đăng nhập.'
      if (await notifyCaregivers(row.id, 'inactive_elder', n => `${n} lâu chưa mở ứng dụng`, body)) sent++
      await query('UPDATE users SET last_inactive_alert_at=NOW() WHERE id=?', [row.id])
    } catch (err) {
      logger.warn('[CARE] cảnh báo lâu không hoạt động thất bại (bỏ qua):', err instanceof Error ? err.message : String(err))
    }
  }
  return sent
}
