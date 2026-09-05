import { Router, Request, Response } from 'express'
import { query } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'

// Router gắn vào /v1/families — tìm kiếm toàn cục (Giai đoạn C, mục 7 của
// docs/project/ui-ux-upgrade-plan.md): gộp kết quả từ kỷ niệm, sự kiện, thành viên,
// lời chúc trong 1 lần gọi, thay vì chỉ tìm được sự kiện lịch như trước đây
// (`GET /:fid/events/search`, vẫn giữ nguyên cho màn Lịch dùng riêng).
const router = Router()

// '%'/'_' là ký tự đại diện của SQL LIKE — trước đây không escape nên tìm kiếm literal "%" khớp MỌI
// bản ghi (thành wildcard "match tất cả") thay vì chỉ các bản ghi thực sự chứa ký tự "%". Không phải
// lỗ hổng injection (đã dùng bind param ?) — chỉ là kết quả tìm kiếm sai khi query chứa % hoặc _.
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, c => `\\${c}`)
}

router.get('/:fid/search', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const q = String(req.query.q || '').trim()
  if (!q) { res.json({ success: true, data: { memories: [], events: [], members: [], greetings: [] } }); return }
  const like = `%${escapeLike(q)}%`
  const fid = req.params.fid

  const [memories, events, members, greetings] = await Promise.all([
    query<Record<string, unknown>>(
      `SELECT id, title, DATE_FORMAT(event_date,'%Y-%m-%d') AS event_date, cover_photo_url
       FROM memories WHERE family_id=? AND (title LIKE ? OR description LIKE ?)
       ORDER BY event_date DESC LIMIT 8`,
      [fid, like, like],
    ),
    // Chỉ sự kiện công khai hoặc do chính người tìm tạo — khớp đúng luật riêng tư
    // đã áp dụng ở GET /:fid/events (không lộ sự kiện riêng tư của người khác).
    query<Record<string, unknown>>(
      `SELECT id, title, event_type, DATE_FORMAT(solar_date,'%Y-%m-%d') AS solar_date
       FROM calendar_events WHERE family_id=? AND (is_private=0 OR created_by=?) AND title LIKE ?
       ORDER BY solar_date DESC LIMIT 8`,
      [fid, req.user!.id, like],
    ),
    query<Record<string, unknown>>(
      `SELECT u.id, u.name, u.avatar_url, fm.role
       FROM family_members fm INNER JOIN users u ON fm.user_id = u.id
       WHERE fm.family_id=? AND u.name LIKE ? LIMIT 8`,
      [fid, like],
    ),
    // Lời chúc RIÊNG TƯ giữa 2 người — chỉ tìm trong lời chúc CHÍNH người tìm là người
    // gửi hoặc người nhận, không phải mọi lời chúc trong gia đình (khớp đúng luật hiện có
    // ở GET /greetings/received và /greetings/sent).
    query<Record<string, unknown>>(
      `SELECT g.id, g.content, g.occasion, g.created_at,
              JSON_OBJECT('id', s.id, 'name', s.name) AS sender,
              JSON_OBJECT('id', r.id, 'name', r.name) AS receiver
       FROM greetings g
       INNER JOIN users s ON g.sender_id = s.id
       INNER JOIN users r ON g.receiver_id = r.id
       WHERE g.family_id=? AND (g.sender_id=? OR g.receiver_id=?) AND g.content LIKE ?
       ORDER BY g.created_at DESC LIMIT 8`,
      [fid, req.user!.id, req.user!.id, like],
    ),
  ])

  const parsedGreetings = greetings.map(g => ({
    ...g,
    sender: typeof g.sender === 'string' ? JSON.parse(g.sender) : g.sender,
    receiver: typeof g.receiver === 'string' ? JSON.parse(g.receiver) : g.receiver,
  }))

  res.json({ success: true, data: { memories, events, members, greetings: parsedGreetings } })
})

export default router
