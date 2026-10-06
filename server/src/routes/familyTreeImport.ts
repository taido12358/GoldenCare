import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query } from '../config/db'
import { requireAuth, requireGroupAccess } from '../middleware/auth'
import { treeGate, loadTreeViewer, treeWriteLimit, withinLimit, TreeViewer } from '../services/familyTree/access'
import { branchInGroup, connRunner, loadGraph, withGroupLock } from '../services/familyTree/store'
import { validatePersonInput } from '../services/familyTree/persons'
import { parseImportText, planImport, checkPlan, ExistingPerson, Issue, ImportPlan, MAX_IMPORT_ROWS } from '../services/familyTree/import'
import { childIds, parentIds, partnerIds, Graph } from '../services/familyTree/graph'
import { normName } from '../services/familyTree/import'

/**
 * Nhập hàng loạt + "sức khoẻ" của cây (ADR-0016, TASK-045). Chỉ quản trị dòng họ nhập; mọi thay đổi chạy trong MỘT giao dịch có khoá
 * dòng họ (lỗi → không lưu gì). Không gửi dữ liệu ra dịch vụ ngoài.
 */
const router = Router()
const guard = [treeGate, requireAuth, requireGroupAccess, loadTreeViewer, treeWriteLimit]

// Cột ghi cố định cho nhập hàng loạt (người nhập chỉ có tên/giới tính/năm sinh-mất) để gộp được nhiều dòng vào một câu INSERT.
const IMPORT_COLS = ['family_id', 'family_name', 'given_name', 'display_name', 'gender', 'birth_date', 'birth_precision', 'is_deceased', 'death_date', 'death_precision']
const IMPORT_DEFAULTS: Record<string, string | number | null> = { family_id: null, birth_date: null, birth_precision: 'unknown', is_deceased: 0, death_date: null, death_precision: 'unknown' }

type Run = <T>(sql: string, params: unknown[]) => Promise<T[]>
const defaultRun: Run = <T>(sql: string, params: unknown[]) => query<T>(sql, params)

interface Computed { issues: Issue[]; confirms: Issue[]; plan: ImportPlan; idMap: Map<string, string>; rowsCount: number }

async function compute(gid: string, text: string, familyId: string | null, run: Run): Promise<Computed> {
  const parsed = parseImportText(text)
  const existing = (await run<{ id: string; display_name: string; gender: string; birth_year: number | null }>(
    `SELECT id, display_name, gender, IF(birth_precision='unknown', NULL, YEAR(birth_date)) AS birth_year FROM persons WHERE family_group_id=? AND deleted_at IS NULL`, [gid]))
    .map((p): ExistingPerson => ({ id: p.id, display_name: p.display_name, gender: p.gender, birth_year: p.birth_year === null ? null : Number(p.birth_year) }))
  const plan = planImport(parsed.rows, existing)
  const idMap = new Map(plan.persons.map(p => [p.key, uuid()] as const))
  const issues: Issue[] = [...parsed.issues, ...plan.issues]
  let confirms: Issue[] = []
  if (!issues.some(i => i.level === 'error')) {
    const graph = await loadGraph(gid, run)
    const chk = checkPlan({ graph, plan, idOf: k => idMap.get(k) ?? k }, familyId)
    issues.push(...chk.errors, ...chk.infos); confirms = chk.confirms
  }
  issues.sort((a, b) => a.line - b.line)
  return { issues, confirms, plan, idMap, rowsCount: parsed.rows.length }
}

