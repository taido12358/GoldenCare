import { Router, Request, Response } from 'express'
import 'express-async-errors'
import { query } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { todayISO, addDaysISO } from '../utils/dateUtils'
import { buildHomeTasks, ACK_KEY_RE } from '../services/homeTasks'

const router = Router()
const ackLimiter = rateLimit({ windowMs: 60_000, max: 60, message: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.' })

// "Nhiệm vụ hôm nay" là việc của người chăm sóc (con cháu / bố mẹ / quản trị gia đình). Ông bà không dùng
// Trang chủ Con cháu và không được xem việc của người khác ⇒ chặn cả theo vai trò gia đình lẫn vai trò tài khoản.
function isCarer(req: Request): boolean {
  return req.familyRole !== 'elder' && req.user?.role !== 'elder'
}

// GET /v1/families/:fid/tasks/today — danh sách nhiệm vụ hôm nay (tính từ dữ liệu thật, xem services/homeTasks.ts)
router.get('/:fid/tasks/today', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  if (!isCarer(req)) { res.status(403).json({ success: false, error: 'Chỉ người chăm sóc mới xem được nhiệm vụ hôm nay' }); return }
  res.json({ success: true, data: await buildHomeTasks(req.params.fid, req.user!.id) })
})

// PUT /v1/families/:fid/tasks/:key/ack — đánh dấu "đã nhắc / đã gọi" cho cả gia đình (chỉ nhiệm vụ đang tồn tại hôm nay)
router.put('/:fid/tasks/:key/ack', requireAuth, requireFamilyMember, ackLimiter, async (req: Request, res: Response): Promise<void> => {
  if (!isCarer(req)) { res.status(403).json({ success: false, error: 'Chỉ người chăm sóc mới đánh dấu được nhiệm vụ' }); return }
  const { fid, key } = req.params
  if (!ACK_KEY_RE.test(key)) { res.status(400).json({ success: false, error: 'Mã nhiệm vụ không hợp lệ' }); return }

  // Chỉ nhận khoá của nhiệm vụ đang thật sự tồn tại hôm nay (không để ghi rác / khoá của gia đình khác vào bảng).
  const current = await buildHomeTasks(fid, req.user!.id)
  const task = current.tasks.find(t => t.key === key && t.completable === 'ack')
  if (!task) { res.status(404).json({ success: false, error: 'Nhiệm vụ này không còn nữa (có thể người thân đã tự làm xong)' }); return }

  const date = todayISO()
  await query('INSERT IGNORE INTO task_acks (family_id, task_key, task_date, acked_by) VALUES (?,?,?,?)', [fid, key, date, req.user!.id])
  // Dọn dấu cũ (>14 ngày) ngay trong lúc ghi — không cần cron riêng.
  await query('DELETE FROM task_acks WHERE task_date < ?', [addDaysISO(date, -14)])
  const after = await buildHomeTasks(fid, req.user!.id)
  res.json({ success: true, data: { task: after.tasks.find(t => t.key === key) ?? null, summary: after.summary } })
})

// DELETE /v1/families/:fid/tasks/:key/ack — bỏ dấu "đã nhắc" (bấm nhầm)
router.delete('/:fid/tasks/:key/ack', requireAuth, requireFamilyMember, ackLimiter, async (req: Request, res: Response): Promise<void> => {
  if (!isCarer(req)) { res.status(403).json({ success: false, error: 'Chỉ người chăm sóc mới bỏ được dấu nhiệm vụ' }); return }
  const { fid, key } = req.params
  if (!ACK_KEY_RE.test(key)) { res.status(400).json({ success: false, error: 'Mã nhiệm vụ không hợp lệ' }); return }
  await query('DELETE FROM task_acks WHERE family_id=? AND task_key=? AND task_date=?', [fid, key, todayISO()])
  res.json({ success: true, data: { ok: true } })
})

export default router
