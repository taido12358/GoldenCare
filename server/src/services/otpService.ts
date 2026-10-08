import { query, queryOne } from '../config/db'

// Khoá mã OTP sau bấy nhiêu lần nhập sai (mã 6 số chỉ có 1 triệu khả năng). Đếm bền trong DB
// (cột `attempts`, migration 019) — rate-limit trong RAM sẽ reset mỗi lần restart server.
export const OTP_MAX_ATTEMPTS = 5

// F-023: số lần nhập sai tổng cộng (tất cả mã) trong 1 giờ để chặn brute-force qua nhiều mã mới.
const OTP_GLOBAL_WINDOW_MINUTES = 60
const OTP_GLOBAL_MAX_FAILURES = 10

/**
 * Kiểm tra số lần nhập sai tổng cộng trong 1 giờ qua. Nếu vượt ngưỡng, trả true (cần chặn).
 * Không throw — nếu lỗi DB thì coi như không vượt ngưỡng để tránh khoá oan.
 */
export async function isOtpGlobalLocked(
  table: 'otp_codes' | 'email_otp_codes',
  keyCol: 'phone' | 'email',
  keyValue: string,
): Promise<boolean> {
  try {
    const row = await queryOne<{ total: number }>(
      `SELECT SUM(attempts) AS total FROM ${table}
       WHERE ${keyCol}=? AND created_at > NOW() - INTERVAL ${OTP_GLOBAL_WINDOW_MINUTES} MINUTE`,
      [keyValue]
    )
    return (Number(row?.total ?? 0)) >= OTP_GLOBAL_MAX_FAILURES
  } catch { return false }
}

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
