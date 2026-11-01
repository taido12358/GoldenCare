import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { createHash, randomBytes, randomInt } from 'crypto'
import jwt from 'jsonwebtoken'
import { OAuth2Client } from 'google-auth-library'
import fs from 'fs'
import path from 'path'
import { pool, query, queryOne } from '../config/db'
import { JWT_SECRET, REFRESH_SECRET } from '../config/jwt'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { sendOtpEmail, isEmailEnabled } from '../services/emailService'
import { logger } from '../utils/logger'
import { checkOtpCode, isOtpGlobalLocked } from '../services/otpService'
import { PAYMENTS_ENABLED, familyTreeEnabled, familyTreeMode } from '../config/features'
import { publicAiFlags } from '../config/ai'
import { PAIRED_SESSION_DAYS } from '../services/pairing'

const router = Router()

// Giới hạn tốc độ cho toàn bộ luồng xác thực — trước đây KHÔNG có gì chặn SMS-bomb 1 số điện thoại
// hay brute-force mã OTP 6 số (1 triệu khả năng, không giới hạn số lần thử).
const otpRequestLimiter = rateLimit({ windowMs: 10 * 60_000, max: 5, bodyKeyField: 'phone', message: 'Bạn yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 10 phút.' })
const otpVerifyLimiter  = rateLimit({ windowMs: 10 * 60_000, max: 10, bodyKeyField: 'phone', message: 'Bạn nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.' })
const emailRequestLimiter = rateLimit({ windowMs: 10 * 60_000, max: 5, bodyKeyField: 'email', message: 'Bạn yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 10 phút.' })
const emailVerifyLimiter  = rateLimit({ windowMs: 10 * 60_000, max: 10, bodyKeyField: 'email', message: 'Bạn nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.' })
const googleLoginLimiter  = rateLimit({ windowMs: 10 * 60_000, max: 20 })
const refreshLimiter      = rateLimit({ windowMs: 10 * 60_000, max: 30 })
const JWT_EXPIRES = (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn']
const REFRESH_DAYS = parseInt(process.env.REFRESH_TOKEN_EXPIRES_DAYS || '30')
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID)

// Cache Google public certs (PEM keyed by kid) — reused across requests.
let _googleCertsCache: { data: Record<string, string>; expiresAt: number } | null = null
async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (_googleCertsCache && Date.now() < _googleCertsCache.expiresAt) return _googleCertsCache.data
  try {
    const resp = await fetch('https://www.googleapis.com/oauth2/v1/certs')
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const maxAge = parseInt(resp.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? '3600')
    _googleCertsCache = { data: await resp.json() as Record<string, string>, expiresAt: Date.now() + maxAge * 1000 }
    return _googleCertsCache.data
  } catch (err) {
    throw new Error(`Không lấy được Google public certs: ${err instanceof Error ? err.message : String(err)}`)
  }
}

// Verify Google ID token. Falls back to manual jwt.verify with 10-minute clock tolerance when
// the server clock drifts (NTP out of sync), which would otherwise cause "Token used too early".
async function verifyGoogleIdToken(credential: string, clientId: string) {
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId })
    return ticket.getPayload()
  } catch (err) {
    const msg = err instanceof Error ? err.message : ''
    if (!msg.includes('Token used too early')) throw err

    logger.warn('[AUTH/GOOGLE] Clock skew detected — falling back to manual verify with 10min tolerance')
    const decoded = jwt.decode(credential, { complete: true })
    if (!decoded?.header?.kid) throw new Error('JWT kid missing')
    const certs = await fetchGooglePublicCerts()
    const cert = certs[decoded.header.kid as string]
    if (!cert) throw new Error('Unknown kid')
    return jwt.verify(credential, cert, {
      audience: clientId,
      issuer: ['accounts.google.com', 'https://accounts.google.com'],
      clockTolerance: 600,
    }) as jwt.JwtPayload
  }
}
const WEB_BASE_URL = process.env.WEB_BASE_URL || 'http://localhost:5175'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// SĐT Việt Nam: 10 số, bắt đầu bằng 0 (đầu số di động 03/05/07/08/09) — chấp nhận rộng đầu số
// để không chặn nhầm nhà mạng mới, chỉ chặn chuỗi rác rõ ràng không phải số điện thoại.
const PHONE_RE = /^0\d{9}$/

// OTP dev '111111' chỉ bật khi CHỦ ĐỘNG đặt ALLOW_DEV_OTP=1 VÀ không phải production. Trước đây chỉ
// dựa vào NODE_ENV!=='production' — quên đặt NODE_ENV trên server thật khiến '111111' thành mã đăng
// nhập vạn năng cho mọi số điện thoại.
const DEV_OTP_ENABLED = process.env.ALLOW_DEV_OTP === '1' && process.env.NODE_ENV !== 'production'

// Đăng nhập bằng SĐT (SMS OTP): CHƯA có client SMS nào được cài đặt (không có code gọi eSMS/Twilio),
// nên mã sinh ra không ai nhận được — chỉ bật ở dev (đọc mã từ log / dùng 111111). Khi nối SMS thật
// thì thêm điều kiện ở đây. Web dùng cờ này (GET /auth/config) để ẩn form đăng nhập SĐT.
const SMS_LOGIN_ENABLED = DEV_OTP_ENABLED

