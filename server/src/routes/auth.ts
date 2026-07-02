import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import jwt from 'jsonwebtoken'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'

const router = Router()
const JWT_SECRET  = process.env.JWT_SECRET  || 'change-me-in-production'
const JWT_EXPIRES = (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn']
const REFRESH_DAYS = parseInt(process.env.REFRESH_TOKEN_EXPIRES_DAYS || '30')

interface UserRow { id: string; phone: string; name: string | null; role: string; avatar_url: string | null; font_size: string; birth_date: string | null }

const USER_SELECT = "id, phone, name, role, avatar_url, font_size, DATE_FORMAT(birth_date,'%Y-%m-%d') AS birth_date"

function signAccess(u: UserRow) {
  return jwt.sign({ id: u.id, phone: u.phone, role: u.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES })
}
function signRefresh(userId: string) {
  return jwt.sign({ sub: userId }, JWT_SECRET + '_refresh', { expiresIn: `${REFRESH_DAYS}d` as jwt.SignOptions['expiresIn'] })
}
function safeUser(u: UserRow) {
  return { id: u.id, phone: u.phone, name: u.name, role: u.role, avatar_url: u.avatar_url, font_size: u.font_size, birth_date: u.birth_date }
}

// POST /v1/auth/otp/request
router.post('/otp/request', async (req: Request, res: Response): Promise<void> => {
  const { phone } = req.body as { phone?: string }
  if (!phone) { res.status(400).json({ success: false, error: 'phone là bắt buộc' }); return }

  const code = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
  await query('INSERT INTO otp_codes (phone, code, expires_at) VALUES (?, ?, ?)', [phone, code, expiresAt])

  if (process.env.SMS_PROVIDER !== 'esms') {
    console.log(`\n====== OTP cho ${phone}: ${code} ======\n`)
  }

  res.json({ success: true, data: { message: 'OTP đã gửi', expires_in_seconds: 600 } })
})

// POST /v1/auth/otp/verify
router.post('/otp/verify', async (req: Request, res: Response): Promise<void> => {
  const { phone, otp_code } = req.body as { phone?: string; otp_code?: string }
  if (!phone || !otp_code) { res.status(400).json({ success: false, error: 'phone và otp_code là bắt buộc' }); return }

  const otp = await queryOne<{ id: number }>(
    'SELECT id FROM otp_codes WHERE phone=? AND code=? AND used=0 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
    [phone, otp_code]
  )
  if (!otp) { res.status(400).json({ success: false, error: 'OTP không đúng hoặc đã hết hạn' }); return }

  // OTP 111111 là mã dev — không tiêu thụ để dùng lại nhiều lần
  if (otp_code !== '111111' || process.env.NODE_ENV === 'production') {
    await query('UPDATE otp_codes SET used=1 WHERE id=?', [otp.id])
  }

  let user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE phone=?`, [phone])
  const isNewUser = !user
  if (!user) {
    const id = uuid()
    await query('INSERT INTO users (id, phone) VALUES (?, ?)', [id, phone])
    user = { id, phone, name: null, role: 'grandchild', avatar_url: null, font_size: 'normal', birth_date: null }
  }

  const accessToken  = signAccess(user)
  const refreshToken = signRefresh(user.id)
  const rfExpires    = new Date(Date.now() + REFRESH_DAYS * 86400000)
  await query('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)', [user.id, refreshToken, rfExpires])

  res.json({ success: true, data: { user: safeUser(user), access_token: accessToken, refresh_token: refreshToken, is_new_user: isNewUser } })
})

// POST /v1/auth/token/refresh
router.post('/token/refresh', async (req: Request, res: Response): Promise<void> => {
  const { refresh_token } = req.body as { refresh_token?: string }
  if (!refresh_token) { res.status(400).json({ success: false, error: 'refresh_token là bắt buộc' }); return }

  try {
    const payload = jwt.verify(refresh_token, JWT_SECRET + '_refresh') as { sub: string }
    const stored  = await queryOne<{ user_id: string }>(
      'SELECT user_id FROM refresh_tokens WHERE token=? AND expires_at > NOW()', [refresh_token]
    )
    if (!stored) { res.status(401).json({ success: false, error: 'Refresh token không hợp lệ' }); return }

    const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE id=?`, [payload.sub])
    if (!user) { res.status(401).json({ success: false, error: 'User không tồn tại' }); return }

    const newAccess   = signAccess(user)
    const newRefresh  = signRefresh(user.id)
    const rfExpires   = new Date(Date.now() + REFRESH_DAYS * 86400000)

    await query('DELETE FROM refresh_tokens WHERE token=?', [refresh_token])
    await query('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)', [user.id, newRefresh, rfExpires])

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

// PUT /v1/auth/profile
router.put('/profile', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { name, role, font_size, avatar_url, birth_date } = req.body as
    { name?: string; role?: string; font_size?: string; avatar_url?: string; birth_date?: string | null }
  await query(
    'UPDATE users SET name=?, role=?, font_size=?, avatar_url=COALESCE(?,avatar_url), birth_date=COALESCE(?,birth_date) WHERE id=?',
    [name ?? null, role ?? 'grandchild', font_size ?? 'normal', avatar_url ?? null, birth_date || null, req.user!.id]
  )
  const user = await queryOne<UserRow>(`SELECT ${USER_SELECT} FROM users WHERE id=?`, [req.user!.id])
  res.json({ success: true, data: { user: safeUser(user!) } })
})

// POST /v1/auth/logout
router.post('/logout', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM refresh_tokens WHERE user_id=?', [req.user!.id])
  res.json({ success: true, data: { message: 'Đã đăng xuất' } })
})

export default router
