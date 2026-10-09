import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { createNotification } from '../utils/notify'
import { MAX_GREETING_CHARS, cursorClause } from './greetingChat'

// Router gắn vào /v1/greetings
export const greetingRouter = Router()
// Router gắn vào /v1/families
export const familyGreetingRouter = Router()

// GET /v1/greetings/calendar-dots?start=YYYY-MM-DD&end=YYYY-MM-DD
// Lời chúc gửi + nhận của người dùng theo từng ngày — dùng để vẽ dot trên lịch.
greetingRouter.get('/calendar-dots', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { start, end } = req.query as { start?: string; end?: string }
  if (!start || !end) { res.status(400).json({ success: false, error: 'start và end là bắt buộc' }); return }

  const rows = await query<{ date: string; sent: number; received: number }>(
    `SELECT DATE_FORMAT(g.created_at, '%Y-%m-%d') AS date,
            SUM(g.sender_id   = ?) AS sent,
            SUM(g.receiver_id = ?) AS received
     FROM greetings g
     WHERE (g.sender_id = ? OR g.receiver_id = ?)
       AND DATE(g.created_at) BETWEEN ? AND ?
     GROUP BY DATE_FORMAT(g.created_at, '%Y-%m-%d')`,
    [req.user!.id, req.user!.id, req.user!.id, req.user!.id, start, end]
  )
  const dots: Record<string, { sent: number; received: number }> = {}
  for (const r of rows) {
    dots[r.date] = { sent: Number(r.sent), received: Number(r.received) }
  }
  res.json({ success: true, data: { dots } })
})

// GET /v1/greetings/templates
greetingRouter.get('/templates', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { occasion, style } = req.query as { occasion?: string; style?: string }
  const params: unknown[] = []
  let where = ''
  if (occasion) { where += ' WHERE occasion=?'; params.push(occasion) }
  if (style)    { where += (where ? ' AND' : ' WHERE') + ' style=?'; params.push(style) }
  const templates = await query(`SELECT * FROM greeting_templates${where} ORDER BY id ASC`, params)
  res.json({ success: true, data: { templates } })
})

// GET /v1/greetings/received
greetingRouter.get('/received', requireAuth, async (req: Request, res: Response): Promise<void> => {
  // page cực lớn nội suy vào SQL LIMIT/OFFSET dạng số khoa học ("1e+26") gây crash 500 — xem chú
  // thích chi tiết ở memory.ts GET /:fid/memories (cùng lỗi, cùng cách sửa).
  const page   = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  || '1'),  10) || 1))
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20))
  const offset = (page - 1) * limit
  // family_name: nhánh mà lời chúc thuộc về — hữu ích khi người nhận thuộc nhiều nhánh (ADR-0013),
  // hiện tại luôn trùng nhánh đang xem vì gửi vẫn giới hạn cùng nhánh (POST /:fid/greetings), nhưng
  // gắn sẵn để hiển thị nhất quán, không cần đổi gì khi TASK-021 (family switcher) làm sau.
  const [greetings, totalRow] = await Promise.all([
    query(
      `SELECT g.id, g.occasion, g.content, g.photo_url, g.reaction, g.read_at, g.created_at, f.name AS family_name,
              JSON_OBJECT('id', s.id, 'name', s.name, 'avatar_url', s.avatar_url) AS sender
       FROM greetings g INNER JOIN users s ON g.sender_id = s.id LEFT JOIN families f ON g.family_id = f.id
       WHERE g.receiver_id=? ORDER BY g.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      [req.user!.id]
    ),
    queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM greetings WHERE receiver_id=?', [req.user!.id]),
  ])
  // JSON_OBJECT trả về string trong mysql2 — parse ra object
  const parsed = greetings.map((g: Record<string, unknown>) => ({
    ...g,
    sender: typeof g.sender === 'string' ? JSON.parse(g.sender) : g.sender,
  }))
  res.json({ success: true, data: { greetings: parsed, pagination: { page, limit, total: totalRow?.total ?? 0 } } })
})

// GET /v1/greetings/sent — lời chúc do mình gửi, kèm người nhận (có role) + trạng thái phản hồi
greetingRouter.get('/sent', requireAuth, async (req: Request, res: Response): Promise<void> => {
  // Cùng lỗi/cùng cách sửa với GET /v1/greetings/received phía trên.
  const page   = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  || '1'),  10) || 1))
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20))
  const offset = (page - 1) * limit
  const [greetings, totalRow] = await Promise.all([
    query(
      `SELECT g.id, g.occasion, g.content, g.photo_url, g.reaction, g.read_at, g.created_at, f.name AS family_name,
              JSON_OBJECT('id', r.id, 'name', r.name, 'avatar_url', r.avatar_url, 'role', r.role) AS receiver
       FROM greetings g INNER JOIN users r ON g.receiver_id = r.id LEFT JOIN families f ON g.family_id = f.id
       WHERE g.sender_id=? ORDER BY g.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      [req.user!.id]
    ),
    queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM greetings WHERE sender_id=?', [req.user!.id]),
  ])
  const parsed = greetings.map((g: Record<string, unknown>) => ({
    ...g,
    receiver: typeof g.receiver === 'string' ? JSON.parse(g.receiver) : g.receiver,
  }))
  res.json({ success: true, data: { greetings: parsed, pagination: { page, limit, total: totalRow?.total ?? 0 } } })
})

