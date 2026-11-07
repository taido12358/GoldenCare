/**
 * Xác thực TÀI KHOẢN ADMIN CỐ ĐỊNH (tách hẳn khỏi người dùng thường).
 *
 * - Chỉ có đúng 1 tài khoản admin, khai báo bằng biến môi trường (ADMIN_LOGIN_EMAIL +
 *   ADMIN_PASSWORD_HASH) — KHÔNG lưu trong bảng `users`, KHÔNG có đăng ký, KHÔNG thể cấp quyền admin
 *   cho người khác qua API.
 * - Token admin ký bằng secret RIÊNG (ADMIN_JWT_SECRET ≠ JWT_SECRET) và mang aud="admin": token người
 *   dùng không dùng được ở route admin và ngược lại (middleware/adminAuth.ts + middleware/auth.ts).
 * - Mật khẩu băm bằng scrypt của Node (không thêm dependency). Định dạng lưu trong env dùng dấu ':'
 *   thay vì '$' — Docker Compose nội suy biến '$xxx' trong file .env nên '$' sẽ làm hỏng giá trị.
 *
 * Mọi hàm đọc env LAZY (mỗi lần gọi) để test đổi env được và server không sập khi chưa cấu hình admin.
 */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto'
import jwt from 'jsonwebtoken'

export const ADMIN_AUDIENCE = 'admin'
export const ADMIN_ISSUER = 'goldenmemories-admin'

// Blacklist jti của token đã logout — in-memory, đủ vì single-instance và TTL token ngắn (≤60 phút).
// Không cần persist: sau restart tất cả token cũ đều expire tự nhiên theo TTL.
const revokedJtis = new Set<string>()
export function revokeAdminJti(jti: string): void { revokedJtis.add(jti) }
export function isAdminJtiRevoked(jti: string): boolean { return revokedJtis.has(jti) }

const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1
const KEYLEN = 64
const HASH_FORMAT = /^scrypt:\d+:\d+:\d+:[0-9a-f]+:[0-9a-f]+$/

interface AdminConfig {
  email: string
  passwordHash: string
  jwtSecret: string
  ttlMinutes: number
}

export function getAdminConfig(): AdminConfig | null {
  const email = (process.env.ADMIN_LOGIN_EMAIL || '').trim().toLowerCase()
  const passwordHash = (process.env.ADMIN_PASSWORD_HASH || '').trim()
  const jwtSecret = process.env.ADMIN_JWT_SECRET || ''
  if (!email || !HASH_FORMAT.test(passwordHash) || jwtSecret.length < 32) return null
  const ttl = parseInt(process.env.ADMIN_JWT_EXPIRES_MINUTES || '60')
  return { email, passwordHash, jwtSecret, ttlMinutes: Number.isFinite(ttl) && ttl > 0 ? Math.min(ttl, 24 * 60) : 60 }
}

function scryptAsync(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEYLEN, { N: n, r, p, maxmem: 128 * n * r * 2 }, (err, key) => (err ? reject(err) : resolve(key)))
  })
}

