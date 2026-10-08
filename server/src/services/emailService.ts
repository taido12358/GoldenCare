/**
 * Gửi email — dùng cho OTP đăng nhập qua email (song song SĐT+OTP và Google).
 *
 * Bật bằng .env:
 *   EMAIL_PROVIDER=console       # 'console' (mặc định, in ra terminal) | 'smtp'
 *   SMTP_HOST=smtp.gmail.com
 *   SMTP_PORT=587                # 587 = STARTTLS, 465 = SSL
 *   SMTP_USER=you@gmail.com
 *   SMTP_PASS=app-password       # Gmail: dùng App Password, KHÔNG phải mật khẩu thường
 *   SMTP_FROM="Golden Memories <you@gmail.com>"   # tùy chọn, mặc định = SMTP_USER
 *   SMTP_REPLY_TO=support@example.com              # tùy chọn, địa chỉ nhận thư trả lời
 *   WEB_BASE_URL=http://localhost:5175            # gốc link magic link trỏ về web app
 *
 * Ở chế độ console (dev), nội dung email (gồm mã OTP + link) in ra terminal server,
 * giống cách SMS_PROVIDER=console in OTP điện thoại.
 */
import nodemailer, { Transporter } from 'nodemailer'
import { logger } from '../utils/logger'

const PROVIDER = process.env.EMAIL_PROVIDER || 'console'

let cachedTransporter: Transporter | null = null

function getTransporter(): Transporter {
  if (cachedTransporter) return cachedTransporter
  const port = parseInt(process.env.SMTP_PORT || '587')
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = SSL; 587 = STARTTLS
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  return cachedTransporter
}

export function isEmailEnabled(): boolean {
  // F-024: ở production, chế độ 'console' KHÔNG tính là "bật" — email không thật đến hộp thư người dùng.
  // Production phải đặt EMAIL_PROVIDER=smtp + cấu hình SMTP đầy đủ.
  if (PROVIDER === 'console') return process.env.NODE_ENV !== 'production'
  if (PROVIDER === 'smtp') return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER)
  return false
}

// Liên kết chỉ xuất hiện 1 lần (nút) và không dùng chữ "Đăng nhập ngay" — nút đăng nhập + link lặp
// lại dạng thô là mẫu hình thư lừa đảo mà bộ lọc spam của Gmail hay chặn.
function renderHtml(code: string, magicLink: string): string {
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#ffffff;">
  <div style="font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #2B2118;">
    <h1 style="font-size: 22px; color: #C2410C; margin: 0 0 8px;">Golden Memories</h1>
    <p style="font-size: 15px; color: #57493B; margin: 0 0 20px;">Mã đăng nhập của bạn. Mã có hiệu lực trong <b>10 phút</b> và chỉ dùng được một lần.</p>
    <div style="background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 16px; padding: 20px; text-align: center; margin-bottom: 20px;">
      <div style="font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #C2410C;">${code}</div>
    </div>
    <p style="font-size: 15px; color: #57493B; margin: 0 0 12px;">Hoặc mở liên kết sau trên thiết bị bạn đang đăng nhập:</p>
    <p style="text-align: center; margin: 0 0 24px;">
      <a href="${magicLink}" style="display: inline-block; background: #C2410C; color: #fff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 12px 28px; border-radius: 999px;">Mở Golden Memories</a>
    </p>
    <p style="font-size: 12px; color: #A08B78; margin: 0;">Nếu bạn không yêu cầu mã này, hãy bỏ qua email — tài khoản của bạn vẫn an toàn.</p>
  </div>
</body></html>`
}

/**
 * Gửi email chứa cả mã OTP lẫn link xác nhận (magic link).
 * console mode: in ra terminal. smtp mode: gửi thật qua nodemailer.
 */
export async function sendOtpEmail(email: string, code: string, magicLink: string): Promise<void> {
  if (PROVIDER !== 'smtp') {
    // debug-only: KHÔNG bao giờ in mã OTP ra log production, kể cả khi quên cấu hình EMAIL_PROVIDER thật.
    logger.debug(`Email OTP cho ${email} — mã: ${code}, link: ${magicLink}`)
    return
  }
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@goldenmemories.vn'
  await getTransporter().sendMail({
    from,
    to: email,
    replyTo: process.env.SMTP_REPLY_TO || undefined,
    subject: `Mã đăng nhập Golden Memories: ${code}`,
    text: `Mã đăng nhập Golden Memories của bạn: ${code}\nMã có hiệu lực 10 phút và chỉ dùng được một lần.\n\nHoặc mở liên kết: ${magicLink}\n\nNếu bạn không yêu cầu mã này, hãy bỏ qua email.`,
    html: renderHtml(code, magicLink),
  })
}