interface UserRow {
  id: string; phone: string | null; name: string | null; role: string
  avatar_url: string | null; font_size: string; birth_date: string | null
  google_id: string | null; email: string | null
  weight_kg: number | null; height_cm: number | null; bmi: number | null
  bmi_category: string | null; tdee_kcal: number | null; bmi_updated_at: string | null
  gender: string | null
  header_mode?: 'default' | 'memories' | 'custom'
  header_preset?: string | null
  header_photo_url?: string | null
  is_locked?: number
  is_managed?: number
  share_health?: number
  health_consent_at?: string | null
  health_share_scope?: 'family' | 'group'
}

const USER_SELECT = "id, phone, name, role, avatar_url, font_size, DATE_FORMAT(birth_date,'%Y-%m-%d') AS birth_date, google_id, email, is_locked, is_managed, share_health, health_consent_at, health_share_scope, weight_kg, height_cm, bmi, bmi_category, tdee_kcal, DATE_FORMAT(bmi_updated_at,'%Y-%m-%dT%H:%i:%sZ') AS bmi_updated_at, gender, header_mode, header_preset, header_photo_url"

// (Đã gỡ ADMIN_EMAILS tự nâng quyền: admin hệ thống nay là tài khoản cố định RIÊNG, đăng nhập ở
// /v1/admin/auth/login — xem config/adminAuth.ts. Không còn cách nào biến user thường thành admin.)

function signAccess(u: UserRow) {
  return jwt.sign({ id: u.id, phone: u.phone, role: u.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES })
}
// jti (JWT ID) ngẫu nhiên — trước đây payload chỉ có {sub} nên jwt.sign() (HS256, không có thành
// phần ngẫu nhiên nào khác) với CÙNG userId trong CÙNG 1 GIÂY (iat trùng nhau) tạo ra chuỗi JWT
// GIỐNG HỆT NHAU. refresh_tokens.token có UNIQUE KEY nên 2+ request đăng nhập/refresh đồng thời cho
// cùng 1 user (double-tap nút đăng nhập, app tự động retry, refresh song song) làm request thứ 2 trở
// đi bị lỗi ER_DUP_ENTRY → "Dữ liệu này đã tồn tại." thay vì đăng nhập thành công — ảnh hưởng MỌI
// luồng cấp phiên (OTP SĐT, OTP email, Google, refresh token). Phát hiện khi test đăng nhập đồng thời
// qua API thật (10 request cùng lúc cho 1 SĐT mới — chỉ 1 thành công, 9 báo lỗi "đã tồn tại"), xác
// nhận nguyên nhân gốc bằng cách ký cùng payload 2 lần liên tiếp trong Node — cho ra 2 chuỗi y hệt.
// Refresh token trong DB lưu dạng SHA-256 (hex) — lộ bảng refresh_tokens (backup, SQL injection...) không
// làm lộ token dùng được. Token đã cấp trước khi có băm (lưu plaintext) sẽ không còn khớp: người dùng
// chỉ cần đăng nhập lại 1 lần.
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
function signRefresh(userId: string, days: number = REFRESH_DAYS) {
  return jwt.sign({ sub: userId, jti: uuid() }, REFRESH_SECRET, { expiresIn: `${days}d` as jwt.SignOptions['expiresIn'] })
}
// Tài khoản ông bà do con cháu tạo (ghép bằng link/QR) dùng máy riêng, không có email/SĐT để đăng nhập lại
// → phiên sống lâu hơn (PAIRED_SESSION_DAYS) và GIỮ nguyên hạn khi refresh xoay vòng.
function sessionDays(u: { is_managed?: number }): number {
  return u.is_managed ? PAIRED_SESSION_DAYS : REFRESH_DAYS
}
function safeUser(u: UserRow) {
  return {
    id: u.id, phone: u.phone, name: u.name, role: u.role, avatar_url: u.avatar_url,
    font_size: u.font_size, birth_date: u.birth_date, email: u.email,
    is_managed: !!u.is_managed,
    // Đồng ý chia sẻ sức khỏe với gia đình (ADR-0010): health_consent_at NULL = chưa được hỏi
    share_health: u.share_health === undefined ? true : !!u.share_health,
    health_consent_at: u.health_consent_at ?? null,
    // Phạm vi chia sẻ (ADR-0012): 'family' (mặc định, chỉ nhánh mình) hoặc 'group' (cả dòng họ) —
    // chỉ có ý nghĩa khi share_health=true.
    health_share_scope: u.health_share_scope ?? 'family',
    weight_kg: u.weight_kg ?? null,
    height_cm: u.height_cm ?? null,
    bmi: u.bmi ?? null,
    bmi_category: u.bmi_category ?? null,
    tdee_kcal: u.tdee_kcal ?? null,
    bmi_updated_at: u.bmi_updated_at ?? null,
    gender: u.gender ?? null,
    // Ảnh header (ảnh bìa) tuỳ chọn của từng người — mặc định dùng ảnh có sẵn của web.
    header_mode: u.header_mode ?? 'default',
    header_preset: u.header_preset ?? null,
    header_photo_url: u.header_photo_url ?? null,
  }
}