// POST /v1/family-groups/:gid/persons/import { text, family_id?, dry_run?, force? }
router.post('/:gid/persons/import', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin) { res.status(403).json({ success: false, error: 'Chỉ quản trị dòng họ mới nhập hàng loạt' }); return }
  const b = (req.body ?? {}) as { text?: unknown; family_id?: unknown; dry_run?: unknown; force?: unknown }
  if (typeof b.text !== 'string') { res.status(400).json({ success: false, error: 'Thiếu nội dung cần nhập (text)' }); return }
  const dry = b.dry_run === true || b.dry_run === 1 || req.query.dry_run === '1'
  if (!withinLimit(`import:${v.userId}:${gid}`, 60 * 60_000, dry ? 120 : 20)) { res.status(429).json({ success: false, error: 'Bạn nhập quá nhiều lần. Vui lòng thử lại sau.' }); return }
  const familyId = typeof b.family_id === 'string' && b.family_id ? b.family_id : null
  if (familyId && !(await branchInGroup(gid, familyId))) { res.status(400).json({ success: false, error: 'Nhánh không thuộc dòng họ này' }); return }

  const summary = (c: Computed): { people: number; parents: number; unions: number } => ({ people: c.plan.persons.length, parents: c.plan.parents.length, unions: c.plan.unions.length })
  const view = (c: Computed): { issues: Issue[]; confirmations: Issue[]; summary: ReturnType<typeof summary> } => ({ issues: c.issues, confirmations: c.confirms, summary: summary(c) })

  if (dry) {
    const c = await compute(gid, b.text, familyId, defaultRun)
    res.json({ success: true, data: { ...view(c), applied: false, ok: !c.issues.some(i => i.level === 'error'), needs_confirmation: c.confirms.length > 0 } })
    return
  }

  const out = await withGroupLock(gid, async conn => {
    const c = await compute(gid, b.text as string, familyId, connRunner(conn))
    if (c.issues.some(i => i.level === 'error') || c.rowsCount === 0) return { code: 422, body: { success: false, error: 'Có dòng lỗi — chưa lưu gì. Hãy sửa rồi thử lại.', data: { ...view(c), applied: false, ok: false } } }
    if (c.confirms.length && b.force !== true) return { code: 409, body: { success: false, error: c.confirms[0].message, data: { ...view(c), applied: false, ok: false, needs_confirmation: true } } }
    // Ghi theo lô (nhiều dòng/câu lệnh) — 500 người ≈ vài câu lệnh thay vì hàng nghìn lượt đi–về tới DB.
    const id = (k: string): string => c.idMap.get(k) ?? k
    const rows: Array<Array<string | number | null>> = []
    for (const p of c.plan.persons) {
      const parts = p.name.split(' ')
      const body: Record<string, unknown> = { display_name: p.name, family_name: parts.length > 1 ? parts[0] : '', given_name: parts.length > 1 ? parts.slice(1).join(' ') : p.name, gender: p.gender }
      if (p.birth) body.birth_date = String(p.birth)
      if (p.death) { body.is_deceased = true; body.death_date = String(p.death) }
      if (familyId) body.family_id = familyId
      const { errors, columns } = validatePersonInput(body, 'create')
      if (errors.length) throw new Error(`Dòng ${p.line}: ${errors[0]}`) // → rollback toàn bộ
      rows.push([id(p.key), gid, v.userId, ...IMPORT_COLS.map(k => (columns[k] ?? IMPORT_DEFAULTS[k]) as string | number | null)])
    }
    const chunk = <T,>(arr: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o }
    for (const part of chunk(rows, 100)) {
      await conn.execute(`INSERT INTO persons (id, family_group_id, created_by, ${IMPORT_COLS.join(', ')}) VALUES ${part.map(() => `(?, ?, ?, ${IMPORT_COLS.map(() => '?').join(', ')})`).join(', ')}`, part.flat() as never)
    }
    for (const part of chunk(c.plan.parents, 200)) {
      await conn.execute(`INSERT INTO person_parents (child_id, parent_id, kind, created_by) VALUES ${part.map(() => '(?, ?, ?, ?)').join(', ')}`, part.flatMap(e => [id(e.childKey), id(e.parentKey), 'biological', v.userId]) as never)
    }
    for (const part of chunk(c.plan.unions, 200)) {
      await conn.execute(`INSERT INTO person_unions (id, person_a_id, person_b_id, kind, created_by) VALUES ${part.map(() => '(?, ?, ?, ?, ?)').join(', ')}`, part.flatMap(u => [uuid(), id(u.aKey), id(u.bKey), 'marriage', v.userId]) as never)
    }
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, null, v.userId, 'person.import', JSON.stringify(summary(c))])
    return { code: 201, body: { success: true, data: { ...view(c), applied: true, ok: true } } }
  })
  res.status(out.code).json(out.body)
})

