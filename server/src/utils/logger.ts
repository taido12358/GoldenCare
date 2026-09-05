/* eslint-disable no-console */
/**
 * Logger wrapper — thay cho `console.*` trực tiếp (theo quy ước CLAUDE.md).
 *
 * - `debug`: chỉ in khi KHÔNG phải production — dùng cho dữ liệu nhạy cảm (vd. mã OTP ở
 *   chế độ provider=console) để không bao giờ lộ ra log production dù quên cấu hình provider thật.
 * - `info`/`warn`/`error`: luôn in — log vận hành server (khởi động, cron, lỗi) cần thấy ở production.
 */
const isProd = process.env.NODE_ENV === 'production'

export const logger = {
  debug: (...args: unknown[]): void => {
    if (!isProd) console.log('[DEBUG]', ...args)
  },
  info: (...args: unknown[]): void => {
    console.log('[INFO]', ...args)
  },
  warn: (...args: unknown[]): void => {
    console.warn('[WARN]', ...args)
  },
  error: (...args: unknown[]): void => {
    console.error('[ERROR]', ...args)
  },
}