// Chặn tài khoản bị khóa — gọi trước issueSession ở MỌI đường đăng nhập. Trả false nếu đã trả lỗi cho client.
async function checkLoginAllowed(user: UserRow, res: Response): Promise<boolean> {
  if (user.is_locked) {
    res.status(403).json({ success: false, error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.' })
    return false
  }
  return true
}

// Phát hành phiên đăng nhập (access + refresh token) và lưu refresh token — dùng chung
// cho mọi phương thức đăng nhập (SĐT, Google, email) để tránh lặp và lệch logic.
async function issueSession(user: UserRow, isNewUser: boolean) {
  const accessToken  = signAccess(user)
  const days         = sessionDays(user)
  const refreshToken = signRefresh(user.id, days)
  const rfExpires    = new Date(Date.now() + days * 86400000)
  await query('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)', [user.id, hashToken(refreshToken), rfExpires])
  return { user: safeUser(user), access_token: accessToken, refresh_token: refreshToken, is_new_user: isNewUser }
}

// Tìm user theo email, tạo mới nếu chưa có. Dùng cho đăng nhập bằng email OTP —
// nếu email đã gắn với tài khoản (vd đăng nhập Google cùng email) thì liên kết vào đó.
async function findOrCreateUserByEmail(email: string): Promise<{ user: UserRow; isNewUser: boolean }> {
  const existing = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE email=?`, [email])
  if (existing) return { user: existing, isNewUser: false }
  // INSERT IGNORE + SELECT lại — cùng lý do/cùng fix với nhánh SĐT ở POST /otp/verify phía trên
  // (2 request xác thực đồng thời cho CÙNG 1 email MỚI). users.email trước đây KHÔNG có UNIQUE (xem
  // migration 017_users_email_unique.sql) nên race này còn tệ hơn — tạo hẳn 2 tài khoản trùng email
  // thay vì báo lỗi, lần đăng nhập sau SELECT...WHERE email=? (không ORDER BY) trả về ngẫu nhiên 1
  // trong 2. Thêm UNIQUE rồi mới áp dụng INSERT IGNORE ở đây được.
  await query('INSERT IGNORE INTO users (id, email) VALUES (?, ?)', [uuid(), email])
  const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE email=?`, [email]) as UserRow
  return {
    user,
    isNewUser: true,
  }
}

// GET /v1/auth/config — cờ tính năng công khai cho client (web ẩn/hiện form đăng nhập tương ứng).
router.get('/config', (_req: Request, res: Response): void => {
  res.json({
    success: true,
    data: {
      sms_login_enabled: SMS_LOGIN_ENABLED,
      email_login_enabled: isEmailEnabled(),
      google_login_enabled: !!process.env.GOOGLE_CLIENT_ID,
      google_client_id: process.env.GOOGLE_CLIENT_ID || '',
      payments_enabled: PAYMENTS_ENABLED,
      family_tree: familyTreeEnabled(),
      family_tree_beta: familyTreeMode() === 'beta',
      ai: publicAiFlags(),
    },
  })
})

// POST /v1/auth/otp/request
router.post('/otp/request', otpRequestLimiter, async (req: Request, res: Response): Promise<void> => {
  const { phone } = req.body as { phone?: string }
  if (!phone) { res.status(400).json({ success: false, error: 'phone là bắt buộc' }); return }
  if (!PHONE_RE.test(phone)) { res.status(400).json({ success: false, error: 'Số điện thoại không hợp lệ' }); return }
  if (!SMS_LOGIN_ENABLED) {
    res.status(501).json({ success: false, error: 'Đăng nhập bằng số điện thoại chưa khả dụng. Vui lòng dùng email hoặc Google.' }); return
  }

  // Vô hiệu hoá mọi OTP cũ chưa dùng của số này trước khi phát mã mới — trước đây nhiều mã hợp lệ
  // có thể cùng tồn tại song song cho 1 số điện thoại, làm brute-force dễ hơn (nhiều mã đúng cùng
  // lúc thay vì chỉ 1).
  await query('UPDATE otp_codes SET used=1 WHERE phone=? AND used=0', [phone])
  const code = String(randomInt(100000, 1000000)) // CSPRNG thay vì Math.random()
  // Hạn tính bằng đồng hồ MySQL (cùng đồng hồ với `expires_at > NOW()` lúc kiểm tra). Trước đây tính bằng
  // JS Date: pool ghi giờ +07:00 còn MySQL production chạy UTC ⇒ mã sống 430 phút thay vì 10 (F-011).
  await query('INSERT INTO otp_codes (phone, code, expires_at) VALUES (?, ?, NOW() + INTERVAL 10 MINUTE)', [phone, code])

  if (process.env.SMS_PROVIDER !== 'esms') {
    // debug-only: KHÔNG bao giờ in mã OTP ra log production, kể cả khi quên cấu hình SMS_PROVIDER thật.
    logger.debug(`OTP cho ${phone}: ${code}`)
  }

  res.json({ success: true, data: { message: 'OTP đã gửi', expires_in_seconds: 600 } })
})

// POST /v1/auth/otp/verify
router.post('/otp/verify', otpVerifyLimiter, async (req: Request, res: Response): Promise<void> => {
  const { phone, otp_code } = req.body as { phone?: string; otp_code?: string }
  if (!phone || !otp_code) { res.status(400).json({ success: false, error: 'phone và otp_code là bắt buộc' }); return }

  // OTP dev 111111: bỏ qua đối chiếu DB khi KHÔNG phải production — trước đây check này chỉ ảnh
  // hưởng việc có tiêu thụ (used=1) OTP hay không, NHƯNG /otp/request luôn sinh mã ngẫu nhiên thật
  // (randomInt) nên '111111' không bao giờ khớp DB — toàn bộ tính năng "OTP giả 111111" mô tả trong
  // .env/seeds/002_sample_users.sql chưa từng hoạt động, buộc phải đọc log server lấy mã thật mỗi
  // lần đăng nhập thử. Phát hiện khi test đăng nhập thật qua Claude in Chrome.
  const isDevBypass = otp_code === '111111' && DEV_OTP_ENABLED
  if (!isDevBypass) {
    // F-023: chặn brute-force qua nhiều mã mới
    if (await isOtpGlobalLocked('otp_codes', 'phone', phone)) {
      res.status(429).json({ success: false, error: 'Quá nhiều lần thử sai. Vui lòng đợi 1 giờ rồi thử lại.' }); return
    }
    const otpId = await checkOtpCode('otp_codes', 'phone', phone, otp_code)
    if (otpId === null) { res.status(400).json({ success: false, error: 'OTP không đúng hoặc đã hết hạn' }); return }
    await query('UPDATE otp_codes SET used=1 WHERE id=?', [otpId])
  }

  let user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE phone=?`, [phone])
  const isNewUser = !user
  if (!user) {
    // INSERT IGNORE + SELECT lại — trước đây SELECT-rồi-INSERT không atomic: 2 request xác thực OTP
    // đồng thời cho CÙNG 1 SĐT MỚI (double-tap nút xác nhận, app tự động retry khi mạng chậm) cùng
    // thấy user===null, request thứ 2 INSERT trùng phone (UNIQUE) ra ER_DUP_ENTRY → đăng nhập thất
    // bại dù OTP đúng. Phát hiện khi test 10 request xác thực đồng thời cho 1 SĐT mới qua API thật —
    // chỉ 1 thành công, 9 báo lỗi "Dữ liệu này đã tồn tại." INSERT IGNORE làm request thua cuộc không
    // lỗi, SELECT lại lấy đúng bản ghi (của mình hoặc của request đã thắng) — luôn đăng nhập thành công.
    await query('INSERT IGNORE INTO users (id, phone) VALUES (?, ?)', [uuid(), phone])
    user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE phone=?`, [phone]) as UserRow
  }

  if (!(await checkLoginAllowed(user, res))) return
  res.json({ success: true, data: await issueSession(user, isNewUser) })
})

