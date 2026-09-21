/**
 * Kiểm tra cấu hình bắt buộc lúc khởi động — CHỈ khi NODE_ENV=production.
 * Thiếu/sai cấu hình nguy hiểm thì dừng ngay (fail fast) thay vì chạy tiếp với cấu hình dev rồi
 * chỉ cảnh báo trong log sau `listen` (cách cũ trong index.ts — dễ bị bỏ qua).
 * Ở môi trường khác (dev/test) hàm này không làm gì.
 */
import { logger } from '../utils/logger'

export function validateProductionEnv(): void {
  if (process.env.NODE_ENV !== 'production') return

  const problems: string[] = []

  if (process.env.ALLOW_DEV_OTP === '1') {
    problems.push('ALLOW_DEV_OTP=1 — mã OTP dev "111111" không được bật trên production.')
  }
  const publicBase = process.env.PUBLIC_BASE_URL || ''
  if (!publicBase || /localhost|127\.0\.0\.1/.test(publicBase)) {
    problems.push('PUBLIC_BASE_URL chưa đặt hoặc còn là localhost — upload/hiển thị ảnh và audio sẽ hỏng trên thiết bị khác.')
  }
  if (!(process.env.CORS_ALLOWED_ORIGINS || '').split(',').some(s => s.trim())) {
    problems.push('CORS_ALLOWED_ORIGINS chưa đặt — API đang chấp nhận request từ mọi origin.')
  }
  if (!process.env.DB_PASSWORD) {
    problems.push('DB_PASSWORD trống.')
  }
  const emailReady = process.env.EMAIL_PROVIDER === 'smtp' && !!process.env.SMTP_HOST && !!process.env.SMTP_USER
  if (!emailReady && !process.env.GOOGLE_CLIENT_ID) {
    problems.push('Không có phương thức đăng nhập khả dụng: cần EMAIL_PROVIDER=smtp (+SMTP_HOST/SMTP_USER/SMTP_PASS) hoặc GOOGLE_CLIENT_ID.')
  }

  if (!process.env.REFRESH_TOKEN_SECRET) {
    logger.warn('⚠️  REFRESH_TOKEN_SECRET chưa đặt — refresh token đang ký bằng secret dẫn xuất từ JWT_SECRET. Nên đặt secret riêng.')
  }

  if (problems.length > 0) {
    logger.error('❌ Cấu hình production không hợp lệ:')
    for (const p of problems) logger.error('   - ' + p)
    process.exit(1)
  }
}
