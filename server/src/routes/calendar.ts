import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'

const router = Router()

// GET /v1/families/:fid/events/upcoming
router.get('/:fid/events/upcoming', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const days = parseInt(String(req.query.days || 30))
  const events = await query(
    `SELECT *, DATEDIFF(solar_date, CURDATE()) AS days_until
     FROM calendar_events
     WHERE family_id=? AND solar_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
     ORDER BY solar_date ASC`,
    [req.params.fid, days]
  )
  res.json({ success: true, data: { events } })
})

// GET /v1/families/:fid/events  (lọc theo ?month=YYYY-MM)
router.get('/:fid/events', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { month } = req.query as { month?: string }
  const params: unknown[] = [req.params.fid]
  let where = 'WHERE family_id=?'

  if (month) {
    where += ' AND DATE_FORMAT(solar_date,"%Y-%m")=?'
    params.push(month)
  }
  const events = await query(
    `SELECT *, DATEDIFF(solar_date, CURDATE()) AS days_until FROM calendar_events ${where} ORDER BY solar_date ASC`,
    params
  )
  res.json({ success: true, data: { events } })
})

// POST /v1/families/:fid/events
router.post('/:fid/events', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { title, event_type, solar_date, lunar_month, lunar_day, is_leap_month, recurrence, remind_days_before, remind_morning, notes } = req.body as Record<string, unknown>
  if (!title) { res.status(400).json({ success: false, error: 'title là bắt buộc' }); return }
  const eid = uuid()
  await query(
    `INSERT INTO calendar_events (id, family_id, title, event_type, solar_date, lunar_month, lunar_day, is_leap_month, recurrence, remind_days_before, remind_morning, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [eid, req.params.fid, title, event_type ?? 'other', solar_date ?? null, lunar_month ?? null, lunar_day ?? null,
     is_leap_month ? 1 : 0, recurrence ?? 'none', remind_days_before ?? 3, remind_morning !== false ? 1 : 0, notes ?? null, req.user!.id]
  )
  const event = await queryOne('SELECT *, DATEDIFF(solar_date, CURDATE()) AS days_until FROM calendar_events WHERE id=?', [eid])
  res.status(201).json({ success: true, data: { event } })
})

// PUT /v1/families/:fid/events/:eid
router.put('/:fid/events/:eid', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { title, event_type, solar_date, lunar_month, lunar_day, is_leap_month, recurrence, remind_days_before, remind_morning, notes } = req.body as Record<string, unknown>
  await query(
    `UPDATE calendar_events SET title=?, event_type=?, solar_date=?, lunar_month=?, lunar_day=?, is_leap_month=?,
     recurrence=?, remind_days_before=?, remind_morning=?, notes=?
     WHERE id=? AND family_id=?`,
    [title, event_type, solar_date, lunar_month, lunar_day, is_leap_month ? 1 : 0,
     recurrence, remind_days_before, remind_morning ? 1 : 0, notes, req.params.eid, req.params.fid]
  )
  res.json({ success: true, data: { message: 'Đã cập nhật sự kiện' } })
})

// DELETE /v1/families/:fid/events/:eid
router.delete('/:fid/events/:eid', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM calendar_events WHERE id=? AND family_id=?', [req.params.eid, req.params.fid])
  res.json({ success: true, data: { message: 'Đã xoá sự kiện' } })
})

export default router