// ── Đăng nhập bằng OTP qua email (song song SĐT+OTP và Google) ────────────────
// POST /v1/auth/email/request — sinh mã 6 số + token cho magic link, gửi cả hai qua email.
router.post('/email/request', emailRequestLimiter, async (req: Request, res: Response): Promise<void> => {
  const raw = (req.body as { email?: string }).email
  const email = raw?.trim().toLowerCase()
  if (!email || !EMAIL_RE.test(email)) { res.status(400).json({ success: false, error: 'Email không hợp lệ' }); return }
  if (!isEmailEnabled()) { res.status(500).json({ success: false, error: 'Server chưa cấu hình gửi email' }); return }

  // Tối thiểu 60 giây giữa 2 lần gửi cho cùng 1 email — gửi dồn các thư giống hệt nhau làm bộ
  // lọc spam hạ uy tín người gửi. Trả retry_after_seconds để web hiện đồng hồ đếm ngược.
  const recent = await queryOne<{ wait: number }>(
    'SELECT 60 - TIMESTAMPDIFF(SECOND, created_at, NOW()) AS wait FROM email_otp_codes WHERE email=? AND created_at > NOW() - INTERVAL 60 SECOND ORDER BY created_at DESC LIMIT 1',
    [email],
  )
  if (recent) {
    const retry_after_seconds = Math.max(1, Number(recent.wait))
    res.status(429).json({ success: false, error: `Vui lòng đợi ${retry_after_seconds} giây trước khi gửi lại.`, retry_after_seconds })
    return
  }

  // Vô hiệu hoá mọi mã/link cũ chưa dùng của email này trước khi phát mã mới (cùng lý do như OTP SĐT).
  await query('UPDATE email_otp_codes SET used=1 WHERE email=? AND used=0', [email])
  const code      = String(randomInt(100000, 1000000)) // CSPRNG thay vì Math.random()
  const token     = randomBytes(32).toString('hex')
  await query('INSERT INTO email_otp_codes (email, code, token, expires_at) VALUES (?, ?, ?, NOW() + INTERVAL 10 MINUTE)', [email, code, token])

  const magicLink = `${WEB_BASE_URL}/verify-email?token=${token}`
  try {
    await sendOtpEmail(email, code, magicLink)
  } catch (e) {
    logger.error('[EMAIL SEND ERROR]', e)
    // 500 chứ KHÔNG dùng 502: Cloudflare thay response 502 của origin bằng trang lỗi
    // riêng (không có header CORS) → trình duyệt báo nhầm thành lỗi CORS.
    res.status(500).json({ success: false, error: 'Không gửi được email. Vui lòng thử lại sau.' }); return
  }
  res.json({ success: true, data: { message: 'Đã gửi email', expires_in_seconds: 600 } })
})

