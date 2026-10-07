import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import type { PoolConnection } from 'mysql2/promise'
import { query } from '../config/db'
import { requireAuth, requireGroupAccess } from '../middleware/auth'
import { treeGate, loadTreeViewer, treeWriteLimit, canEditBranch, TreeViewer } from '../services/familyTree/access'
import { validatePersonInput, parsePartialDate } from '../services/familyTree/persons'
import { buildInsertPerson, connRunner, loadGraph, loadGraphCached, withTx } from '../services/familyTree/store'
import {
  Graph, ParentKind, Direction, GNode, selectTree, selectForest, forestRoots, defaultRoot, computeGenerations, findPath, childIds,
} from '../services/familyTree/graph'
import { kinshipPair } from '../services/familyTree/kinship'
import { syncPersonEventsSafe } from '../services/familyTree/calendarSync'
import { checkParentEdge, checkUnion, normalizePair, resolveConflicts, Conflict } from '../services/familyTree/relations'
import { redactPerson, PERSON_COLUMNS, PersonRowDb } from '../services/familyTree/redact'

/**
 * Quan hệ + dữ liệu cây (ADR-0016, TASK-040). Mọi ghi quan hệ chạy trong GIAO DỊCH có khoá hàng dòng họ
 * (SELECT … FOR UPDATE) để hai request đồng thời không cùng qua kiểm tra rồi tạo vòng lặp/vượt 2 cha mẹ.
 * Quyền: cạnh cha/mẹ–con thuộc nhánh của NGƯỜI CON; cạnh vợ/chồng sửa được bởi quản trị nhánh của MỘT trong hai người
 * (hôn nhân thường nối hai nhánh).
 */
const router = Router()
const guard = [treeGate, requireAuth, requireGroupAccess, loadTreeViewer, treeWriteLimit]

const KINDS = new Set(['biological', 'adopted', 'step'])
const UNION_KINDS = new Set(['marriage', 'partnership'])
const END_REASONS = new Set(['divorce', 'death'])
const TREE_NODE_LIMIT = 500

interface Reply { code: number; body: Record<string, unknown> }
const fail = (code: number, error: string, extra: Record<string, unknown> = {}): Reply => ({ code, body: { success: false, error, ...extra } })
const ok = (data: unknown, code = 200): Reply => ({ code, body: { success: true, data } })
const send = (res: Response, r: Reply): void => { res.status(r.code).json(r.body) }

function conflictReply(status: 'block' | 'confirm', conflicts: Conflict[]): Reply {
  return fail(409, conflicts[0].message, { code: conflicts[0].code, conflicts: conflicts.map(c => ({ code: c.code, message: c.message })), needs_confirmation: status === 'confirm' })
}

/** Chạy một thao tác ghi quan hệ: khoá dòng họ → đọc đồ thị MỚI NHẤT → fn(đồ thị, kết nối). */
async function mutate(gid: string, fn: (g: Graph, conn: PoolConnection) => Promise<Reply>): Promise<Reply> {
  return withTx(async conn => {
    await conn.execute('SELECT id FROM family_groups WHERE id=? FOR UPDATE', [gid])
    const g = await loadGraph(gid, connRunner(conn))
    return fn(g, conn)
  })
}

const asKind = (v: unknown): ParentKind | null => (v === undefined ? 'biological' : typeof v === 'string' && KINDS.has(v) ? (v as ParentKind) : null)
const noPerson = (): Reply => fail(404, 'Không tìm thấy người này trong dòng họ')
const forbidden = (what: string): Reply => fail(403, `Bạn không có quyền ${what}`)

function parseUnionDate(v: unknown): { ok: boolean; value: string | null } {
  if (v === undefined || v === null || v === '') return { ok: true, value: null }
  const d = parsePartialDate(v)
  return d && d.precision === 'day' ? { ok: true, value: d.date } : { ok: false, value: null }
}

