import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { treeGateAny, treeGateByFamily, withinLimit } from '../services/familyTree/access'

/**
 * Kỷ niệm ↔ người trên cây (ADR-0016, TASK-046) — mount ở /v1/families. Cờ FAMILY_TREE_ENABLED tắt → 404.
 * Chỉ gắn được người CÙNG DÒNG HỌ với gia đình của kỷ niệm (chặn gắn người của dòng họ khác).
 */
const router = Router()
const guard = [treeGateAny, requireAuth, requireFamilyMember, treeGateByFamily]
const MAX_PEOPLE = 20

async function groupOf(fid: string): Promise<string | null> {
  return (await queryOne<{ family_group_id: string | null }>('SELECT family_group_id FROM families WHERE id=?', [fid]))?.family_group_id ?? null
}

// GET /:fid/memories/:mid/persons — những người được gắn vào kỷ niệm (chỉ thông tin tối thiểu: tên, ảnh)
router.get('/:fid/memories/:mid/persons', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = await groupOf(req.params.fid)
  const mem = await queryOne<{ id: string }>(
    "SELECT id FROM memories WHERE id=? AND (family_id=? OR (visibility_scope='group' AND family_group_id=?))", [req.params.mid, req.params.fid, gid])
  if (!mem) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }
  const people = await query<{ id: string; display_name: string; avatar_url: string | null; is_deceased: number }>(
    `SELECT p.id, p.display_name, p.avatar_url, p.is_deceased FROM memory_persons mp INNER JOIN persons p ON p.id = mp.person_id
     WHERE mp.memory_id=? AND p.deleted_at IS NULL ORDER BY p.display_name`, [mem.id])
  res.json({ success: true, data: { people: people.map(p => ({ id: p.id, display_name: p.display_name, avatar_url: p.avatar_url, is_deceased: !!p.is_deceased })) } })
})

// PUT /:fid/memories/:mid/persons { person_ids } — thay toàn bộ danh sách người được gắn (người tạo hoặc quản trị gia đình)
router.put('/:fid/memories/:mid/persons', ...guard, async (req: Request, res: Response): Promise<void> => {
  const raw = (req.body as { person_ids?: unknown } | undefined)?.person_ids
  if (!Array.isArray(raw) || raw.some(x => typeof x !== 'string' || !x) || raw.length > MAX_PEOPLE) {
    res.status(400).json({ success: false, error: `person_ids phải là danh sách tối đa ${MAX_PEOPLE} người` }); return
  }
  const ids = [...new Set(raw as string[])]
  if (!withinLimit(`memp:${req.user!.id}:${req.params.fid}`, 10 * 60_000, 120)) { res.status(429).json({ success: false, error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.' }); return }
  const mem = await queryOne<{ id: string; created_by: string }>('SELECT id, created_by FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid])
  if (!mem) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }
  if (mem.created_by !== req.user!.id && req.familyRole !== 'admin') { res.status(403).json({ success: false, error: 'Chỉ người tạo hoặc quản trị gia đình mới gắn người vào kỷ niệm' }); return }
  const gid = await groupOf(req.params.fid)
  if (ids.length) {
    const ok = gid ? await query<{ id: string }>(
      `SELECT id FROM persons WHERE family_group_id=? AND deleted_at IS NULL AND id IN (${ids.map(() => '?').join(',')})`, [gid, ...ids]) : []
    if (ok.length !== ids.length) { res.status(400).json({ success: false, error: 'Chỉ gắn được người thuộc cùng dòng họ' }); return }
  }
  await query('DELETE FROM memory_persons WHERE memory_id=?', [mem.id])
  for (const pid of ids) await query('INSERT INTO memory_persons (memory_id, person_id, created_by) VALUES (?, ?, ?)', [mem.id, pid, req.user!.id])
  res.json({ success: true, data: { person_ids: ids } })
})

async function personInMyGroup(fid: string, pid: string): Promise<boolean> {
  const gid = await groupOf(fid)
  return !!gid && !!(await queryOne('SELECT id FROM persons WHERE id=? AND family_group_id=? AND deleted_at IS NULL', [pid, gid]))
}

// GET /:fid/persons/:pid/memories — kỷ niệm có người này (chỉ những kỷ niệm người xem được thấy: nhánh mình + phạm vi dòng họ)
router.get('/:fid/persons/:pid/memories', ...guard, async (req: Request, res: Response): Promise<void> => {
  if (!(await personInMyGroup(req.params.fid, req.params.pid))) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const gid = await groupOf(req.params.fid)
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? '20'), 10) || 20))
  const rows = await query(
    `SELECT m.id, m.title, DATE_FORMAT(m.event_date,'%Y-%m-%d') AS event_date, m.cover_photo_url, m.family_id, m.visibility_scope
     FROM memory_persons mp INNER JOIN memories m ON m.id = mp.memory_id
     WHERE mp.person_id=? AND (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?))
     ORDER BY m.event_date DESC, m.created_at DESC LIMIT ${limit}`, [req.params.pid, req.params.fid, gid])
  res.json({ success: true, data: { memories: rows } })
})

// GET /:fid/persons/:pid/events — giỗ / sinh nhật / sự kiện gắn với người này (không lộ sự kiện riêng tư của người khác)
router.get('/:fid/persons/:pid/events', ...guard, async (req: Request, res: Response): Promise<void> => {
  if (!(await personInMyGroup(req.params.fid, req.params.pid))) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const gid = await groupOf(req.params.fid)
  const rows = await query(
    `SELECT e.id, e.title, e.event_type, DATE_FORMAT(e.solar_date,'%Y-%m-%d') AS solar_date, e.lunar_month, e.lunar_day, e.is_leap_month, e.recurrence, e.family_id
     FROM calendar_events e
     WHERE e.person_id=? AND (e.family_id=? OR (e.visibility_scope='group' AND e.family_group_id=?)) AND (e.is_private=0 OR e.created_by=?)
     ORDER BY e.event_type, e.title LIMIT 20`, [req.params.pid, req.params.fid, gid, req.user!.id])
  res.json({ success: true, data: { events: rows } })
})

export default router