// POST /v1/auth/email/verify — xác thực bằng mã OTP người dùng nhập.
router.post('/email/verify', emailVerifyLimiter, async (req: Request, res: Response): Promise<void> => {
  const b = req.body as { email?: string; otp_code?: string }
  const email = b.email?.trim().toLowerCase()
  if (!email || !b.otp_code) { res.status(400).json({ success: false, error: 'email và otp_code là bắt buộc' }); return }

  // F-023: chặn brute-force qua nhiều mã mới
  if (await isOtpGlobalLocked('email_otp_codes', 'email', email)) {
    res.status(429).json({ success: false, error: 'Quá nhiều lần thử sai. Vui lòng đợi 1 giờ rồi thử lại.' }); return
  }
  const otpId = await checkOtpCode('email_otp_codes', 'email', email, b.otp_code)
  if (otpId === null) { res.status(400).json({ success: false, error: 'Mã không đúng hoặc đã hết hạn' }); return }

  await query('UPDATE email_otp_codes SET used=1 WHERE id=?', [otpId])
  const { user, isNewUser } = await findOrCreateUserByEmail(email)
  if (!(await checkLoginAllowed(user, res))) return
  res.json({ success: true, data: await issueSession(user, isNewUser) })
})

// POST /v1/auth/email/verify-link — xác thực bằng token trong magic link (không cần nhập mã).
router.post('/email/verify-link', emailVerifyLimiter, async (req: Request, res: Response): Promise<void> => {
  const { token } = req.body as { token?: string }
  if (!token) { res.status(400).json({ success: false, error: 'token là bắt buộc' }); return }

  const row = await queryOne<{ id: number; email: string }>(
    'SELECT id, email FROM email_otp_codes WHERE token=? AND used=0 AND expires_at > NOW() LIMIT 1',
    [token]
  )
  if (!row) { res.status(400).json({ success: false, error: 'Liên kết không hợp lệ hoặc đã hết hạn' }); return }

  await query('UPDATE email_otp_codes SET used=1 WHERE id=?', [row.id])
  const { user, isNewUser } = await findOrCreateUserByEmail(row.email)
  if (!(await checkLoginAllowed(user, res))) return
  res.json({ success: true, data: await issueSession(user, isNewUser) })
})

// POST /v1/auth/google — đăng nhập bằng Google Identity Services (ID token, không phải Gmail API).
// Frontend lấy `credential` (ID token JWT) từ nút "Sign in with Google" rồi gửi lên đây để xác minh.
router.post('/google', googleLoginLimiter, async (req: Request, res: Response): Promise<void> => {
  const { credential } = req.body as { credential?: string }
  if (!credential) { res.status(400).json({ success: false, error: 'credential là bắt buộc' }); return }
  if (!GOOGLE_CLIENT_ID) { res.status(500).json({ success: false, error: 'Server chưa cấu hình GOOGLE_CLIENT_ID' }); return }

  let payload: { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string } | undefined
  try {
    payload = await verifyGoogleIdToken(credential, GOOGLE_CLIENT_ID) as typeof payload
  } catch (err) {
    logger.error('[AUTH/GOOGLE] verifyIdToken failed:', err instanceof Error ? err.message : String(err))
    res.status(401).json({ success: false, error: 'Token Google không hợp lệ' }); return
  }
  if (!payload?.sub) { res.status(401).json({ success: false, error: 'Token Google không hợp lệ' }); return }

  const googleId = payload.sub
  const email = payload.email ?? null
  // Chỉ tin email để TỰ ĐỘNG liên kết vào tài khoản đã có sẵn (dòng dưới) khi Google xác nhận email
  // này thuộc về đúng chủ tài khoản (email_verified=true) — khuyến nghị bảo mật chuẩn của Google
  // Identity Services cho luồng account-linking theo email (tránh nguy cơ chiếm đoạt tài khoản nếu
  // 1 provider nào đó từng trả về email chưa xác thực). Vẫn dùng `email` (không lọc verified) để LƯU
  // vào tài khoản MỚI — không có rủi ro vì đó là tài khoản rỗng mới tạo, không liên kết vào ai khác.
  // Không phải lỗi đã tái hiện được qua test thật (không thể giả mạo ID token đã ký của Google) —
  // thêm như phòng ngừa chủ động.
  const verifiedEmail = payload.email_verified ? email : null

  // Ưu tiên khớp theo google_id (đã từng đăng nhập Google); nếu chưa, thử khớp theo email đã xác thực
  // để liên kết vào tài khoản đã có sẵn (vd trước đó đăng ký bằng SĐT, cùng email).
  let user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE google_id=?`, [googleId])
  let isNewUser = false

  if (!user && verifiedEmail) {
    user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE email=?`, [verifiedEmail])
    if (user) {
      await query('UPDATE users SET google_id=? WHERE id=?', [googleId, user.id])
      user.google_id = googleId
    }
  }

  if (!user) {
    isNewUser = true
    // INSERT IGNORE + SELECT lại — cùng lý do/cùng fix với 2 nhánh SĐT/email phía trên (2 request
    // đăng nhập Google đồng thời cho CÙNG 1 tài khoản Google mới, vd double-tap nút "Đăng nhập bằng
    // Google"). google_id có UNIQUE nên trước đây request thứ 2 gây ER_DUP_ENTRY thay vì đăng nhập
    // thành công.
    await query(
      'INSERT IGNORE INTO users (id, google_id, email, name, avatar_url) VALUES (?, ?, ?, ?, ?)',
      [uuid(), googleId, email, payload.name ?? null, payload.picture ?? null],
    )
    user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE google_id=?`, [googleId])
    if (!user) {
      // Cực hiếm: INSERT IGNORE bị bỏ qua do TRÙNG EMAIL với 1 tài khoản khác (không phải trùng
      // google_id — trường hợp đó re-SELECT ở trên đã tìm thấy) — không phải race timing, mà là
      // xung đột dữ liệu thật. Báo lỗi rõ ràng thay vì để checkLoginAllowed/issueSession nhận user
      // undefined rồi crash.
      res.status(409).json({ success: false, error: 'Email này đã được dùng cho một tài khoản khác' }); return
    }
  }

  if (!(await checkLoginAllowed(user, res))) return
  res.json({ success: true, data: await issueSession(user, isNewUser) })
})

// POST /v1/auth/token/refresh
router.post('/token/refresh', refreshLimiter, async (req: Request, res: Response): Promise<void> => {
  const { refresh_token } = req.body as { refresh_token?: string }
  if (!refresh_token) { res.status(400).json({ success: false, error: 'refresh_token là bắt buộc' }); return }

  try {
    const payload = jwt.verify(refresh_token, REFRESH_SECRET) as { sub: string }
    const stored  = await queryOne<{ user_id: string }>(
      'SELECT user_id FROM refresh_tokens WHERE token=? AND expires_at > NOW()', [hashToken(refresh_token)]
    )
    if (!stored) { res.status(401).json({ success: false, error: 'Refresh token không hợp lệ' }); return }

    const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE id=?`, [payload.sub])
    if (!user) { res.status(401).json({ success: false, error: 'User không tồn tại' }); return }
    if (user.is_locked) { res.status(403).json({ success: false, error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.' }); return }

    const newAccess   = signAccess(user)
    const days        = sessionDays(user)
    const newRefresh  = signRefresh(user.id, days)
    const rfExpires   = new Date(Date.now() + days * 86400000)

    // F-022: DELETE + INSERT trong 1 transaction để tránh mất token khi server crash giữa hai thao tác
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      const [del] = await conn.execute<import('mysql2').ResultSetHeader>('DELETE FROM refresh_tokens WHERE token=?', [hashToken(refresh_token)])
      if (del.affectedRows !== 1) {
        // Token đã bị dùng bởi request song song (race condition) — từ chối
        await conn.rollback()
        res.status(401).json({ success: false, error: 'Refresh token không hợp lệ' }); return
      }
      await conn.execute('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)', [user.id, hashToken(newRefresh), rfExpires])
      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }

    res.json({ success: true, data: { access_token: newAccess, refresh_token: newRefresh } })
  } catch {
    res.status(401).json({ success: false, error: 'Refresh token không hợp lệ' })
  }
})

