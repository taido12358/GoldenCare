import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'

// Router gắn vào /v1/notifications — thông báo thuộc về 1 NGƯỜI DÙNG (không theo gia đình cụ thể,
// vì 1 người có thể thuộc nhiều gia đình), giống cách /v1/greetings/received đã làm.
export const notificationRouter = Router()

// GET /v1/notifications — danh sách + số chưa đọc.
notificationRouter.get('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  // page cực lớn nội suy vào SQL LIMIT/OFFSET dạng số khoa học gây crash 500 — xem chú thích chi
  // tiết ở memory.ts GET /:fid/memories (cùng lỗi, cùng cách sửa).
  const page   = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  || '1'),  10) || 1))
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20))
  const offset = (page - 1) * limit

  const [notifications, totalRow] = await Promise.all([
    query<Record<string, unknown>>(
      `SELECT id, family_id, type, title, body, data, is_read, created_at
       FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      [req.user!.id],
    ),
    queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM notifications WHERE user_id=?', [req.user!.id]),
  ])
  const parsed = notifications.map(n => ({
    ...n,
    data: typeof n.data === 'string' ? JSON.parse(n.data) : n.data,
    is_read: !!n.is_read,
  }))
  const unreadRow = await queryOne<{ unread: number }>(
    'SELECT COUNT(*) AS unread FROM notifications WHERE user_id=? AND is_read=0',
    [req.user!.id],
  )
  res.json({
    success: true,
    data: { notifications: parsed, unread_count: unreadRow?.unread ?? 0, pagination: { page, limit, total: totalRow?.total ?? 0 } },
  })
})

// GET /v1/notifications/unread-count — riêng cho badge chuông, không cần tải cả danh sách.
notificationRouter.get('/unread-count', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const row = await queryOne<{ unread: number }>(
    'SELECT COUNT(*) AS unread FROM notifications WHERE user_id=? AND is_read=0',
    [req.user!.id],
  )
  res.json({ success: true, data: { unread_count: row?.unread ?? 0 } })
})

// POST /v1/notifications/:id/read
notificationRouter.post('/:id/read', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [req.params.id, req.user!.id])
  res.json({ success: true, data: { message: 'Đã đánh dấu đã đọc' } })
})

// POST /v1/notifications/read-all
notificationRouter.post('/read-all', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0', [req.user!.id])
  res.json({ success: true, data: { message: 'Đã đánh dấu tất cả đã đọc' } })
})

// DELETE /v1/notifications/:id
notificationRouter.delete('/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM notifications WHERE id=? AND user_id=?', [req.params.id, req.user!.id])
  res.json({ success: true, data: { message: 'Đã xoá thông báo' } })
})