/** Ghi cạnh cha/mẹ→con đã qua kiểm tra. */
async function insertParent(conn: PoolConnection, childId: string, parentId: string, kind: ParentKind, by: string): Promise<void> {
  await conn.execute('INSERT INTO person_parents (child_id, parent_id, kind, created_by) VALUES (?, ?, ?, ?)', [childId, parentId, kind, by])
}
async function insertUnion(conn: PoolConnection, a: string, b: string, kind: string, startedAt: string | null, by: string): Promise<string> {
  const [x, y] = normalizePair(a, b); const id = uuid()
  await conn.execute('INSERT INTO person_unions (id, person_a_id, person_b_id, kind, started_at, created_by) VALUES (?, ?, ?, ?, ?, ?)', [id, x, y, kind, startedAt, by])
  return id
}

// ── Cạnh cha/mẹ ↔ con ────────────────────────────────────────────────────────
async function addParentEdge(req: Request, childId: string, parentId: string, kindRaw: unknown, force: boolean): Promise<Reply> {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const kind = asKind(kindRaw)
  if (!kind) return fail(400, 'Loại quan hệ không hợp lệ')
  if (typeof childId !== 'string' || typeof parentId !== 'string' || !childId || !parentId) return fail(400, 'Thiếu người cần nối')
  return mutate(gid, async (g, conn) => {
    const child = g.nodes.get(childId); const parent = g.nodes.get(parentId)
    if (!child || !parent) return noPerson()
    if (!canEditBranch(v, child.familyId)) return forbidden('thay đổi quan hệ của người này')
    const r = resolveConflicts(checkParentEdge(g, childId, parentId, kind), force)
    if (r.status !== 'ok') return conflictReply(r.status, r.conflicts)
    await insertParent(conn, childId, parentId, kind, v.userId)
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, childId, v.userId, 'relation.parent.add', JSON.stringify({ parent_id: parentId, kind, forced: force && r.warnings.length > 0 })])
    return ok({ child_id: childId, parent_id: parentId, kind, warnings: r.warnings }, 201)
  })
}

router.post('/:gid/persons/:pid/parents', ...guard, async (req: Request, res: Response): Promise<void> => {
  const b = (req.body ?? {}) as Record<string, unknown>
  send(res, await addParentEdge(req, req.params.pid, b.parent_id as string, b.kind, b.force === true))
})

router.post('/:gid/persons/:pid/children', ...guard, async (req: Request, res: Response): Promise<void> => {
  const b = (req.body ?? {}) as Record<string, unknown>
  send(res, await addParentEdge(req, b.child_id as string, req.params.pid, b.kind, b.force === true))
})

router.delete('/:gid/persons/:pid/parents/:parentId', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  send(res, await mutate(gid, async (g, conn) => {
    const child = g.nodes.get(req.params.pid)
    const edge = (g.parentsOf.get(req.params.pid) ?? []).find(e => e.parentId === req.params.parentId)
    if (!child || !edge) return fail(404, 'Không tìm thấy quan hệ này')
    if (!canEditBranch(v, child.familyId)) return forbidden('thay đổi quan hệ của người này')
    await conn.execute('DELETE FROM person_parents WHERE child_id=? AND parent_id=?', [edge.childId, edge.parentId])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, edge.childId, v.userId, 'relation.parent.remove', JSON.stringify({ parent_id: edge.parentId, kind: edge.kind })])
    return ok({ child_id: edge.childId, parent_id: edge.parentId, removed: true })
  }))
})

