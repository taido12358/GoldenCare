import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { query, queryOne } from '../config/db'

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production'

// Ghi nhận hoạt động cho thống kê admin: cập nhật users.last_active_at + 1 dòng visit_logs.
// Throttle 10 phút/user (map trong RAM) để không thêm 2 query vào MỌI request.
const lastTouch = new Map<string, number>()
const TOUCH_INTERVAL_MS = 10 * 60 * 1000

function touchActivity(req: Request, userId: string): void {
  const now = Date.now()
  if ((lastTouch.get(userId) ?? 0) > now - TOUCH_INTERVAL_MS) return
  lastTouch.set(userId, now)
  // App di động (bản cũ) không gửi header X-Platform → mặc định 'app'; web luôn gửi 'web'.
  const platform = req.headers['x-platform'] === 'web' ? 'web' : 'app'
  void query('UPDATE users SET last_active_at=NOW() WHERE id=?', [userId]).catch(() => {})
  void query(
    "INSERT INTO visit_logs (user_id, platform, kind, path) VALUES (?, ?, 'activity', ?)",
    [userId, platform, (req.originalUrl || '').slice(0, 255)],
  ).catch(() => {})
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Unauthorized' })
    return
  }
  const token = header.slice(7)
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { id: string; phone: string; role: string }
    req.user = payload
    touchActivity(req, payload.id)
    next()
  } catch {
    res.status(401).json({ success: false, error: 'Token không hợp lệ hoặc đã hết hạn' })
  }
}

// Quản trị TOÀN HỆ THỐNG (users.is_admin) — khác admin của 1 gia đình (family_members.role).
// Kiểm tra DB mỗi request (route admin ít traffic) để thu hồi quyền có hiệu lực ngay.
export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const row = await queryOne<{ is_admin: number }>('SELECT is_admin FROM users WHERE id=?', [req.user!.id])
  if (!row?.is_admin) {
    res.status(403).json({ success: false, error: 'Chỉ quản trị viên hệ thống mới truy cập được' })
    return
  }
  next()
}