// GET /v1/auth/me
router.get('/me', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE id=?`, [req.user!.id])
  if (!user) { res.status(404).json({ success: false, error: 'User không tồn tại' }); return }
  res.json({ success: true, data: { user: safeUser(user) } })
})

// PUT /v1/auth/me/health-sharing { share: boolean; scope?: 'family'|'group' } — người dùng TỰ quyết
// định có cho gia đình xem/nhận thông báo về sức khỏe của mình không (thuốc, nước, bước chân, lần
// hoạt động cuối). Chỉ đặt cho CHÍNH MÌNH. `scope` (ADR-0012, TASK-018): 'family' (mặc định, chỉ
// nhánh mình) hoặc 'group' (cả dòng họ cùng xem, qua GET /family-groups/:gid/elders/today) — không
// gửi thì GIỮ NGUYÊN giá trị hiện tại (không ép về 'family'), chỉ đổi share_health.
router.put('/me/health-sharing', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { share, scope } = req.body as { share?: unknown; scope?: unknown }
  if (typeof share !== 'boolean') { res.status(400).json({ success: false, error: 'share phải là true hoặc false' }); return }
  if (scope !== undefined && scope !== 'family' && scope !== 'group') {
    res.status(400).json({ success: false, error: "scope phải là 'family' hoặc 'group'" }); return
  }
  const at = new Date()
  if (scope !== undefined) {
    await query('UPDATE users SET share_health=?, health_consent_at=?, health_share_scope=? WHERE id=?', [share ? 1 : 0, at, scope, req.user!.id])
  } else {
    await query('UPDATE users SET share_health=?, health_consent_at=? WHERE id=?', [share ? 1 : 0, at, req.user!.id])
  }
  const row = await queryOne<{ health_share_scope: 'family' | 'group' }>('SELECT health_share_scope FROM users WHERE id=?', [req.user!.id])
  res.json({ success: true, data: { share_health: share, health_consent_at: at.toISOString(), health_share_scope: row?.health_share_scope ?? 'family' } })
})

const VALID_ROLES = ['grandchild', 'parent', 'elder']
const HEADER_MODES = ['default', 'memories', 'custom']

// URL ảnh do chính server phục vụ (`${PUBLIC_BASE_URL}/static/<file>`), tránh nhúng ảnh từ máy chủ lạ.
function isOwnStaticUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > 500) return false
  try {
    const u = new URL(value)
    const base = new URL(process.env.PUBLIC_BASE_URL || 'http://localhost:3000')
    return u.host === base.host && u.pathname.startsWith('/static/') && !u.pathname.includes('..')
  } catch { return false }
}
// Con cháu và Bố mẹ có quyền như nhau (mọi kiểm tra quyền chỉ so với 'elder') — đổi qua lại giữa 2
// vai trò này không mở khoá gì thêm nên được phép cả sau khi đã vào gia đình.
const CAREGIVER_ROLES = ['grandchild', 'parent']

// PUT /v1/auth/profile
// `role` (grandchild/parent/elder) quyết định toàn bộ giao diện tối giản + ẩn thanh toán cho Ông bà — trước
// đây route này cho tự đổi `role` bất cứ lúc nào không giới hạn, đủ để 1 tài khoản elder tự đặt
// role='grandchild' để mở khoá menu thanh toán rồi đổi lại. `role` giờ chỉ đổi được TRƯỚC KHI tham
// gia gia đình nào (đúng luồng onboarding thật: chọn "Tôi là Ông/Bà" ở CompleteProfile) — sau khi đã
// vào ít nhất 1 gia đình, role coi như cố định, đổi vai trò trong gia đình phải qua
// PUT /families/:fid/members/:mid (chỉ admin gia đình mới làm được, không tự làm được).
// Trước đây thiếu `role` trong body còn âm thầm RESET role về 'grandchild' (COALESCE sai) — sửa
// luôn bằng COALESCE đúng cách.
router.put('/profile', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { name, role, font_size, avatar_url, birth_date, header_mode, header_preset, header_photo_url } = req.body as
    { name?: string; role?: string; font_size?: string; avatar_url?: string; birth_date?: string | null
      header_mode?: string; header_preset?: string | null; header_photo_url?: string | null }

  // Ảnh header: chỉ nhận chế độ hợp lệ, khoá ảnh mặc định dạng slug, và ảnh nằm trong kho /static của chính hệ thống
  // (không cho URL ngoài — tránh theo dõi người xem qua ảnh bên thứ ba).
  if (header_mode !== undefined && !HEADER_MODES.includes(header_mode)) {
    res.status(400).json({ success: false, error: 'header_mode không hợp lệ' }); return
  }
  if (header_preset != null && !/^[a-z0-9-]{1,30}$/.test(header_preset)) {
    res.status(400).json({ success: false, error: 'header_preset không hợp lệ' }); return
  }
  if (header_photo_url != null && !isOwnStaticUrl(header_photo_url)) {
    res.status(400).json({ success: false, error: 'Ảnh header phải là ảnh đã tải lên Golden Memories' }); return
  }
  if (header_mode === 'custom' && !header_photo_url) {
    res.status(400).json({ success: false, error: 'Chọn ảnh header trước' }); return
  }

  let nextRole: string | null = null
  if (role !== undefined) {
    if (!VALID_ROLES.includes(role)) { res.status(400).json({ success: false, error: 'role không hợp lệ' }); return }
    const alreadyInFamily = await queryOne('SELECT id FROM family_members WHERE user_id=? LIMIT 1', [req.user!.id])
    if (alreadyInFamily) {
      const current = await queryOne<{ role: string | null }>('SELECT role FROM users WHERE id=?', [req.user!.id])
      const currentRole = current?.role ?? 'grandchild'
      const caregiverSwap = CAREGIVER_ROLES.includes(currentRole) && CAREGIVER_ROLES.includes(role)
      if (currentRole !== role && !caregiverSwap) {
        res.status(400).json({ success: false, error: 'Không thể tự đổi vai trò sau khi đã tham gia gia đình' }); return
      }
    }
    nextRole = role
  }

  // Bug thật: birth_date=COALESCE(?,birth_date) không phân biệt được "field không gửi" (giữ
  // nguyên) với "gửi birth_date: null tường minh" (người dùng bấm xoá ngày sinh) — cả web
  // (ProfilePage.tsx) lẫn mobile (ProfileScreen.tsx) đều gửi birth_date: null khi xoá, nhưng
  // COALESCE coi NULL là "không đổi" nên hành động xoá không bao giờ có tác dụng thật, không báo
  // lỗi gì. Tách birth_date khỏi câu UPDATE chung, chỉ đưa vào SET khi field thực sự có mặt trong
  // body (kiểm tra bằng hasOwnProperty, không phải kiểm tra giá trị).
  const fields = [
    'name=COALESCE(?,name)', 'role=COALESCE(?,role)',
    'font_size=COALESCE(?,font_size)', 'avatar_url=COALESCE(?,avatar_url)',
  ]
  const params: unknown[] = [name ?? null, nextRole, font_size ?? null, avatar_url ?? null]
  if (Object.prototype.hasOwnProperty.call(req.body, 'birth_date')) {
    fields.push('birth_date=?')
    params.push(birth_date ?? null)
  }
  if (header_mode !== undefined) { fields.push('header_mode=?'); params.push(header_mode) }
  if (Object.prototype.hasOwnProperty.call(req.body, 'header_preset')) { fields.push('header_preset=?'); params.push(header_preset ?? null) }
  if (Object.prototype.hasOwnProperty.call(req.body, 'header_photo_url')) { fields.push('header_photo_url=?'); params.push(header_photo_url ?? null) }
  await query(`UPDATE users SET ${fields.join(', ')} WHERE id=?`, [...params, req.user!.id])
  const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE id=?`, [req.user!.id])
  res.json({ success: true, data: { user: safeUser(user!) } })
})

