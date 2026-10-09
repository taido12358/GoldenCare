import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { notifyOtherFamilyMembers } from '../utils/notify'

/**
 * Trò chuyện (Lời chúc kiểu chat) — router gắn vào /v1/families, bổ sung cho routes/greeting.ts.
 * Không thêm bảng: mỗi tin vẫn là một dòng `greetings` (1 người gửi → 1 người nhận).
 * "Cả nhà" = nhiều dòng chung `batch_id` (migration 050); tin 1-1 có batch_id NULL.
 */
export const greetingChatRouter = Router()

export const MAX_GREETING_CHARS = 2000
// id do server sinh ra (uuid) — kiểm tra hình dạng trước khi đưa vào truy vấn con trỏ.
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-fA-F-]{8,40}$/.test(v)

/** Mệnh đề con trỏ phân trang theo (created_at, id): before_id = cũ hơn tin đó, after_id = mới hơn. */
export function cursorClause(q: { before_id?: string; after_id?: string }): { sql: string; params: unknown[] } | null {
  if ((q.before_id && !isId(q.before_id)) || (q.after_id && !isId(q.after_id))) return null
  if (q.before_id) return { sql: ' AND (g.created_at, g.id) < (SELECT c.created_at, c.id FROM greetings c WHERE c.id=?)', params: [q.before_id] }
  if (q.after_id) return { sql: ' AND (g.created_at, g.id) > (SELECT c.created_at, c.id FROM greetings c WHERE c.id=?)', params: [q.after_id] }
  return { sql: '', params: [] }
}

interface ConversationRow {
  id: string; name: string | null; avatar_url: string | null; role: string | null; family_role: string
  last_content: string | null; last_at: string | null; last_sender_id: string | null; last_photo: string | null
  unread: number
}

// GET /v1/families/:fid/conversations — mỗi thành viên khác + tin cuối + số tin chưa đọc, kèm mục "Cả nhà".
// Người có tin gần nhất lên đầu; chưa nhắn bao giờ xếp sau theo tên.
greetingChatRouter.get('/:fid/conversations', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { fid } = req.params
  const me = req.user!.id
  const pair = `g.family_id=? AND g.batch_id IS NULL AND ((g.sender_id=? AND g.receiver_id=u.id) OR (g.sender_id=u.id AND g.receiver_id=?))`
  const rows = await query<ConversationRow>(
    `SELECT u.id, u.name, u.avatar_url, u.role, fm.role AS family_role,
            (SELECT g.content FROM greetings g WHERE ${pair} ORDER BY g.created_at DESC, g.id DESC LIMIT 1) AS last_content,
            (SELECT g.photo_url FROM greetings g WHERE ${pair} ORDER BY g.created_at DESC, g.id DESC LIMIT 1) AS last_photo,
            (SELECT g.created_at FROM greetings g WHERE ${pair} ORDER BY g.created_at DESC, g.id DESC LIMIT 1) AS last_at,
            (SELECT g.sender_id FROM greetings g WHERE ${pair} ORDER BY g.created_at DESC, g.id DESC LIMIT 1) AS last_sender_id,
            (SELECT COUNT(*) FROM greetings g WHERE g.family_id=? AND g.batch_id IS NULL AND g.sender_id=u.id AND g.receiver_id=? AND g.read_at IS NULL) AS unread
     FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
     WHERE fm.family_id=? AND fm.user_id<>?
     ORDER BY (last_at IS NULL), last_at DESC, u.name ASC`,
    [fid, me, me, fid, me, me, fid, me, me, fid, me, me, fid, me, fid, me]
  )
  const family = await queryOne<{ last_content: string | null; last_at: string | null; last_sender_id: string | null; unread: number }>(
    `SELECT t.content AS last_content, t.created_at AS last_at, t.sender_id AS last_sender_id,
            (SELECT COUNT(*) FROM greetings g WHERE g.family_id=? AND g.batch_id IS NOT NULL AND g.receiver_id=? AND g.read_at IS NULL) AS unread
     FROM greetings t
     WHERE t.id = (SELECT g.id FROM greetings g WHERE g.family_id=? AND g.batch_id IS NOT NULL AND (g.sender_id=? OR g.receiver_id=?)
                   ORDER BY g.created_at DESC, g.id DESC LIMIT 1)`,
    [fid, me, fid, me, me]
  )
  res.json({
    success: true,
    data: {
      conversations: rows.map(r => ({ ...r, unread: Number(r.unread) })),
      family_thread: {
        last_content: family?.last_content ?? null, last_at: family?.last_at ?? null,
        last_sender_id: family?.last_sender_id ?? null, unread: Number(family?.unread ?? 0),
      },
    },
  })
})