// PATCH /:gid/persons/:pid/parents/:parentId {kind} — đổi loại quan hệ (ruột ↔ nuôi ↔ kế)
router.patch('/:gid/persons/:pid/parents/:parentId', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const kind = asKind((req.body as { kind?: unknown } | undefined)?.kind)
  if (!kind || (req.body as { kind?: unknown }).kind === undefined) { res.status(400).json({ success: false, error: 'Loại quan hệ không hợp lệ' }); return }
  send(res, await mutate(gid, async (g, conn) => {
    const child = g.nodes.get(req.params.pid)
    const edge = (g.parentsOf.get(req.params.pid) ?? []).find(e => e.parentId === req.params.parentId)
    if (!child || !edge) return fail(404, 'Không tìm thấy quan hệ này')
    if (!canEditBranch(v, child.familyId)) return forbidden('thay đổi quan hệ của người này')
    if (edge.kind === kind) return ok({ child_id: edge.childId, parent_id: edge.parentId, kind })
    if (kind === 'biological' && (g.parentsOf.get(edge.childId) ?? []).filter(e => e.kind === 'biological' && e.parentId !== edge.parentId).length >= 2) {
      return conflictReply('block', [{ code: 'too_many_parents', level: 'block', message: 'Một người chỉ có tối đa 2 cha/mẹ ruột' }])
    }
    await conn.execute('UPDATE person_parents SET kind=? WHERE child_id=? AND parent_id=?', [kind, edge.childId, edge.parentId])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, edge.childId, v.userId, 'relation.parent.kind', JSON.stringify({ parent_id: edge.parentId, from: edge.kind, to: kind })])
    return ok({ child_id: edge.childId, parent_id: edge.parentId, kind })
  }))
})

// GET /:gid/persons/:pid/relatives — cha mẹ, vợ/chồng, con, anh chị em (để dựng trang hồ sơ)
router.get('/:gid/persons/:pid/relatives', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer; const pid = req.params.pid
  const g = await loadGraphCached(gid)
  if (!g.nodes.has(pid)) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const parents = g.parentsOf.get(pid) ?? []
  const children = g.childrenOf.get(pid) ?? []
  const unions = g.unionsOf.get(pid) ?? []
  const sib = new Map<string, number>()
  for (const p of new Set(parents.map(e => e.parentId))) for (const c of childIds(g, p)) if (c !== pid) sib.set(c, (sib.get(c) ?? 0) + 1)
  const ids = [...new Set([...parents.map(e => e.parentId), ...children.map(e => e.childId), ...unions.map(u => (u.aId === pid ? u.bId : u.aId)), ...sib.keys()])].slice(0, 300)
  const rows = ids.length ? await query<PersonRowDb>(
    `SELECT ${PERSON_COLUMNS} FROM persons p WHERE p.family_group_id=? AND p.deleted_at IS NULL AND p.id IN (${ids.map(() => '?').join(',')})`, [gid, ...ids]) : []
  const view = new Map(rows.map(r => [r.id, redactPerson(r, v)] as const))
  const pick = (id: string): ReturnType<typeof redactPerson> | null => view.get(id) ?? null
  res.json({ success: true, data: {
    parents: parents.map(e => ({ person: pick(e.parentId), kind: e.kind })).filter(x => x.person),
    spouses: unions.map(u => ({ person: pick(u.aId === pid ? u.bId : u.aId), union: { id: u.id, kind: u.kind, started_at: u.startedAt, ended_at: u.endedAt, end_reason: u.endReason } })).filter(x => x.person),
    children: children.map(e => ({ person: pick(e.childId), kind: e.kind })).filter(x => x.person),
    siblings: [...sib.entries()].map(([id, n]) => ({ person: pick(id), half: n < Math.max(1, new Set(parents.map(e => e.parentId)).size) })).filter(x => x.person),
  } })
})

// GET /:gid/persons/:pid/history — nhật ký chỉnh sửa gần đây (chỉ quản trị nhánh/dòng họ hoặc chính chủ)
router.get('/:gid/persons/:pid/history', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const [p] = await query<{ id: string; family_id: string | null; user_id: string | null }>('SELECT id, family_id, user_id FROM persons WHERE id=? AND family_group_id=?', [req.params.pid, gid])
  if (!p) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  if (!canEditBranch(v, p.family_id) && p.user_id !== v.userId) { res.status(403).json({ success: false, error: 'Bạn không có quyền xem nhật ký này' }); return }
  const rows = await query<{ action: string; created_at: unknown; actor_name: string | null }>(
    `SELECT a.action, a.created_at, u.name AS actor_name FROM person_audit_log a LEFT JOIN users u ON u.id = a.actor_user_id
     WHERE a.family_group_id=? AND a.person_id=? ORDER BY a.id DESC LIMIT 30`, [gid, p.id])
  res.json({ success: true, data: { history: rows } })
})

