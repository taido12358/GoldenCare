import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireGroupAccess } from '../middleware/auth'
import { findOwnUpload } from '../utils/uploadedFile'
import { treeGate, loadTreeViewer, treeWriteLimit, withinLimit, canEditBranch, TreeViewer } from '../services/familyTree/access'
import { validatePersonInput, foldVietnameseD, PersonColumns } from '../services/familyTree/persons'
import { audit, getPerson, branchInGroup, buildInsertPerson, PERSON_WRITABLE } from '../services/familyTree/store'
import { syncPersonEvents, syncPersonEventsSafe } from '../services/familyTree/calendarSync'
import { redactPerson, PERSON_COLUMNS, PersonRowDb } from '../services/familyTree/redact'

/**
 * Cây dòng họ (ADR-0016) — mount ở /v1/family-groups. Mọi route: cờ FAMILY_TREE_ENABLED → đăng nhập →
 * thuộc dòng họ :gid → nạp quyền nhánh. Mọi truy vấn người LUÔN kèm family_group_id = :gid (chống IDOR giữa dòng họ).
 */
const router = Router()
const guard = [treeGate, requireAuth, requireGroupAccess, loadTreeViewer, treeWriteLimit]

const PAGE_MAX = 100
// Cột client được sửa khi là CHÍNH CHỦ (không phải quản trị): chỉ tiểu sử + ảnh.
const SELF_EDITABLE = new Set(['bio', 'avatar_url'])

const like = (s: string): string => `%${s.replace(/[\\%_]/g, c => `\\${c}`)}%`

function badRequest(res: Response, errors: string[]): void {
  res.status(400).json({ success: false, error: errors[0], errors })
}

