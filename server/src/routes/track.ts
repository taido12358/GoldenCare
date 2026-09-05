import { Router, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { query } from '../config/db'
import { JWT_SECRET } from '../config/jwt'
import { rateLimit } from '../middleware/rateLimit'

// ── Ghi nhận lượt truy cập (cho thống kê admin) ──────────────────────────────
// Public: web gọi 1 lần mỗi phiên trình duyệt (kể cả khách chưa đăng nhập → user_id NULL).
const router = Router()

// Route public không cần đăng nhập, trước đây không có giới hạn tốc độ nào — 1 client có thể spam
// vô hạn dòng vào visit_logs (làm phình bảng + sai lệch số liệu thống kê admin). 200/10 phút dư sức
// cho việc gọi thật (1 lần/phiên trình duyệt) nhưng vẫn chặn được spam.
const visitLimiter = rateLimit({ windowMs: 10 * 60_000, max: 200 })

router.post('/visit', visitLimiter, async (req: Request, res: Response): Promise<void> => {
  const { platform, path } = req.body as { platform?: string; path?: string }
  const pf = platform === 'app' ? 'app' : 'web'

  // Gắn user nếu có token hợp lệ — best-effort, không bắt buộc đăng nhập
  let userId: string | null = null
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) {
    try { userId = (jwt.verify(header.slice(7), JWT_SECRET) as { id: string }).id } catch { /* khách */ }
  }

  await query(
    "INSERT INTO visit_logs (user_id, platform, kind, path) VALUES (?, ?, 'visit', ?)",
    [userId, pf, (path ?? '').slice(0, 255) || null],
  )
  res.json({ success: true, data: { ok: true } })
})

export default router