/** Băm mật khẩu → chuỗi `scrypt:N:r:p:saltHex:hashHex` để dán vào ADMIN_PASSWORD_HASH. */
export async function hashAdminPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P)
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt.toString('hex')}:${key.toString('hex')}`
}

export async function verifyPasswordHash(password: string, stored: string): Promise<boolean> {
  if (!HASH_FORMAT.test(stored)) return false
  const [, n, r, p, saltHex, hashHex] = stored.split(':')
  const expected = Buffer.from(hashHex, 'hex')
  let actual: Buffer
  try {
    actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), Number(n), Number(r), Number(p))
  } catch {
    return false
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

// Hash giả để vẫn tốn thời gian scrypt khi email SAI — tránh lộ "email này có tồn tại không" qua độ trễ.
const DUMMY_HASH = `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${'00'.repeat(16)}:${'00'.repeat(KEYLEN)}`

function sameEmail(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a.trim().toLowerCase()).digest()
  const hb = createHash('sha256').update(b.trim().toLowerCase()).digest()
  return timingSafeEqual(ha, hb)
}

/**
 * Vai trò admin: 'admin' = toàn quyền (khoá/mở khoá tài khoản…); 'viewer' = CHỈ XEM (thống kê, danh sách) —
 * mọi thao tác ghi bị server từ chối (middleware requireAdminWriteAccess). Vai trò lấy từ CẤU HÌNH theo email,
 * KHÔNG nằm trong token — đổi cấu hình là đổi quyền ngay, token cũ không thể "nâng quyền".
 */
export type AdminRole = 'admin' | 'viewer'
export interface AdminAccount { email: string; passwordHash: string; role: AdminRole }

/**
 * Tài khoản đang cấu hình:
 * - Tài khoản chính   : ADMIN_LOGIN_EMAIL / ADMIN_PASSWORD_HASH          (role 'admin')
 * - Tài khoản admin 2 : ADMIN2_LOGIN_EMAIL / ADMIN2_PASSWORD_HASH         (role 'admin')
 * - Tài khoản chỉ xem : ADMIN_VIEWER_EMAIL / ADMIN_VIEWER_PASSWORD_HASH   (role 'viewer')
 * Bỏ qua tài khoản nào cấu hình sai format hoặc trùng email với tài khoản trước.
 */
export function getAdminAccounts(): AdminAccount[] {
  const cfg = getAdminConfig()
  if (!cfg) return []
  const accounts: AdminAccount[] = [{ email: cfg.email, passwordHash: cfg.passwordHash, role: 'admin' }]
  const taken = new Set([cfg.email])

  // Tài khoản admin thứ 2 (toàn quyền)
  const admin2Email = (process.env.ADMIN2_LOGIN_EMAIL || '').trim().toLowerCase()
  const admin2Hash = (process.env.ADMIN2_PASSWORD_HASH || '').trim()
  if (admin2Email && HASH_FORMAT.test(admin2Hash) && !taken.has(admin2Email)) {
    accounts.push({ email: admin2Email, passwordHash: admin2Hash, role: 'admin' })
    taken.add(admin2Email)
  }

  // Tài khoản chỉ xem
  const viewerEmail = (process.env.ADMIN_VIEWER_EMAIL || '').trim().toLowerCase()
  const viewerHash = (process.env.ADMIN_VIEWER_PASSWORD_HASH || '').trim()
  if (viewerEmail && HASH_FORMAT.test(viewerHash) && !taken.has(viewerEmail)) {
    accounts.push({ email: viewerEmail, passwordHash: viewerHash, role: 'viewer' })
  }
  return accounts
}

export function adminAccountByEmail(email: string): AdminAccount | null {
  let found: AdminAccount | null = null
  for (const a of getAdminAccounts()) if (sameEmail(email, a.email)) found = a
  return found
}

/** Xác thực email + mật khẩu → tài khoản khớp (kèm vai trò) hoặc null. Thời gian gần như không đổi dù sai chỗ nào. */
export async function authenticateAdmin(email: string, password: string): Promise<AdminAccount | null> {
  if (getAdminAccounts().length === 0) return null
  const match = adminAccountByEmail(email)
  const passOk = await verifyPasswordHash(password, match ? match.passwordHash : DUMMY_HASH)
  return match && passOk ? match : null
}

/** Kiểm tra email + mật khẩu admin (thời gian gần như không đổi dù email/mật khẩu sai chỗ nào). */
export async function verifyAdminCredentials(email: string, password: string): Promise<boolean> {
  return (await authenticateAdmin(email, password)) !== null
}

export interface AdminTokenPayload { email: string; sub: string; aud: string; iss: string; exp: number; jti?: string; role: AdminRole }

/** Ký token cho tài khoản `email` (mặc định: tài khoản chính). Vai trò KHÔNG đưa vào token. */
export function signAdminToken(email?: string): { token: string; expiresInSec: number } | null {
  const cfg = getAdminConfig()
  if (!cfg) return null
  const account = email ? adminAccountByEmail(email) : getAdminAccounts()[0]
  if (!account) return null
  const expiresInSec = cfg.ttlMinutes * 60
  const token = jwt.sign({ email: account.email }, cfg.jwtSecret, {
    algorithm: 'HS256',
    audience: ADMIN_AUDIENCE,
    issuer: ADMIN_ISSUER,
    subject: 'admin',
    expiresIn: expiresInSec,
    jwtid: randomBytes(12).toString('hex'),
  })
  return { token, expiresInSec }
}

/** Trả payload nếu token là token ADMIN hợp lệ (đúng secret, aud, iss, chưa hết hạn, chưa bị revoke), ngược lại null. */
export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const cfg = getAdminConfig()
  if (!cfg) return null
  try {
    const payload = jwt.verify(token, cfg.jwtSecret, {
      algorithms: ['HS256'], audience: ADMIN_AUDIENCE, issuer: ADMIN_ISSUER,
    }) as Omit<AdminTokenPayload, 'role'>
    // Tài khoản trong token phải CÒN được cấu hình; vai trò lấy từ cấu hình hiện tại (không tin token).
    const account = typeof payload.email === 'string' ? adminAccountByEmail(payload.email) : null
    if (!account) return null
    if (payload.jti && isAdminJtiRevoked(payload.jti)) return null
    return { ...payload, email: account.email, role: account.role }
  } catch {
    return null
  }
}