// ── Cạnh vợ/chồng ────────────────────────────────────────────────────────────
async function addUnionEdge(req: Request, aId: string, bId: string, kindRaw: unknown, startedRaw: unknown, force: boolean): Promise<Reply> {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const kind = kindRaw === undefined ? 'marriage' : kindRaw
  if (typeof kind !== 'string' || !UNION_KINDS.has(kind)) return fail(400, 'Loại quan hệ vợ/chồng không hợp lệ')
  const started = parseUnionDate(startedRaw)
  if (!started.ok) return fail(400, 'Ngày kết hôn không hợp lệ (dùng năm-tháng-ngày)')
  if (typeof aId !== 'string' || typeof bId !== 'string' || !aId || !bId) return fail(400, 'Thiếu người cần nối')
  return mutate(gid, async (g, conn) => {
    const a = g.nodes.get(aId); const b = g.nodes.get(bId)
    if (!a || !b) return noPerson()
    if (!canEditBranch(v, a.familyId) && !canEditBranch(v, b.familyId)) return forbidden('thay đổi quan hệ của hai người này')
    const r = resolveConflicts(checkUnion(g, aId, bId), force)
    if (r.status !== 'ok') return conflictReply(r.status, r.conflicts)
    const id = await insertUnion(conn, aId, bId, kind, started.value, v.userId)
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, aId, v.userId, 'relation.union.add', JSON.stringify({ union_id: id, partner_id: bId, kind })])
    return ok({ id, person_a_id: normalizePair(aId, bId)[0], person_b_id: normalizePair(aId, bId)[1], kind, started_at: started.value, warnings: r.warnings }, 201)
  })
}

router.post('/:gid/persons/:pid/unions', ...guard, async (req: Request, res: Response): Promise<void> => {
  const b = (req.body ?? {}) as Record<string, unknown>
  send(res, await addUnionEdge(req, req.params.pid, b.partner_id as string, b.kind, b.started_at, b.force === true))
})

router.patch('/:gid/unions/:uid', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const b = (req.body ?? {}) as Record<string, unknown>
  const sets: string[] = []; const params: unknown[] = []
  if ('kind' in b) {
    if (typeof b.kind !== 'string' || !UNION_KINDS.has(b.kind)) { res.status(400).json({ success: false, error: 'Loại quan hệ vợ/chồng không hợp lệ' }); return }
    sets.push('kind=?'); params.push(b.kind)
  }
  for (const f of ['started_at', 'ended_at'] as const) {
    if (!(f in b)) continue
    const d = parseUnionDate(b[f])
    if (!d.ok) { res.status(400).json({ success: false, error: `${f === 'started_at' ? 'Ngày kết hôn' : 'Ngày kết thúc'} không hợp lệ (dùng năm-tháng-ngày)` }); return }
    sets.push(`${f}=?`); params.push(d.value)
  }
  if ('end_reason' in b) {
    if (b.end_reason !== null && (typeof b.end_reason !== 'string' || !END_REASONS.has(b.end_reason))) { res.status(400).json({ success: false, error: 'Lý do kết thúc không hợp lệ' }); return }
    sets.push('end_reason=?'); params.push(b.end_reason)
  }
  if (!sets.length) { res.status(400).json({ success: false, error: 'Không có thay đổi nào' }); return }
  send(res, await mutate(gid, async (g, conn) => {
    const u = g.unions.find(x => x.id === req.params.uid)
    if (!u) return fail(404, 'Không tìm thấy quan hệ này')
    if (!canEditBranch(v, g.nodes.get(u.aId)?.familyId ?? null) && !canEditBranch(v, g.nodes.get(u.bId)?.familyId ?? null)) return forbidden('sửa quan hệ này')
    const started = 'started_at' in b ? parseUnionDate(b.started_at).value : u.startedAt
    const ended = 'ended_at' in b ? parseUnionDate(b.ended_at).value : u.endedAt
    if (started && ended && ended < started) return fail(400, 'Ngày kết thúc không được trước ngày kết hôn')
    await conn.execute(`UPDATE person_unions SET ${sets.join(', ')} WHERE id=?`, [...params, u.id] as never)
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, u.aId, v.userId, 'relation.union.update', JSON.stringify({ union_id: u.id, fields: sets.map(s => s.split('=')[0]) })])
    return ok({ id: u.id, updated: true })
  }))
})

