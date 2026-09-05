import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { query, queryOne } from '../config/db'
import { JWT_SECRET } from '../config/jwt'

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

// Quyền "chỉ xem báo cáo" — tách khỏi requireAdmin để cấp cho người CHỈ cần xem thống kê/danh sách
// người dùng, KHÔNG được khoá/mở khoá tài khoản hay cấp/thu quyền admin (những thao tác đó vẫn bắt
// buộc requireAdmin riêng). is_admin=1 tự động qua được luôn (full quyền bao gồm cả xem báo cáo).
export async function requireReportAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
  const row = await queryOne<{ is_admin: number; can_view_reports: number }>(
    'SELECT is_admin, can_view_reports FROM users WHERE id=?', [req.user!.id]
  )
  if (!row?.is_admin && !row?.can_view_reports) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền xem báo cáo hệ thống' })
    return
  }
  next()
}

// ── Kiểm tra thành viên gia đình (:fid) — chặn IDOR trên toàn bộ route /:fid/... ──────────────
// Trước khi thêm middleware này, MỌI route dưới /v1/families/:fid/... chỉ kiểm tra "đã đăng nhập"
// (requireAuth) mà không kiểm tra req.user có thuộc :fid hay không — cho phép bất kỳ user hợp lệ
// nào đọc/ghi/xoá dữ liệu của BẤT KỲ gia đình nào nếu biết UUID. Gắn middleware này (sau
// requireAuth) cho mọi route có tham số `:fid` trong path để khôi phục ranh giới gia đình.
// Gán req.familyRole để route phía sau tái sử dụng (khỏi query lại) nếu cần biết admin/member/elder.
export async function requireFamilyMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  const familyId = req.params.fid
  const row = await queryOne<{ role: 'admin' | 'member' | 'elder' }>(
    'SELECT role FROM family_members WHERE family_id=? AND user_id=?', [familyId, req.user!.id]
  )
  if (!row) {
    res.status(403).json({ success: false, error: 'Bạn không thuộc gia đình này' })
    return
  }
  req.familyRole = row.role
  next()
}

// Chỉ admin của CHÍNH gia đình :fid — dùng sau requireFamilyMember (hoặc độc lập, tự query nếu
// req.familyRole chưa có). Dùng cho hành động nhạy cảm: đổi vai trò, xoá thành viên, thanh toán.
export function requireFamilyRole(...roles: Array<'admin' | 'member' | 'elder'>) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    let role = req.familyRole
    if (!role) {
      const row = await queryOne<{ role: 'admin' | 'member' | 'elder' }>(
        'SELECT role FROM family_members WHERE family_id=? AND user_id=?', [req.params.fid, req.user!.id]
      )
      if (!row) { res.status(403).json({ success: false, error: 'Bạn không thuộc gia đình này' }); return }
      role = row.role
      req.familyRole = role
    }
    if (!roles.includes(role)) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền thực hiện thao tác này' })
      return
    }
    next()
  }
}