// POST /v1/families/:fid/members/:uid/greetings/read — đã mở trò chuyện với :uid → tin :uid gửi riêng cho mình thành "đã đọc".
// Chỉ đụng tin 1-1 (batch_id NULL) của đúng cặp trong gia đình này.
greetingChatRouter.post('/:fid/members/:uid/greetings/read', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { fid, uid } = req.params
  const r = await query(
    'UPDATE greetings SET read_at=NOW() WHERE family_id=? AND sender_id=? AND receiver_id=? AND batch_id IS NULL AND read_at IS NULL',
    [fid, uid, req.user!.id]
  ) as unknown as { affectedRows?: number }
  res.json({ success: true, data: { marked: Number(r?.affectedRows ?? 0) } })
})

// POST /v1/families/:fid/greetings/broadcast — gửi MỘT lời cho cả nhà (mọi thành viên khác): mỗi người nhận một dòng, chung batch_id.
greetingChatRouter.post('/:fid/greetings/broadcast', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { content, occasion, photo_url } = req.body as { content?: string; occasion?: string | null; photo_url?: string | null }
  if (!content?.trim()) { res.status(400).json({ success: false, error: 'content là bắt buộc' }); return }
  if (content.trim().length > MAX_GREETING_CHARS) {
    res.status(400).json({ success: false, error: `Lời nhắn tối đa ${MAX_GREETING_CHARS} ký tự` }); return
  }
  const { fid } = req.params
  const me = req.user!.id
  const others = await query<{ user_id: string }>('SELECT user_id FROM family_members WHERE family_id=? AND user_id<>?', [fid, me])
  if (others.length === 0) { res.status(400).json({ success: false, error: 'Gia đình chưa có ai khác để gửi' }); return }

  const batchId = uuid()
  const text = content.trim()
  const ids = others.map(() => uuid())
  await query(
    `INSERT INTO greetings (id, family_id, sender_id, receiver_id, occasion, content, photo_url, batch_id) VALUES ${others.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
    others.flatMap((o, i) => [ids[i], fid, me, o.user_id, occasion ?? null, text, photo_url ?? null, batchId])
  )
  const sender = await queryOne<{ name: string | null }>('SELECT name FROM users WHERE id=?', [me])
  const senderName = sender?.name?.trim() || 'Người thân'
  await notifyOtherFamilyMembers({
    familyId: fid, excludeUserId: me, type: 'greeting',
    title: `${senderName} gửi lời đến cả nhà 💌`, body: text.slice(0, 200),
    data: { sender_id: me, batch_id: batchId, family_thread: true },
  })
  res.status(201).json({ success: true, data: { batch_id: batchId, sent: others.length, id: ids[0] } })
})

// GET /v1/families/:fid/greetings/family-thread?before_id=&after_id=&limit= — tin gửi chung cho cả nhà (mỗi lần gửi = MỘT tin),
// góc nhìn của người gọi: tin mình gửi hoặc tin gửi tới mình. Mới → cũ, phân trang con trỏ như trò chuyện 1-1.
greetingChatRouter.get('/:fid/greetings/family-thread', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { fid } = req.params
  const me = req.user!.id
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? '30'), 10) || 30))
  const cursor = cursorClause(req.query as { before_id?: string; after_id?: string })
  if (!cursor) { res.status(400).json({ success: false, error: 'before_id/after_id không hợp lệ' }); return }
  // Mỗi batch chỉ chọn MỘT dòng: dòng của mình nếu mình là người nhận, hoặc dòng đầu tiên nếu mình là người gửi.
  const rows = await query<Record<string, unknown>>(
    `SELECT g.id, g.batch_id, g.occasion, g.content, g.photo_url, g.reaction, g.read_at, g.created_at, g.sender_id,
            JSON_OBJECT('id', s.id, 'name', s.name, 'avatar_url', s.avatar_url) AS sender
     FROM greetings g INNER JOIN users s ON g.sender_id = s.id
     WHERE g.family_id=? AND g.batch_id IS NOT NULL
       AND g.id IN (SELECT MIN(x.id) FROM greetings x WHERE x.family_id=? AND x.batch_id IS NOT NULL AND (x.sender_id=? OR x.receiver_id=?) GROUP BY x.batch_id)${cursor.sql}
     ORDER BY g.created_at DESC, g.id DESC LIMIT ${limit}`,
    [fid, fid, me, me, ...cursor.params]
  )
  res.json({
    success: true,
    data: {
      greetings: rows.map(g => ({
        ...g,
        sender: typeof g.sender === 'string' ? JSON.parse(g.sender) : g.sender,
        is_mine: g.sender_id === me,
      })),
    },
  })
})

// POST /v1/families/:fid/greetings/family-thread/read — đã mở mục "Cả nhà": mọi tin chung gửi tới mình thành "đã đọc".
greetingChatRouter.post('/:fid/greetings/family-thread/read', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const r = await query(
    'UPDATE greetings SET read_at=NOW() WHERE family_id=? AND receiver_id=? AND batch_id IS NOT NULL AND read_at IS NULL',
    [req.params.fid, req.user!.id]
  ) as unknown as { affectedRows?: number }
  res.json({ success: true, data: { marked: Number(r?.affectedRows ?? 0) } })
})