// POST /v1/greetings/mark-all-read — đánh dấu tất cả lời chúc chưa đọc của người dùng là đã đọc.
// Gọi từ GreetingsPage khi mở trang, để badge trên nav biến mất và read_at phản ánh thực tế.
// Dùng POST (hành động thay đổi state) thay vì GET/PATCH đơn lẻ — ít request hơn khi có nhiều
// lời chúc chưa đọc, và không cần trả về danh sách ID vì client không cần xác nhận từng cái.
greetingRouter.post('/mark-all-read', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query(
    'UPDATE greetings SET read_at=NOW() WHERE receiver_id=? AND read_at IS NULL',
    [req.user!.id]
  )
  res.json({ success: true, data: { message: 'Đã đánh dấu tất cả lời chúc là đã đọc' } })
})

const VALID_GREETING_REACTIONS = ['heart', 'smile', 'thanks']

// PUT /v1/greetings/:gid/react
// Trước đây không validate `reaction` — body rỗng/thiếu field làm `reaction`=undefined, mysql2 ném
// lỗi bind param không có `.code` nên rơi thẳng vào nhánh 500 "Lỗi server nội bộ" (cùng root cause
// với PUT category ở eventExtras.ts) thay vì báo rõ thiếu dữ liệu. Phát hiện khi test PUT react với
// body {} qua API thật.
greetingRouter.put('/:gid/react', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { reaction } = req.body as { reaction?: string }
  if (!reaction || !VALID_GREETING_REACTIONS.includes(reaction)) {
    res.status(400).json({ success: false, error: 'Phản hồi không hợp lệ' }); return
  }
  await query(
    'UPDATE greetings SET reaction=?, read_at=COALESCE(read_at,NOW()) WHERE id=? AND receiver_id=?',
    [reaction, req.params.gid, req.user!.id]
  )
  res.json({ success: true, data: { message: 'Đã phản hồi' } })
})

// GET /v1/families/:fid/members/:uid/greetings — lời chúc 2 chiều giữa người gọi và :uid, dùng cho
// trang Hồ sơ thành viên (điểm giao giữa các tính năng — TASK Hồ sơ thành viên). Cùng cách kiểm tra
// quyền với GET /:fid/members/:uid/today (today.ts): người gọi + :uid đều phải là thành viên :fid.
familyGreetingRouter.get('/:fid/members/:uid/greetings', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { fid, uid } = req.params
  const target = await queryOne('SELECT user_id FROM family_members WHERE family_id=? AND user_id=?', [fid, uid])
  if (!target) { res.status(404).json({ success: false, error: 'Không tìm thấy thành viên trong gia đình này' }); return }

  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? '20'), 10) || 20))
  // Phân trang kiểu con trỏ cho màn trò chuyện: `before_id` = lấy tin CŨ hơn tin đó (kéo lên xem thêm),
  // `after_id` = lấy tin MỚI hơn (làm mới định kỳ). Luôn trả mới → cũ như trước; so sánh theo (created_at, id).
  const cursor = cursorClause(req.query as { before_id?: string; after_id?: string })
  if (!cursor) { res.status(400).json({ success: false, error: 'before_id/after_id không hợp lệ' }); return }
  const cursorSql = cursor.sql
  const cursorParams = cursor.params
  const greetings = await query(
    `SELECT g.id, g.occasion, g.content, g.photo_url, g.reaction, g.read_at, g.created_at,
            g.sender_id, g.receiver_id,
            JSON_OBJECT('id', s.id, 'name', s.name, 'avatar_url', s.avatar_url) AS sender,
            JSON_OBJECT('id', r.id, 'name', r.name, 'avatar_url', r.avatar_url) AS receiver
     FROM greetings g
     INNER JOIN users s ON g.sender_id = s.id
     INNER JOIN users r ON g.receiver_id = r.id
     WHERE g.family_id=? AND ((g.sender_id=? AND g.receiver_id=?) OR (g.sender_id=? AND g.receiver_id=?))${cursorSql}
     ORDER BY g.created_at DESC, g.id DESC LIMIT ${limit}`,
    [fid, req.user!.id, uid, uid, req.user!.id, ...cursorParams]
  )
  const parsed = greetings.map((g: Record<string, unknown>) => ({
    ...g,
    sender: typeof g.sender === 'string' ? JSON.parse(g.sender) : g.sender,
    receiver: typeof g.receiver === 'string' ? JSON.parse(g.receiver) : g.receiver,
  }))
  res.json({ success: true, data: { greetings: parsed } })
})

