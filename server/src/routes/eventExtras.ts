/**
 * Phân loại sự kiện (#3), Danh sách việc cần làm (#7), Người cần mời (#9).
 * Mount dưới /v1/families.
 */
import { Router, Request, Response, NextFunction } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { getTodoTemplate, DEFAULT_CATEGORIES } from '../utils/todoTemplates'

const router = Router()

// requireFamilyMember chỉ đảm bảo user thuộc :fid — nhưng todos/invitees được tra theo :eid
// (không lọc lại theo family trong query gốc). Nếu không kiểm tra thêm, 1 thành viên hợp lệ của
// gia đình A có thể sửa/xoá todo/invitee của 1 sự kiện thuộc gia đình B chỉ bằng cách tự đặt
// :fid=<gia đình A của mình> và :eid=<id sự kiện gia đình B đoán được>. Middleware này chặn điều đó.
//
// Bug thật (lộ + sửa/xoá được việc-cần-làm/người-mời của sự kiện RIÊNG TƯ của người khác): cùng lỗi
// với GET/PUT/DELETE /:fid/events/:eid ở calendar.ts — trước đây chỉ lọc id+family_id, không áp
// dụng luật riêng tư (is_private=0 OR created_by=?). Middleware này là điểm chặn DUY NHẤT cho cả 8
// route todos/invitees bên dưới nên sửa 1 chỗ là đủ cho tất cả.
async function requireEventInFamily(req: Request, res: Response, next: NextFunction): Promise<void> {
  const ev = await queryOne<{ id: string }>(
    'SELECT id FROM calendar_events WHERE id=? AND family_id=? AND (is_private=0 OR created_by=?)',
    [req.params.eid, req.params.fid, req.user!.id]
  )
  if (!ev) { res.status(404).json({ success: false, error: 'Không tìm thấy sự kiện' }); return }
  next()
}

// ── Phân loại sự kiện (dùng chung cả gia đình) ──────────────────────────────

// GET /v1/families/:fid/categories  (tự tạo danh mục mặc định nếu chưa có)
router.get('/:fid/categories', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const existing = await query('SELECT id FROM event_categories WHERE family_id=? LIMIT 1', [req.params.fid])
  if (existing.length === 0) {
    // INSERT IGNORE + UNIQUE(family_id, name) (xem migration) — 2 request đồng thời (double-tap,
    // 2 tab, retry mạng) cùng thấy existing.length===0 vẫn không tạo trùng danh mục mặc định.
    for (const c of DEFAULT_CATEGORIES) {
      await query(
        'INSERT IGNORE INTO event_categories (id, family_id, name, color, icon, created_by) VALUES (?,?,?,?,?,?)',
        [uuid(), req.params.fid, c.name, c.color, c.icon, req.user!.id],
      )
    }
  }
  const categories = await query(
    'SELECT id, family_id, name, color, icon FROM event_categories WHERE family_id=? ORDER BY created_at ASC',
    [req.params.fid],
  )
  res.json({ success: true, data: { categories } })
})

// POST /v1/families/:fid/categories
router.post('/:fid/categories', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { name, color, icon } = req.body as { name?: string; color?: string; icon?: string }
  if (!name?.trim()) { res.status(400).json({ success: false, error: 'Tên phân loại là bắt buộc' }); return }
  const id = uuid()
  await query(
    'INSERT INTO event_categories (id, family_id, name, color, icon, created_by) VALUES (?,?,?,?,?,?)',
    [id, req.params.fid, name.trim(), color || '#2563EB', icon || '📅', req.user!.id],
  )
  const category = await queryOne('SELECT id, family_id, name, color, icon FROM event_categories WHERE id=?', [id])
  res.status(201).json({ success: true, data: { category } })
})