router.delete('/:gid/unions/:uid', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  send(res, await mutate(gid, async (g, conn) => {
    const u = g.unions.find(x => x.id === req.params.uid)
    if (!u) return fail(404, 'Không tìm thấy quan hệ này')
    if (!canEditBranch(v, g.nodes.get(u.aId)?.familyId ?? null) && !canEditBranch(v, g.nodes.get(u.bId)?.familyId ?? null)) return forbidden('xoá quan hệ này')
    await conn.execute('DELETE FROM person_unions WHERE id=?', [u.id])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, u.aId, v.userId, 'relation.union.remove', JSON.stringify({ union_id: u.id, partner_id: u.bId })])
    return ok({ id: u.id, removed: true })
  }))
})

// ── Lối tắt: tạo người MỚI + nối trong MỘT giao dịch ─────────────────────────
type Shortcut = 'add-parent' | 'add-child' | 'add-spouse' | 'add-sibling'

async function addRelative(req: Request, mode: Shortcut): Promise<Reply> {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer; const anchorId = req.params.pid
  const b = (req.body ?? {}) as Record<string, unknown>
  const input = (b.person && typeof b.person === 'object' ? { ...(b.person as Record<string, unknown>) } : null)
  if (!input) return fail(400, 'Thiếu thông tin người cần thêm (person)')
  delete input.avatar_url // ảnh thêm sau khi tạo (qua PATCH) để dùng đúng kiểm tra tệp của chính người gọi
  const { errors, columns } = validatePersonInput(input, 'create')
  if (errors.length) return fail(400, errors[0], { errors })
  const force = b.force === true
  const kind = asKind(b.kind)
  if (!kind) return fail(400, 'Loại quan hệ không hợp lệ')
  const started = parseUnionDate(b.started_at)
  if (mode === 'add-spouse' && !started.ok) return fail(400, 'Ngày kết hôn không hợp lệ (dùng năm-tháng-ngày)')
  const unionKind = b.union_kind === undefined ? 'marriage' : b.union_kind
  if (mode === 'add-spouse' && (typeof unionKind !== 'string' || !UNION_KINDS.has(unionKind))) return fail(400, 'Loại quan hệ vợ/chồng không hợp lệ')

  return mutate(gid, async (g, conn) => {
    const anchor = g.nodes.get(anchorId)
    if (!anchor) return noPerson()
    // Nhánh của người mới: mặc định theo người gốc; phải thuộc dòng họ này.
    const familyId = Object.prototype.hasOwnProperty.call(columns, 'family_id') ? (columns.family_id as string | null) : anchor.familyId
    columns.family_id = familyId
    if (familyId) {
      const [row] = await conn.execute('SELECT id FROM families WHERE id=? AND family_group_id=?', [familyId, gid])
      if (!(row as unknown[]).length) return fail(400, 'Nhánh không thuộc dòng họ này')
    }
    if (!canEditBranch(v, familyId)) return forbidden('thêm người vào nhánh này')

    const newId = uuid()
    const birthYear = typeof columns.birth_date === 'string' && columns.birth_precision !== 'unknown' ? Number(columns.birth_date.slice(0, 4)) : null
    const deathYear = typeof columns.death_date === 'string' && columns.death_precision !== 'unknown' ? Number(columns.death_date.slice(0, 4)) : null
    const virtual: GNode = { id: newId, gender: (columns.gender as string) ?? 'unknown', familyId, birthYear, deathYear }
    g.nodes.set(newId, virtual) // để các kiểm tra tuổi/giới tính tính cả người mới

    const conflicts: Conflict[] = []
    const plannedParents: Array<{ child: string; parent: string; kind: ParentKind }> = []
    let unionPlan: { a: string; b: string } | null = null
    if (mode === 'add-parent') {
      if (!canEditBranch(v, anchor.familyId)) return forbidden('thay đổi quan hệ của người này')
      conflicts.push(...checkParentEdge(g, anchorId, newId, kind)); plannedParents.push({ child: anchorId, parent: newId, kind })
    } else if (mode === 'add-child') {
      conflicts.push(...checkParentEdge(g, newId, anchorId, kind)); plannedParents.push({ child: newId, parent: anchorId, kind })
    } else if (mode === 'add-sibling') {
      const edges = g.parentsOf.get(anchorId) ?? []
      if (!edges.length) return fail(422, 'Hãy thêm cha/mẹ cho người này trước, rồi mới thêm anh/chị/em')
      for (const e of edges) { conflicts.push(...checkParentEdge(g, newId, e.parentId, e.kind)); plannedParents.push({ child: newId, parent: e.parentId, kind: e.kind }) }
    } else {
      conflicts.push(...checkUnion(g, anchorId, newId)); unionPlan = { a: anchorId, b: newId }
    }
    const r = resolveConflicts(conflicts, force)
    if (r.status !== 'ok') return conflictReply(r.status, r.conflicts)

    const ins = buildInsertPerson(newId, gid, v.userId, columns)
    await conn.execute(ins.sql, ins.params as never)
    for (const e of plannedParents) await insertParent(conn, e.child, e.parent, e.kind, v.userId)
    let unionId: string | null = null
    if (unionPlan) unionId = await insertUnion(conn, unionPlan.a, unionPlan.b, unionKind as string, started.value, v.userId)
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [gid, newId, v.userId, `person.${mode}`, JSON.stringify({ anchor_id: anchorId, display_name: columns.display_name, family_id: familyId, kind, union_id: unionId })])
    return ok({ id: newId, display_name: columns.display_name, family_id: familyId, relation: mode, warnings: r.warnings }, 201)
  })
}

