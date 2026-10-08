import { Router, Request, Response } from 'express'
import { queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { todayISO } from '../utils/dateUtils'
import { buildTodaySummary } from '../services/todaySummary'

const router = Router()
const YMD_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

/**
 * GET /v1/families/:fid/members/:uid/today?date=YYYY-MM-DD
 * Gom MỘT lần mọi thứ của "Hôm nay" cho một thành viên (mặc định giờ VN): thuốc, nước, bước chân, sự kiện
 * sắp tới trong 7 ngày (gồm ngày Âm/giỗ), lời chúc chưa đọc. Một request thay cho 5–6 request — quan trọng trên
 * mạng yếu của ông bà; và dùng lại cho trang "Hôm nay ông bà thế nào" của con cháu (giai đoạn 2).
 * Quyền: người gọi phải thuộc gia đình :fid (requireFamilyMember) và :uid cũng phải là thành viên gia đình đó.
 * Không trả bất kỳ thông tin thanh toán/dung lượng nào (Rule/05 #8).
 * Logic gom dữ liệu dùng chung với API tổng hợp cross-nhánh (server/src/services/todaySummary.ts,
 * ADR-0012) — route này CHỈ giữ phần kiểm tra quyền (:fid/:uid), không đổi hành vi/ranh giới cũ.
 */
router.get('/:fid/members/:uid/today', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { fid, uid } = req.params
  const rawDate = req.query.date
  if (rawDate !== undefined && (typeof rawDate !== 'string' || !YMD_RE.test(rawDate))) {
    res.status(400).json({ success: false, error: 'date không hợp lệ — dùng định dạng YYYY-MM-DD' }); return
  }
  const date = typeof rawDate === 'string' ? rawDate : todayISO()

  const person = await queryOne<{ id: string; name: string | null; role: string; share_health: number }>(
    `SELECT u.id, u.name, fm.role, u.share_health FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
     WHERE fm.family_id=? AND fm.user_id=?`, [fid, uid])
  if (!person) { res.status(404).json({ success: false, error: 'Không tìm thấy thành viên trong gia đình này' }); return }
  // Người khác chỉ xem được khi người này còn chia sẻ sức khỏe với gia đình (ADR-0010)
  if (uid !== req.user!.id && !person.share_health) {
    res.status(403).json({ success: false, error: `${person.name ?? 'Người này'} đã tắt chia sẻ thông tin sức khỏe với gia đình`, code: 'HEALTH_SHARING_OFF' }); return
  }

  const summary = await buildTodaySummary(fid, uid, date, req.user!.id, { id: person.id, name: person.name, role: person.role })
  res.json({ success: true, data: summary })
})

export default router