function name(names: Map<string, string>, id: string): string { return names.get(id) ?? id }

// GET /v1/family-groups/:gid/tree/health — gợi ý rà soát: người chưa nối, cha mẹ nhỏ tuổi hơn con, nghi trùng tên (chỉ quản trị)
router.get('/:gid/tree/health', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin && ![...v.branchRoles.values()].includes('admin')) { res.status(403).json({ success: false, error: 'Chỉ quản trị mới xem được phần rà soát cây' }); return }
  const g: Graph = await loadGraph(gid)
  const isolated: string[] = []; let noParents = 0
  for (const id of g.nodes.keys()) {
    const hasP = parentIds(g, id).length > 0
    if (!hasP) noParents++
    if (!hasP && childIds(g, id).length === 0 && partnerIds(g, id).length === 0) isolated.push(id)
  }
  const age: Array<{ child: string; parent: string; years: number }> = []
  for (const edges of g.parentsOf.values()) for (const e of edges) {
    const c = g.nodes.get(e.childId); const p = g.nodes.get(e.parentId)
    if (c?.birthYear && p?.birthYear && c.birthYear - p.birthYear < 12) age.push({ child: e.childId, parent: e.parentId, years: c.birthYear - p.birthYear })
  }
  const ids = [...new Set([...isolated.slice(0, 50), ...age.slice(0, 50).flatMap(a => [a.child, a.parent])])]
  const rows = ids.length ? await query<{ id: string; display_name: string }>(`SELECT id, display_name FROM persons WHERE family_group_id=? AND id IN (${ids.map(() => '?').join(',')})`, [gid, ...ids]) : []
  const names = new Map(rows.map(r => [r.id, r.display_name] as const))
  // nghi trùng: cùng tên (không dấu) + cùng năm sinh (hoặc một bên chưa có năm)
  const all = await query<{ id: string; display_name: string; by: number | null }>(
    `SELECT id, display_name, IF(birth_precision='unknown', NULL, YEAR(birth_date)) AS \`by\` FROM persons WHERE family_group_id=? AND deleted_at IS NULL`, [gid])
  const buckets = new Map<string, Array<{ id: string; name: string; by: number | null }>>()
  for (const p of all) { const k = normName(p.display_name); const a = buckets.get(k); const item = { id: p.id, name: p.display_name, by: p.by === null ? null : Number(p.by) }; if (a) a.push(item); else buckets.set(k, [item]) }
  const dups = [...buckets.values()].filter(a => a.length > 1 && a.some((x, i) => a.some((y, j) => i < j && (x.by === null || y.by === null || x.by === y.by)))).slice(0, 20)
    .map(a => ({ name: a[0].name, people: a.map(x => ({ id: x.id, birth_year: x.by })) }))
  res.json({ success: true, data: {
    persons: g.nodes.size, roots: noParents, max_import_rows: MAX_IMPORT_ROWS,
    isolated: isolated.slice(0, 50).map(id => ({ id, display_name: name(names, id) })), isolated_total: isolated.length,
    age_warnings: age.slice(0, 50).map(a => ({ child_id: a.child, child_name: name(names, a.child), parent_id: a.parent, parent_name: name(names, a.parent), years: a.years })), age_warnings_total: age.length,
    possible_duplicates: dups,
  } })
})

export default router
