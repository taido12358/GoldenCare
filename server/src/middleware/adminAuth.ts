import { Request, Response, NextFunction } from 'express'
import { verifyAdminToken } from '../config/adminAuth'

/**
 * Bắt buộc token ADMIN (aud="admin", ký bằng ADMIN_JWT_SECRET) cho toàn bộ /v1/admin/*.
 * Token của người dùng thường KHÔNG qua được (khác secret, khác aud) — và ngược lại requireAuth
 * (middleware/auth.ts) từ chối token admin.
 */
export function requireAdminToken(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Unauthorized' })
    return
  }
  const payload = verifyAdminToken(header.slice(7))
  if (!payload) {
    res.status(401).json({ success: false, error: 'Phiên quản trị không hợp lệ hoặc đã hết hạn' })
    return
  }
  req.admin = { email: payload.email }
  req.adminJti = payload.jti
  next()
}
