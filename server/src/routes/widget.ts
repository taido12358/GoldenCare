import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'

const router = Router()

// GET /v1/families/:fid/widget
router.get('/:fid/widget', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  let state = await queryOne<Record<string, unknown>>('SELECT * FROM widget_state WHERE family_id=?', [req.params.fid])
  if (!state) {
    // INSERT IGNORE + UNIQUE(family_id) — 2 request đồng thời (widget mở 2 tab, retry mạng) cùng
    // thấy state===null trước đây gây ER_DUP_ENTRY cho request thứ 2 (500 trước fix errorHandler,
    // 400 sai lệch sau đó) thay vì trả về đúng state đã có. Cùng pattern đã dùng ở
    // eventExtras.ts GET /:fid/categories.
    await query('INSERT IGNORE INTO widget_state (id, family_id, data) VALUES (?, ?, ?)', [uuid(), req.params.fid, '{}'])
    state = await queryOne('SELECT * FROM widget_state WHERE family_id=?', [req.params.fid]) as Record<string, unknown>
  }
  if (state && typeof state.data === 'string') state.data = JSON.parse(state.data)
  res.json({ success: true, data: { widget_state: state } })
})

export default router