// PUT /v1/families/:fid/categories/:cid
// Trước đây bind thẳng name/color/icon từ body (không fallback về giá trị hiện tại) — cả 3 cột đều
// NOT NULL nên PUT chỉ gửi {name} (thao tác đổi tên rất phổ biến, không đụng đến color/icon) làm
// color/icon thành `undefined`, mysql2 ném lỗi không có `.code` nên rơi thẳng vào nhánh 500 "Lỗi
// server nội bộ" thay vì cập nhật đúng. Phát hiện khi test PUT category chỉ với {name} qua API thật.
router.put('/:fid/categories/:cid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { name, color, icon } = req.body as { name?: string; color?: string; icon?: string }
  const cur = await queryOne<{ name: string; color: string; icon: string }>(
    'SELECT name, color, icon FROM event_categories WHERE id=? AND family_id=?', [req.params.cid, req.params.fid])
  if (!cur) { res.status(404).json({ success: false, error: 'Không tìm thấy phân loại' }); return }
  const newName = name?.trim() || cur.name
  await query(
    'UPDATE event_categories SET name=?, color=?, icon=? WHERE id=? AND family_id=?',
    [newName, color ?? cur.color, icon ?? cur.icon, req.params.cid, req.params.fid],
  )
  res.json({ success: true, data: { message: 'Đã cập nhật phân loại' } })
})

// DELETE /v1/families/:fid/categories/:cid
router.delete('/:fid/categories/:cid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  await query('UPDATE calendar_events SET category_id=NULL WHERE category_id=? AND family_id=?', [req.params.cid, req.params.fid])
  await query('DELETE FROM event_categories WHERE id=? AND family_id=?', [req.params.cid, req.params.fid])
  res.json({ success: true, data: { message: 'Đã xoá phân loại' } })
})

// ── Việc cần làm của sự kiện ────────────────────────────────────────────────

// GET /v1/families/:fid/events/:eid/todos
router.get('/:fid/events/:eid/todos', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const todos = await query(
    'SELECT id, event_id, title, is_done, sort_order FROM event_todos WHERE event_id=? ORDER BY sort_order ASC, created_at ASC',
    [req.params.eid],
  )
  res.json({ success: true, data: { todos } })
})

// POST /v1/families/:fid/events/:eid/todos   ({title})
router.post('/:fid/events/:eid/todos', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const { title } = req.body as { title?: string }
  if (!title?.trim()) { res.status(400).json({ success: false, error: 'Nội dung việc là bắt buộc' }); return }
  const id = uuid()
  const order = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM event_todos WHERE event_id=?', [req.params.eid])
  await query(
    'INSERT INTO event_todos (id, event_id, title, sort_order, created_by) VALUES (?,?,?,?,?)',
    [id, req.params.eid, title.trim(), order?.n ?? 0, req.user!.id],
  )
  const todo = await queryOne('SELECT id, event_id, title, is_done, sort_order FROM event_todos WHERE id=?', [id])
  res.status(201).json({ success: true, data: { todo } })
})

// POST /v1/families/:fid/events/:eid/todos/apply-template  (tạo sẵn danh sách mẫu)
router.post('/:fid/events/:eid/todos/apply-template', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const { event_type } = req.body as { event_type?: string }
  let type = event_type
  if (!type) {
    const ev = await queryOne<{ event_type: string }>('SELECT event_type FROM calendar_events WHERE id=?', [req.params.eid])
    type = ev?.event_type ?? 'other'
  }
  const items = getTodoTemplate(type)
  let base = (await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM event_todos WHERE event_id=?', [req.params.eid]))?.n ?? 0
  for (const title of items) {
    await query(
      'INSERT INTO event_todos (id, event_id, title, sort_order, created_by) VALUES (?,?,?,?,?)',
      [uuid(), req.params.eid, title, base++, req.user!.id],
    )
  }
  const todos = await query(
    'SELECT id, event_id, title, is_done, sort_order FROM event_todos WHERE event_id=? ORDER BY sort_order ASC',
    [req.params.eid],
  )
  res.status(201).json({ success: true, data: { todos } })
})

