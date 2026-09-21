import { query, queryOne } from '../config/db'

// Khoá mã OTP sau bấy nhiêu lần nhập sai (mã 6 số chỉ có 1 triệu khả năng). Đếm bền trong DB
// (cột `attempts`, migration 019) — rate-limit trong RAM sẽ reset mỗi lần restart server.
export const OTP_MAX_ATTEMPTS = 5

/**
 * Đối chiếu mã OTP mới nhất còn hiệu lực của `keyValue`. Đúng → trả id để gọi nơi dùng đánh dấu
 * used. Sai → tăng `attempts`, khoá mã (used=1) khi chạm ngưỡng; trả null.
 * `table`/`keyCol` chỉ nhận hằng số nội bộ (không bao giờ từ input người dùng).
 */
export async function checkOtpCode(
  table: 'otp_codes' | 'email_otp_codes',
  keyCol: 'phone' | 'email',
  keyValue: string,
  code: string,
): Promise<number | null> {
  const row = await queryOne<{ id: number; code: string; attempts: number }>(
    `SELECT id, code, attempts FROM ${table} WHERE ${keyCol}=? AND used=0 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1`,
    [keyValue]
  )
  if (!row) return null
  if (row.code === code) return row.id
  await query(
    `UPDATE ${table} SET attempts=attempts+1, used=IF(attempts+1>=?, 1, used) WHERE id=?`,
    [OTP_MAX_ATTEMPTS, row.id]
  )
  return null
}