// GET /v1/family-groups/:gid/persons?search=&family_id=&page=&limit=
router.get('/:gid/persons', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(PAGE_MAX, Math.max(1, parseInt(String(req.query.limit ?? '50'), 10) || 50))
  const where = ['p.family_group_id = ?', 'p.deleted_at IS NULL']; const params: unknown[] = [gid]
  if (typeof req.query.family_id === 'string' && req.query.family_id) { where.push('p.family_id = ?'); params.push(req.query.family_id) }
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : ''
  if (search) {
    // utf8mb4_unicode_ci bỏ qua dấu/hoa thường → "nguyen" ra "Nguyễn"; riêng đ ≠ d nên gấp đ→d cả hai phía ("dao" ra "Đào").
    const fold = (c: string): string => `REPLACE(REPLACE(${c},'đ','d'),'Đ','D') COLLATE utf8mb4_unicode_ci`
    where.push(`(${fold('p.display_name')} LIKE ? OR ${fold('CAST(p.alias_names AS CHAR)')} LIKE ?)`)
    const term = like(foldVietnameseD(search)); params.push(term, term)
  }
  const cond = where.join(' AND ')
  const total = (await queryOne<{ n: number }>(`SELECT COUNT(*) AS n FROM persons p WHERE ${cond}`, params))?.n ?? 0
  const rows = await query<PersonRowDb>(
    `SELECT ${PERSON_COLUMNS} FROM persons p WHERE ${cond} ORDER BY p.display_name, p.id LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
    params,
  )
  res.json({ success: true, data: { persons: rows.map(r => redactPerson(r, v)), page, limit, total: Number(total) } })
})

// POST /v1/family-groups/:gid/persons/sync-calendar — (group_admin) đồng bộ lại giỗ/sinh nhật của mọi người sang Lịch (dùng sau khi bật tính năng hoặc nhập hàng loạt)
router.post('/:gid/persons/sync-calendar', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin) { res.status(403).json({ success: false, error: 'Chỉ quản trị dòng họ mới đồng bộ lịch' }); return }
  if (!withinLimit(`sync:${v.userId}:${gid}`, 60 * 60_000, 5)) { res.status(429).json({ success: false, error: 'Bạn đã đồng bộ nhiều lần. Vui lòng thử lại sau.' }); return }
  const rows = await query<{ id: string }>('SELECT id FROM persons WHERE family_group_id=? AND deleted_at IS NULL AND family_id IS NOT NULL ORDER BY id LIMIT 3000', [gid])
  const total = { created: 0, updated: 0, removed: 0, skipped: 0 }
  for (const r of rows) {
    const s = await syncPersonEvents(gid, r.id, v.userId)
    total.created += s.created; total.updated += s.updated; total.removed += s.removed; total.skipped += s.skipped
  }
  res.json({ success: true, data: { persons: rows.length, ...total } })
})

// GET /v1/family-groups/:gid/persons/:pid
// Trả về cả người đã xoá mềm (kèm deleted:true) để frontend có thể hiển thị nút "Khôi phục"
// thay vì hiện lỗi 404 sau khi người dùng điều hướng khỏi trang.
router.get('/:gid/persons/:pid', ...guard, async (req: Request, res: Response): Promise<void> => {
  const row = await getPerson(req.params.gid, req.params.pid, true)
  if (!row) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const v = req.treeViewer as TreeViewer
  res.json({ success: true, data: { ...redactPerson(row, v), can_edit: canEditBranch(v, row.family_id), deleted: row.deleted_at != null } })
})

// POST /v1/family-groups/:gid/persons
router.post('/:gid/persons', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const { errors, columns } = validatePersonInput(req.body, 'create')
  if (errors.length) { badRequest(res, errors); return }
  const familyId = (columns.family_id as string | null | undefined) ?? null
  if (!canEditBranch(v, familyId)) {
    res.status(403).json({ success: false, error: 'Chỉ quản trị dòng họ hoặc quản trị nhánh mới thêm được người vào cây' }); return
  }
  if (familyId && !(await branchInGroup(gid, familyId))) { res.status(400).json({ success: false, error: 'Nhánh không thuộc dòng họ này' }); return }
  if (columns.avatar_url && !(await findOwnUpload(columns.avatar_url, v.userId, 'image'))) {
    res.status(400).json({ success: false, error: 'Ảnh đại diện phải là ảnh bạn vừa tải lên' }); return
  }
  const id = uuid()
  const ins = buildInsertPerson(id, gid, v.userId, columns)
  await query(ins.sql, ins.params)
  await audit(gid, id, v.userId, 'person.create', { display_name: columns.display_name, family_id: familyId })
  await syncPersonEventsSafe(gid, id, v.userId)
  const row = await getPerson(gid, id) as PersonRowDb
  res.status(201).json({ success: true, data: { ...redactPerson(row, v), can_edit: true } })
})

// PATCH /v1/family-groups/:gid/persons/:pid
router.patch('/:gid/persons/:pid', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const existing = await getPerson(gid, req.params.pid)
  if (!existing) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const { errors, columns } = validatePersonInput(req.body, 'update')
  if (errors.length) { badRequest(res, errors); return }

  const fullEdit = canEditBranch(v, existing.family_id)
  const isSelf = existing.user_id !== null && existing.user_id === v.userId
  if (!fullEdit) {
    // Chính chủ chỉ được sửa tiểu sử + ảnh của mình; còn lại cần quản trị.
    if (!isSelf || Object.keys(columns).some(k => !SELF_EDITABLE.has(k))) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền sửa người này' }); return
    }
  }
  if (Object.prototype.hasOwnProperty.call(columns, 'family_id')) {
    const target = (columns.family_id as string | null) ?? null
    if (target !== existing.family_id) {
      if (!canEditBranch(v, target)) { res.status(403).json({ success: false, error: 'Bạn không có quyền chuyển người sang nhánh này' }); return }
      if (target && !(await branchInGroup(gid, target))) { res.status(400).json({ success: false, error: 'Nhánh không thuộc dòng họ này' }); return }
    }
  }
  if (columns.avatar_url && columns.avatar_url !== existing.avatar_url && !(await findOwnUpload(columns.avatar_url, v.userId, 'image'))) {
    res.status(400).json({ success: false, error: 'Ảnh đại diện phải là ảnh bạn vừa tải lên' }); return
  }
  const cols = Object.keys(columns).filter(k => PERSON_WRITABLE.has(k))
  if (!cols.length) { res.status(400).json({ success: false, error: 'Không có thay đổi nào' }); return }

  await query(
    `UPDATE persons SET ${cols.map(k => `${k}=?`).join(', ')} WHERE id=? AND family_group_id=? AND deleted_at IS NULL`,
    [...cols.map(k => columns[k]), existing.id, gid],
  )
  // Nhật ký: chỉ tên cột đã đổi + giá trị mới (tiểu sử dài → chỉ ghi độ dài; không ghi gì nhạy cảm).
  const after: PersonColumns = {}
  for (const k of cols) after[k] = k === 'bio' ? `(${String(columns[k] ?? '').length} ký tự)` : columns[k]
  await audit(gid, existing.id, v.userId, 'person.update', { fields: cols, after, by: fullEdit ? 'admin' : 'self' })
  await syncPersonEventsSafe(gid, existing.id, v.userId)
  const row = await getPerson(gid, existing.id) as PersonRowDb
  res.json({ success: true, data: { ...redactPerson(row, v), can_edit: canEditBranch(v, row.family_id) } })
})

// DELETE /v1/family-groups/:gid/persons/:pid — xoá mềm (giữ nguyên cạnh quan hệ để khôi phục được; KHÔNG đụng tài khoản liên kết)
router.delete('/:gid/persons/:pid', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const existing = await getPerson(gid, req.params.pid)
  if (!existing) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  if (!canEditBranch(v, existing.family_id)) { res.status(403).json({ success: false, error: 'Bạn không có quyền xoá người này' }); return }
  await query('UPDATE persons SET deleted_at=NOW() WHERE id=? AND family_group_id=? AND deleted_at IS NULL', [existing.id, gid])
  await audit(gid, existing.id, v.userId, 'person.delete', { display_name: existing.display_name })
  await syncPersonEventsSafe(gid, existing.id, v.userId)
  res.json({ success: true, data: { id: existing.id, deleted: true } })
})

// POST /v1/family-groups/:gid/persons/:pid/restore
router.post('/:gid/persons/:pid/restore', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const existing = await getPerson(gid, req.params.pid, true)
  if (!existing) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  if (!canEditBranch(v, existing.family_id)) { res.status(403).json({ success: false, error: 'Bạn không có quyền khôi phục người này' }); return }
  if (existing.deleted_at == null) { res.status(409).json({ success: false, error: 'Người này chưa bị xoá' }); return }
  await query('UPDATE persons SET deleted_at=NULL WHERE id=? AND family_group_id=?', [existing.id, gid])
  await audit(gid, existing.id, v.userId, 'person.restore', { display_name: existing.display_name })
  await syncPersonEventsSafe(gid, existing.id, v.userId)
  const row = await getPerson(gid, existing.id) as PersonRowDb
  res.json({ success: true, data: { ...redactPerson(row, v), can_edit: true } })
})

export default router
