import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'

export const greetingCardRouter = Router()

const VALID_TEMPLATES = ['lotus', 'rose', 'butterfly', 'star']
const VALID_OCCASIONS = ['20-10', 'birthday', 'new-year', 'mothers-day', 'other']
const MAX_MESSAGE_LEN = 500
const MAX_NAME_LEN     = 200

// Rate-limit riêng cho endpoint tạo thiệp (có thể gọi không cần auth trong tương lai).
const createLimiter = rateLimit({ windowMs: 60_000, max: 10, message: 'Tạo thiệp quá nhanh, vui lòng chờ.' })
const viewLimiter   = rateLimit({ windowMs: 60_000, max: 120, message: 'Quá nhiều yêu cầu.' })

// POST /v1/greeting-cards — tạo thiệp (bắt buộc đăng nhập)
greetingCardRouter.post('/', requireAuth, createLimiter, async (req: Request, res: Response): Promise<void> => {
  const { recipient_name, message, template, occasion, sender_name } = req.body as {
    recipient_name?: string; message?: string; template?: string
    occasion?: string; sender_name?: string
  }
  if (!recipient_name?.trim() || !message?.trim()) {
    res.status(400).json({ success: false, error: 'recipient_name và message là bắt buộc' }); return
  }
  if (message.trim().length > MAX_MESSAGE_LEN) {
    res.status(400).json({ success: false, error: `Lời chúc tối đa ${MAX_MESSAGE_LEN} ký tự` }); return
  }
  if (recipient_name.trim().length > MAX_NAME_LEN) {
    res.status(400).json({ success: false, error: 'Tên người nhận quá dài' }); return
  }
  const tpl = VALID_TEMPLATES.includes(template ?? '') ? (template as string) : 'lotus'
  const occ = VALID_OCCASIONS.includes(occasion ?? '') ? (occasion as string) : '20-10'

  const user = await queryOne<{ name: string }>('SELECT name FROM users WHERE id=?', [req.user!.id])
  const resolvedSenderName = (sender_name?.trim() || user?.name || 'Ẩn danh').slice(0, MAX_NAME_LEN)

  const id = uuid()
  await query(
    'INSERT INTO greeting_cards (id, sender_id, sender_name, recipient_name, message, template, occasion) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, req.user!.id, resolvedSenderName, recipient_name.trim(), message.trim(), tpl, occ]
  )
  res.status(201).json({ success: true, data: { id, template: tpl, occasion: occ } })
})

// GET /v1/greeting-cards/mine — danh sách thiệp đã tạo (yêu cầu đăng nhập)
greetingCardRouter.get('/mine', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const cards = await query(
    'SELECT id, recipient_name, template, occasion, view_count, created_at FROM greeting_cards WHERE sender_id=? ORDER BY created_at DESC LIMIT 50',
    [req.user!.id]
  )
  res.json({ success: true, data: { cards } })
})

// GET /v1/greeting-cards/:id — xem thiệp (công khai)
greetingCardRouter.get('/:id', viewLimiter, async (req: Request, res: Response): Promise<void> => {
  const card = await queryOne<{
    id: string; sender_id: string | null; sender_name: string
    recipient_name: string; message: string; template: string; occasion: string
    view_count: number; created_at: string
  }>(
    'SELECT id, sender_id, sender_name, recipient_name, message, template, occasion, view_count, created_at FROM greeting_cards WHERE id=?',
    [req.params.id]
  )
  if (!card) { res.status(404).json({ success: false, error: 'Thiệp không tồn tại' }); return }

  // Tăng view_count bất đồng bộ (không block response)
  query('UPDATE greeting_cards SET view_count = view_count + 1 WHERE id=?', [req.params.id]).catch(() => {})

  res.json({ success: true, data: { card } })
})