// POST /v1/auth/logout
router.post('/logout', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM refresh_tokens WHERE user_id=?', [req.user!.id])
  res.json({ success: true, data: { message: 'Đã đăng xuất' } })
})

// DELETE /v1/auth/me — người dùng tự xoá tài khoản (PDPD / yêu cầu của cửa hàng ứng dụng).
// Body: { confirm: 'DELETE' } (chống gọi nhầm).
//
// Thiết kế: KHÔNG xoá cứng dòng `users` — nhiều bảng nội dung chung của gia đình (memories, photos,
// calendar_events, greetings...) có khoá ngoại tới users(id) KHÔNG cascade; xoá cứng sẽ hỏng dữ liệu
// của người khác hoặc bị chặn. Thay vào đó:
//   - Ẩn danh dòng user: xoá email/SĐT/google_id/tên/ảnh đại diện/ngày sinh/push token, khoá đăng nhập
//     → nội dung do họ tạo trong gia đình vẫn còn, hiển thị là "Người dùng đã xoá".
//   - Xoá dữ liệu riêng tư của họ: sức khoẻ, thuốc, đơn thuốc, thông báo, bình luận, phiên đăng nhập.
//   - Rời mọi gia đình. Nếu là thành viên DUY NHẤT của gia đình → xoá cả gia đình (cascade) và file ảnh.
//   - Là quản trị DUY NHẤT của gia đình còn người khác → CHẶN (409), phải chuyển quyền trước để không
//     bỏ lại gia đình không ai quản lý.
router.delete('/me', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const body = req.body as { confirm?: string } | undefined
  if (body?.confirm !== 'DELETE') {
    res.status(400).json({ success: false, error: 'Thiếu xác nhận xoá tài khoản' }); return
  }
  const userId = req.user!.id

  const memberships = await query<{ family_id: string; role: string; members: number; admins: number }>(
    `SELECT fm.family_id, fm.role,
            (SELECT COUNT(*) FROM family_members x WHERE x.family_id = fm.family_id) AS members,
            (SELECT COUNT(*) FROM family_members x WHERE x.family_id = fm.family_id AND x.role='admin') AS admins
     FROM family_members fm WHERE fm.user_id=?`,
    [userId]
  )
  const blocking = memberships.find(m => m.role === 'admin' && m.admins === 1 && m.members > 1)
  if (blocking) {
    res.status(409).json({
      success: false,
      error: 'Bạn là quản trị viên duy nhất của một gia đình còn thành viên khác. Hãy chuyển quyền quản trị cho người khác trước khi xoá tài khoản.',
    }); return
  }
  const soloFamilies = memberships.filter(m => m.members === 1).map(m => m.family_id)

  const user = await queryOne<{ avatar_url: string | null }>('SELECT avatar_url FROM users WHERE id=?', [userId])
  // Gom URL file cần xoá khỏi đĩa TRƯỚC khi xoá dòng DB.
  const fileUrls: string[] = []
  if (user?.avatar_url) fileUrls.push(user.avatar_url)
  for (const fid of soloFamilies) {
    const photos = await query<{ original_url: string; thumbnail_url: string | null }>(
      'SELECT original_url, thumbnail_url FROM photos WHERE family_id=?', [fid]
    )
    for (const p of photos) { fileUrls.push(p.original_url); if (p.thumbnail_url) fileUrls.push(p.thumbnail_url) }
  }

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    for (const fid of soloFamilies) await conn.execute('DELETE FROM families WHERE id=?', [fid])
    await conn.execute('DELETE FROM medication_logs WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM medications WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM health_records WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM prescription_scans WHERE user_id=? OR scanned_by=?', [userId, userId])
    await conn.execute('DELETE FROM notifications WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM memory_reactions WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM memory_comments WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM visit_logs WHERE user_id=?', [userId])
    await conn.execute('DELETE FROM task_acks WHERE acked_by=?', [userId])
    await conn.execute('DELETE FROM upload_tokens WHERE created_by=?', [userId])
    await conn.execute('DELETE FROM refresh_tokens WHERE user_id=?', [userId])
    // Cây dòng họ: gỡ liên kết tài khoản khỏi nút (GIỮ nút + tên đã nhập) và đóng yêu cầu nhận nút đang chờ.
    await conn.execute('UPDATE persons SET user_id=NULL WHERE user_id=?', [userId])
    await conn.execute("UPDATE person_claims SET status='rejected', decided_at=NOW() WHERE user_id=? AND status='pending'", [userId])
    await conn.execute('DELETE FROM family_members WHERE user_id=?', [userId])
    await conn.execute(
      `UPDATE users SET name='Người dùng đã xoá', phone=NULL, email=NULL, google_id=NULL, avatar_url=NULL,
              birth_date=NULL, push_token=NULL, is_locked=1, is_admin=0, can_view_reports=0
       WHERE id=?`,
      [userId]
    )
    await conn.commit()
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }

  // Xoá file trên đĩa sau khi DB đã commit (best-effort — lỗi xoá file không làm hỏng việc xoá tài khoản).
  const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
  for (const url of fileUrls) {
    const m = /\/static\/([^/?#]+)$/.exec(url)
    if (!m) continue
    fs.promises.unlink(path.join(uploadsDir, path.basename(m[1]))).catch(() => { /* đã mất/không tồn tại */ })
  }
  logger.info(`[ACCOUNT DELETE] user=${userId} solo_families=${soloFamilies.length}`)
  res.json({ success: true, data: { message: 'Đã xoá tài khoản' } })
})

/** Cấp phiên cho tài khoản đã xác thực bằng cách KHÁC (vd link ghép ông bà, routes/pairing.ts). */
export async function issueSessionForUserId(userId: string): Promise<{ session: Awaited<ReturnType<typeof issueSession>> } | { error: 'not_found' | 'locked' }> {
  const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE id=?`, [userId])
  if (!user) return { error: 'not_found' }
  if (user.is_locked) return { error: 'locked' }
  return { session: await issueSession(user, false) }
}

export default router