for (const mode of ['add-parent', 'add-child', 'add-spouse', 'add-sibling'] as const) {
  router.post(`/:gid/persons/:pid/${mode}`, ...guard, async (req: Request, res: Response): Promise<void> => {
    const r = await addRelative(req, mode)
    if (r.code === 201) await syncPersonEventsSafe(req.params.gid, String((r.body.data as { id: string }).id), req.user!.id)
    send(res, r)
  })
}

// ── Dữ liệu cây ──────────────────────────────────────────────────────────────
const DIRECTIONS = new Set(['descendants', 'ancestors', 'both'])

// GET /:gid/tree?root=&direction=descendants|ancestors|both&depth=1..6
router.get('/:gid/tree', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const direction = (typeof req.query.direction === 'string' ? req.query.direction : 'both')
  if (!DIRECTIONS.has(direction)) { res.status(400).json({ success: false, error: 'direction không hợp lệ' }); return }
  const depth = Math.min(6, Math.max(1, parseInt(String(req.query.depth ?? '3'), 10) || 3))
  const g = await loadGraphCached(gid)
  const total = g.nodes.size
  const rootParam = typeof req.query.root === 'string' && req.query.root ? req.query.root : null
  if (rootParam && !g.nodes.has(rootParam)) { res.status(404).json({ success: false, error: 'Không tìm thấy người gốc' }); return }
  const forest = !rootParam && direction === 'descendants'
  const rootId = rootParam ?? defaultRoot(g)
  if (!rootId) { res.json({ success: true, data: { root_id: null, root_ids: [], total_persons: 0, persons: [], parents: [], unions: [], expandable: [], truncated: false } }); return }

  const sel = forest ? selectForest(g, forestRoots(g), depth, TREE_NODE_LIMIT) : selectTree(g, rootId, direction as Direction, depth, TREE_NODE_LIMIT)
  const rootIds = forest ? (sel as unknown as { rootIds: string[] }).rootIds : [rootId]
  const ids = sel.nodes
  const rows = await query<PersonRowDb>(
    `SELECT ${PERSON_COLUMNS} FROM persons p WHERE p.family_group_id=? AND p.deleted_at IS NULL AND p.id IN (${ids.map(() => '?').join(',')})`,
    [gid, ...ids],
  )
  const gen = computeGenerations(g)
  const set = new Set(ids)
  const persons = rows.map(r => ({ ...redactPerson(r, v), generation: gen.get(r.id) ?? 0 }))
  const parents = [...g.parentsOf.values()].flat().filter(e => set.has(e.childId) && set.has(e.parentId)).map(e => ({ child_id: e.childId, parent_id: e.parentId, kind: e.kind }))
  const unions = g.unions.filter(u => set.has(u.aId) && set.has(u.bId)).map(u => ({ id: u.id, person_a_id: u.aId, person_b_id: u.bId, kind: u.kind, started_at: u.startedAt, ended_at: u.endedAt, end_reason: u.endReason }))
  res.json({ success: true, data: { root_id: rootIds[0], root_ids: rootIds, total_persons: total, persons, parents, unions, expandable: sel.expandable, truncated: sel.truncated } })
})

