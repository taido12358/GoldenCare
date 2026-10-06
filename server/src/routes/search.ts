import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { getOccurrences } from './calendar'
import { todayISO, addDaysISO } from '../utils/dateUtils'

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

  // Bug thật (2026-09-23): thiếu điều kiện visibility_scope='group' khiến kỷ niệm/sự kiện "cả
  // dòng họ" (ADR-0011, tạo ở nhánh khác) không bao giờ xuất hiện trong tìm kiếm toàn cục, dù
  // hiện bình thường ở GET /:fid/memories và GET /:fid/events — khớp đúng pattern đã dùng ở đó.
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [fid])
  const groupId = familyGroup?.family_group_id ?? null

  // Bug thật (2026-09-23): trước đây đọc thẳng calendar_events.solar_date (ngày neo gốc lúc tạo) —
  // sự kiện lặp lại nhiều năm (vd sinh nhật tạo từ 2020) luôn hiện ngày 2020 thay vì lần xảy ra
  // sắp tới/gần nhất. Dùng lại getOccurrences() (đã khai triển đúng recurrence) + cùng logic gộp
  // "1 lần xảy ra gần nhất mỗi id" như GET /:fid/events/search (calendar.ts) thay vì query riêng.
  const eventsPromise = (async () => {
    const today = todayISO()
    const all = await getOccurrences(fid, req.user!.id, addDaysISO(today, -365), addDaysISO(today, 730), false)
    const qLower = q.toLowerCase()
    const matched = all.filter(e => e.title.toLowerCase().includes(qLower))
    const byId = new Map<string, typeof matched[number]>()
    for (const e of matched) {
      const cur = byId.get(e.id)
      if (!cur) { byId.set(e.id, e); continue }
      const eFuture = e.days_until >= 0
      const curFuture = cur.days_until >= 0
      if (eFuture && !curFuture) byId.set(e.id, e)
      else if (eFuture === curFuture && Math.abs(e.days_until) < Math.abs(cur.days_until)) byId.set(e.id, e)
    }
    return Array.from(byId.values()).sort((a, b) => a.days_until - b.days_until).slice(0, 8)
  })()

  const [memories, events, members, greetings] = await Promise.all([
    query<Record<string, unknown>>(
      `SELECT id, title, DATE_FORMAT(event_date,'%Y-%m-%d') AS event_date, cover_photo_url
       FROM memories
       WHERE (family_id=? OR (visibility_scope='group' AND family_group_id=?))
         AND (title LIKE ? OR description LIKE ?
              OR EXISTS (SELECT 1 FROM memory_audio a WHERE a.memory_id = memories.id AND a.transcript LIKE ?))
       ORDER BY event_date DESC LIMIT 8`,
      [fid, groupId, like, like, like],
    ),
    eventsPromise,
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
