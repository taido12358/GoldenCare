import { Router, Request, Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { query } from '../config/db'
import { rateLimit } from '../middleware/rateLimit'

// POST /v1/partner-requests — form hợp tác công khai (không yêu cầu đăng nhập)
const router = Router()

const submitLimiter = rateLimit({ windowMs: 60_000, max: 5, message: 'Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.' })

router.post('/', submitLimiter, async (req: Request, res: Response): Promise<void> => {
  const { full_name, email, phone, org_name, message } = (req.body ?? {}) as Record<string, unknown>

  if (
    typeof full_name !== 'string' || full_name.trim().length < 2 ||
    typeof email     !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof phone     !== 'string' || phone.trim().length < 9 ||
    typeof org_name  !== 'string' || org_name.trim().length < 2 ||
    typeof message   !== 'string' || message.trim().length < 10
  ) {
    res.status(400).json({ success: false, error: 'Vui lòng điền đầy đủ và đúng định dạng các trường bắt buộc' })
    return
  }

  const id = uuidv4()
  await query(
    'INSERT INTO partner_requests (id, full_name, email, phone, org_name, message) VALUES (?,?,?,?,?,?)',
    [id, full_name.trim(), email.trim(), phone.trim(), org_name.trim(), message.trim()]
  )

  res.status(201).json({ success: true, data: { id } })
})

export default router
