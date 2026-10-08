import { Request, Response, NextFunction } from 'express'
import { verifyAdminToken } from '../config/adminAuth'
import { auditAdmin } from '../services/adminAudit'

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
  req.admin = { email: payload.email, role: payload.role }
  req.adminJti = payload.jti
  next()
}

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Tài khoản chỉ xem ('viewer') KHÔNG được thực hiện bất kỳ thao tác ghi nào — chặn theo PHƯƠNG THỨC HTTP (mặc định từ chối)
 * thay vì liệt kê từng route, để route ghi thêm sau này cũng tự động được bảo vệ. Ngoại lệ duy nhất: đăng xuất phiên của chính mình.
 * Đặt SAU requireAdminToken.
 */
export function requireAdminWriteAccess(req: Request, res: Response, next: NextFunction): void {
  if (READ_METHODS.has(req.method) || req.path === '/auth/logout' || req.admin?.role === 'admin') { next(); return }
  auditAdmin('write_denied', req.ip || 'unknown', `${req.method} ${req.path}`.slice(0, 120))
  res.status(403).json({ success: false, error: 'Tài khoản này chỉ có quyền xem, không thể thực hiện thao tác này' })
}