// GET /v1/families/:fid/greetings/by-event/:eid — lời chúc gắn với 1 sự kiện lịch
familyGreetingRouter.get('/:fid/greetings/by-event/:eid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { fid, eid } = req.params
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? '20'), 10) || 20))
  const greetings = await query(
    `SELECT g.id, g.occasion, g.content, g.photo_url, g.reaction, g.read_at, g.created_at, g.event_id,
            JSON_OBJECT('id', s.id, 'name', s.name, 'avatar_url', s.avatar_url) AS sender,
            JSON_OBJECT('id', r.id, 'name', r.name, 'avatar_url', r.avatar_url) AS receiver
     FROM greetings g
     INNER JOIN users s ON g.sender_id = s.id
     INNER JOIN users r ON g.receiver_id = r.id
     WHERE g.family_id=? AND g.event_id=?
     ORDER BY g.created_at DESC LIMIT ${limit}`,
    [fid, eid]
  )
  const parsed = greetings.map((g: Record<string, unknown>) => ({
    ...g,
    sender: typeof g.sender === 'string' ? JSON.parse(g.sender) : g.sender,
    receiver: typeof g.receiver === 'string' ? JSON.parse(g.receiver) : g.receiver,
  }))
  res.json({ success: true, data: { greetings: parsed } })
})

// POST /v1/families/:fid/greetings
familyGreetingRouter.post('/:fid/greetings', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { receiver_id, content, occasion, photo_url, event_id } = req.body as {
    receiver_id?: string; content?: string; occasion?: string; photo_url?: string | null; event_id?: string | null
  }
  if (!receiver_id || !content?.trim()) {
    res.status(400).json({ success: false, error: 'receiver_id và content là bắt buộc' }); return
  }
  if (content.trim().length > MAX_GREETING_CHARS) {
    res.status(400).json({ success: false, error: `Lời nhắn tối đa ${MAX_GREETING_CHARS} ký tự` }); return
  }
  // receiver_id phải là thành viên CÙNG gia đình — chặn gửi "lời chúc" giả danh tới người dùng
  // bất kỳ ngoài gia đình (receiver_id chỉ cần là 1 UUID user hợp lệ bất kỳ trong hệ thống).
  const receiverInFamily = await queryOne('SELECT id FROM family_members WHERE family_id=? AND user_id=?', [req.params.fid, receiver_id])
  if (!receiverInFamily) { res.status(400).json({ success: false, error: 'Người nhận không thuộc gia đình này' }); return }
  if (event_id) {
    const eventInFamily = await queryOne('SELECT id FROM calendar_events WHERE id=? AND family_id=?', [event_id, req.params.fid])
    if (!eventInFamily) { res.status(400).json({ success: false, error: 'Sự kiện không thuộc gia đình này' }); return }
  }
  const gid = uuid()
  await query(
    'INSERT INTO greetings (id, family_id, sender_id, receiver_id, occasion, content, photo_url, event_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [gid, req.params.fid, req.user!.id, receiver_id, occasion ?? null, content.trim(), photo_url ?? null, event_id ?? null]
  )
  const row = await queryOne<Record<string, unknown>>(
    `SELECT g.id, g.occasion, g.content, g.photo_url, g.reaction, g.read_at, g.created_at,
            JSON_OBJECT('id', s.id, 'name', s.name, 'avatar_url', s.avatar_url) AS sender
     FROM greetings g INNER JOIN users s ON g.sender_id=s.id WHERE g.id=?`, [gid]
  )
  if (row) row.sender = typeof row.sender === 'string' ? JSON.parse(row.sender as string) : row.sender
  const senderName = (row?.sender as {name?: string} | undefined)?.name?.trim() || 'Người thân'
  // occasion 'goal_achieved' = "gửi tim" nhanh từ SendHeartScreen (không phải lời chúc soạn tay).
  const isHeart = occasion === 'goal_achieved'
  await createNotification({
    userId: receiver_id,
    familyId: req.params.fid,
    type: isHeart ? 'heart' : 'greeting',
    title: isHeart ? `${senderName} vừa gửi cho bạn một trái tim ❤️` : `${senderName} vừa gửi lời chúc cho bạn 💌`,
    body: content.trim().slice(0, 200),
    // sender_id để màn trò chuyện mở đúng cuộc trò chuyện và để gộp thông báo khi nhắn dồn dập
    data: { greeting_id: gid, sender_id: req.user!.id },
    collapse: { senderId: req.user!.id, windowMinutes: 15 },
  })
  res.status(201).json({ success: true, data: { greeting: row } })
})