// GET /:gid/tree/path?from=&to= — đường nối hai người (cho tính xưng hô, TASK-041)
router.get('/:gid/tree/path', ...guard, async (req: Request, res: Response): Promise<void> => {
  const from = typeof req.query.from === 'string' ? req.query.from : ''; const to = typeof req.query.to === 'string' ? req.query.to : ''
  if (!from || !to) { res.status(400).json({ success: false, error: 'Thiếu from/to' }); return }
  const g = await loadGraphCached(req.params.gid)
  if (!g.nodes.has(from) || !g.nodes.has(to)) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const path = findPath(g, from, to)
  if (!path) { res.json({ success: true, data: { connected: false, path: [] } }); return }
  const names = await query<{ id: string; display_name: string }>(
    `SELECT id, display_name FROM persons WHERE family_group_id=? AND id IN (${path.map(() => '?').join(',')})`, [req.params.gid, ...path.map(p => p.id)])
  const nm = new Map(names.map(n => [n.id, n.display_name] as const))
  res.json({ success: true, data: { connected: true, path: path.map(p => ({ id: p.id, via: p.via, display_name: nm.get(p.id) ?? '' })) } })
})

// GET /:gid/persons/:pid/relation-to/:otherId?order=rank|age — cách gọi hai chiều (TASK-041)
router.get('/:gid/persons/:pid/relation-to/:otherId', ...guard, async (req: Request, res: Response): Promise<void> => {
  const order = req.query.order === 'age' ? 'age' : 'rank'
  const g = await loadGraphCached(req.params.gid)
  if (!g.nodes.has(req.params.pid) || !g.nodes.has(req.params.otherId)) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  const pair = kinshipPair(g, req.params.pid, req.params.otherId, { order })
  const names = await query<{ id: string; display_name: string }>(
    'SELECT id, display_name FROM persons WHERE family_group_id=? AND id IN (?, ?)', [req.params.gid, req.params.pid, req.params.otherId])
  const nm = new Map(names.map(n => [n.id, n.display_name] as const))
  res.json({ success: true, data: {
    a: { id: req.params.pid, display_name: nm.get(req.params.pid) ?? '' }, b: { id: req.params.otherId, display_name: nm.get(req.params.otherId) ?? '' },
    order, ...pair,
  } })
})

export default router
