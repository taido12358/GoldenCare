import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { ensureLogsForUser, nowHHMMVN } from '../services/medicationLogs'
import { getOccurrences } from './calendar'
import { todayISO, addDaysISO } from '../utils/dateUtils'

const router = Router()
const YMD_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

interface MedLog { id: string; medication_id: string; scheduled_time: string; status: 'pending' | 'taken' | 'skipped' | 'missed'; taken_at: string | null; medication_name: string; dosage: string | null; photo_url: string | null }

/**
 * GET /v1/families/:fid/members/:uid/today?date=YYYY-MM-DD
 * Gom MỘT lần mọi thứ của "Hôm nay" cho một thành viên (mặc định giờ VN): thuốc, nước, bước chân, sự kiện
 * sắp tới trong 7 ngày (gồm ngày Âm/giỗ), lời chúc chưa đọc. Một request thay cho 5–6 request — quan trọng trên
 * mạng yếu của ông bà; và dùng lại cho trang "Hôm nay ông bà thế nào" của con cháu (giai đoạn 2).
 * Quyền: người gọi phải thuộc gia đình :fid (requireFamilyMember) và :uid cũng phải là thành viên gia đình đó.
 * Không trả bất kỳ thông tin thanh toán/dung lượng nào (Rule/05 #8).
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

  await ensureLogsForUser(uid, date) // sinh log thuốc còn thiếu (INSERT IGNORE — an toàn gọi lặp)
  const logs = await query<MedLog>(
    `SELECT l.id, l.medication_id, l.scheduled_time, l.status, l.taken_at, m.medication_name, m.dosage, m.photo_url
     FROM medication_logs l INNER JOIN medications m ON l.medication_id = m.id
     WHERE l.user_id=? AND l.log_date=? ORDER BY l.scheduled_time ASC`, [uid, date])
  const now = nowHHMMVN()
  const isToday = date === todayISO()
  const pending = logs.filter(l => l.status === 'pending')
  const next = pending[0] ?? null

  const record = await queryOne<{ steps: number | null; step_goal: number | null; water_intake_ml: number | null; water_goal_ml: number | null }>(
    'SELECT steps, step_goal, water_intake_ml, water_goal_ml FROM health_records WHERE user_id=? AND record_date=?', [uid, date])

  const occ = await getOccurrences(fid, req.user!.id, date, addDaysISO(date, 7))
  const events = occ.slice(0, 6).map(e => ({
    id: e.id, title: e.title, event_type: e.event_type, solar_date: e.solar_date, days_until: e.days_until,
    lunar_day: e.lunar_day, lunar_month: e.lunar_month, is_holiday: e.is_holiday, category_icon: e.category_icon,
  }))

  // Lời chúc chưa đọc: chỉ của CHÍNH người gọi (người khác không cần biết ông bà còn lời chúc nào chưa đọc)
  let unreadGreetings: number | null = null
  if (uid === req.user!.id) {
    const row = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM greetings WHERE receiver_id=? AND family_id=? AND read_at IS NULL', [uid, fid])
    unreadGreetings = Number(row?.n ?? 0)
  }

  res.json({
    success: true,
    data: {
      date,
      person: { id: person.id, name: person.name, role: person.role },
      medications: {
        total: logs.length,
        taken: logs.filter(l => l.status === 'taken').length,
        missed: logs.filter(l => l.status === 'missed').length,
        next: next ? { ...next, is_overdue: isToday && next.scheduled_time < now } : null,
        logs,
      },
      water: { ml: record?.water_intake_ml ?? 0, goal_ml: record?.water_goal_ml ?? 2000 },
      // Web không tự đo bước chân: null khi chưa có dữ liệu để giao diện ẩn thẻ thay vì hiện "0 bước" gây lo lắng.
      steps: record && (record.steps ?? 0) > 0 ? { steps: record.steps ?? 0, goal: record.step_goal ?? 8000 } : null,
      events,
      unread_greetings: unreadGreetings,
    },
  })
})

export default router
