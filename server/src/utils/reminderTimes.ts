export const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/
export const YMD_RE  = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

/**
 * Phân tích giá trị reminder_times từ DB (JSON string hoặc array thô) thành mảng
 * chuỗi HH:MM hợp lệ. Phần tử không hợp lệ bị loại — không ném ngoại lệ.
 * Dùng trong cron để một thuốc hỏng không làm dừng toàn bộ.
 */
export function parseReminderTimes(raw: unknown): string[] {
  let parsed: unknown = raw
  if (typeof raw === 'string') {
    try { parsed = JSON.parse(raw) } catch { return [] }
  }
  if (!Array.isArray(parsed)) return []
  return parsed.filter((t): t is string => typeof t === 'string' && HHMM_RE.test(t))
}

/**
 * Validate reminder_times từ input API. Trả về chuỗi lỗi tiếng Việt hoặc null nếu hợp lệ.
 * Dùng chung cho POST /health/medications, PUT /health/medications/:id,
 * POST /health/prescriptions/:scanId/confirm.
 */
export function validateReminderTimes(times: unknown): string | null {
  if (!Array.isArray(times) || times.length === 0) return 'Cần ít nhất 1 giờ uống'
  for (const t of times) {
    if (typeof t !== 'string' || !HHMM_RE.test(t)) {
      return `Giờ uống không hợp lệ: "${String(t)}" — dùng định dạng HH:MM (00:00–23:59)`
    }
  }
  return null
}