// PUT /v1/families/:fid/events/:eid/todos/:tid   ({title?, is_done?})
router.put('/:fid/events/:eid/todos/:tid', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const { title, is_done } = req.body as { title?: string; is_done?: boolean }
  const cur = await queryOne<{ title: string; is_done: number }>('SELECT title, is_done FROM event_todos WHERE id=? AND event_id=?', [req.params.tid, req.params.eid])
  if (!cur) { res.status(404).json({ success: false, error: 'Không tìm thấy việc' }); return }
  await query(
    'UPDATE event_todos SET title=?, is_done=? WHERE id=? AND event_id=?',
    [title ?? cur.title, is_done == null ? cur.is_done : is_done ? 1 : 0, req.params.tid, req.params.eid],
  )
  res.json({ success: true, data: { message: 'Đã cập nhật việc' } })
})

// DELETE /v1/families/:fid/events/:eid/todos/:tid
router.delete('/:fid/events/:eid/todos/:tid', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM event_todos WHERE id=? AND event_id=?', [req.params.tid, req.params.eid])
  res.json({ success: true, data: { message: 'Đã xoá việc' } })
})

// ── Người cần mời ───────────────────────────────────────────────────────────

const VALID_INVITEE_STATUS = ['pending', 'invited', 'confirmed', 'declined']

// GET /v1/families/:fid/events/:eid/invitees
router.get('/:fid/events/:eid/invitees', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const invitees = await query(
    'SELECT id, event_id, name, phone, status, note FROM event_invitees WHERE event_id=? ORDER BY created_at ASC',
    [req.params.eid],
  )
  res.json({ success: true, data: { invitees } })
})

// POST /v1/families/:fid/events/:eid/invitees   ({name, phone?, status?, note?})
router.post('/:fid/events/:eid/invitees', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const { name, phone, status, note } = req.body as { name?: string; phone?: string; status?: string; note?: string }
  if (!name?.trim()) { res.status(400).json({ success: false, error: 'Tên người mời là bắt buộc' }); return }
  if (status != null && !VALID_INVITEE_STATUS.includes(status)) {
    res.status(400).json({ success: false, error: 'Trạng thái không hợp lệ' }); return
  }
  const id = uuid()
  await query(
    'INSERT INTO event_invitees (id, event_id, name, phone, status, note, created_by) VALUES (?,?,?,?,?,?,?)',
    [id, req.params.eid, name.trim(), phone ?? null, status ?? 'pending', note ?? null, req.user!.id],
  )
  const invitee = await queryOne('SELECT id, event_id, name, phone, status, note FROM event_invitees WHERE id=?', [id])
  res.status(201).json({ success: true, data: { invitee } })
})

// PUT /v1/families/:fid/events/:eid/invitees/:iid
router.put('/:fid/events/:eid/invitees/:iid', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  const { name, phone, status, note } = req.body as { name?: string; phone?: string; status?: string; note?: string }
  if (status != null && !VALID_INVITEE_STATUS.includes(status)) {
    res.status(400).json({ success: false, error: 'Trạng thái không hợp lệ' }); return
  }
  const cur = await queryOne<{ name: string; phone: string | null; status: string; note: string | null }>(
    'SELECT name, phone, status, note FROM event_invitees WHERE id=? AND event_id=?', [req.params.iid, req.params.eid])
  if (!cur) { res.status(404).json({ success: false, error: 'Không tìm thấy người mời' }); return }
  await query(
    'UPDATE event_invitees SET name=?, phone=?, status=?, note=? WHERE id=? AND event_id=?',
    [name ?? cur.name, phone === undefined ? cur.phone : phone, status ?? cur.status, note === undefined ? cur.note : note, req.params.iid, req.params.eid],
  )
  res.json({ success: true, data: { message: 'Đã cập nhật người mời' } })
})

// DELETE /v1/families/:fid/events/:eid/invitees/:iid
router.delete('/:fid/events/:eid/invitees/:iid', requireAuth, requireFamilyMember, requireEventInFamily, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM event_invitees WHERE id=? AND event_id=?', [req.params.iid, req.params.eid])
  res.json({ success: true, data: { message: 'Đã xoá người mời' } })
})

export default router
