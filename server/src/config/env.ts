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
  // Admin tách riêng: 1 tài khoản cố định, secret JWT riêng (xem config/adminAuth.ts).
  if (!process.env.ADMIN_LOGIN_EMAIL) {
    problems.push('ADMIN_LOGIN_EMAIL chưa đặt — không có tài khoản admin.')
  }
  if (!/^scrypt:\d+:\d+:\d+:[0-9a-f]+:[0-9a-f]+$/.test(process.env.ADMIN_PASSWORD_HASH || '')) {
    problems.push('ADMIN_PASSWORD_HASH chưa đặt hoặc sai định dạng — tạo bằng "npm run admin:hash:prod" (chuỗi scrypt:N:r:p:salt:hash).')
  }
  // Tài khoản admin CHỈ XEM (tuỳ chọn): đặt cả email lẫn hash, và email phải khác tài khoản chính.
  const viewerEmail = (process.env.ADMIN_VIEWER_EMAIL || '').trim().toLowerCase()
  const viewerHash = process.env.ADMIN_VIEWER_PASSWORD_HASH || ''
  if (viewerEmail || viewerHash) {
    if (!viewerEmail || !/^scrypt:\d+:\d+:\d+:[0-9a-f]+:[0-9a-f]+$/.test(viewerHash)) {
      problems.push('ADMIN_VIEWER_EMAIL và ADMIN_VIEWER_PASSWORD_HASH (dạng scrypt:N:r:p:salt:hash) phải đặt ĐỒNG THỜI.')
    } else if (viewerEmail === (process.env.ADMIN_LOGIN_EMAIL || '').trim().toLowerCase()) {
      problems.push('ADMIN_VIEWER_EMAIL phải KHÁC ADMIN_LOGIN_EMAIL — tài khoản chỉ xem không được trùng tài khoản toàn quyền.')
    }
  }
  const adminSecret = process.env.ADMIN_JWT_SECRET || ''
  if (adminSecret.length < 32) {
    problems.push('ADMIN_JWT_SECRET phải dài ít nhất 32 ký tự.')
  } else if (adminSecret === process.env.JWT_SECRET || adminSecret === process.env.REFRESH_TOKEN_SECRET) {
    problems.push('ADMIN_JWT_SECRET phải KHÁC JWT_SECRET/REFRESH_TOKEN_SECRET — token admin và token người dùng phải ký bằng secret riêng.')
  }
  if (!/^https:\/\/[^\s/]+$/.test(process.env.ADMIN_ORIGIN || '')) {
    problems.push('ADMIN_ORIGIN chưa đặt hoặc sai — cần dạng https://adminexe.goldenmemories.vn (không có dấu / ở cuối).')
  }
  const emailReady = process.env.EMAIL_PROVIDER === 'smtp' && !!process.env.SMTP_HOST && !!process.env.SMTP_USER
  if (!emailReady && !process.env.GOOGLE_CLIENT_ID) {
    problems.push('Không có phương thức đăng nhập khả dụng: cần EMAIL_PROVIDER=smtp (+SMTP_HOST/SMTP_USER/SMTP_PASS) hoặc GOOGLE_CLIENT_ID.')
  }

  if (!process.env.REFRESH_TOKEN_SECRET) {
    problems.push('REFRESH_TOKEN_SECRET chưa đặt — refresh token phải ký bằng secret riêng, tách khỏi JWT_SECRET.')
  } else if (process.env.REFRESH_TOKEN_SECRET === process.env.JWT_SECRET) {
    problems.push('REFRESH_TOKEN_SECRET phải KHÁC JWT_SECRET — lộ một key không được kéo theo key còn lại.')
  }

  if (process.env.PAYMENT_PROVIDER === 'payos') {
    if (!process.env.PAYOS_CLIENT_ID)    problems.push('PAYOS_CLIENT_ID chưa đặt (cần khi PAYMENT_PROVIDER=payos).')
    if (!process.env.PAYOS_API_KEY)      problems.push('PAYOS_API_KEY chưa đặt (cần khi PAYMENT_PROVIDER=payos).')
    if (!process.env.PAYOS_CHECKSUM_KEY) problems.push('PAYOS_CHECKSUM_KEY chưa đặt — attacker có thể giả mạo webhook thanh toán.')
  }

  if (problems.length > 0) {
    logger.error('❌ Cấu hình production không hợp lệ:')
    for (const p of problems) logger.error('   - ' + p)
    process.exit(1)
  }
}
