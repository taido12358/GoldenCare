import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query } from '../config/db'
import { requireAuth, requireGroupAccess } from '../middleware/auth'
import { treeGate, loadTreeViewer, treeWriteLimit, withinLimit, TreeViewer } from '../services/familyTree/access'
import { branchInGroup, connRunner, loadGraph, loadGraphCached, withGroupLock } from '../services/familyTree/store'
import { validatePersonInput } from '../services/familyTree/persons'
import { parseImportText, planImport, checkPlan, normName, ExistingPerson, Issue, ImportPlan, MAX_IMPORT_ROWS } from '../services/familyTree/import'
import { exportGedcom, parseGedcom, planFromGedcom, GPerson, MAX_GEDCOM_CHARS, MAX_GEDCOM_PERSONS } from '../services/familyTree/gedcom'
import { redactPerson, PERSON_COLUMNS, PersonRowDb } from '../services/familyTree/redact'
import { childIds, parentIds, partnerIds, Graph } from '../services/familyTree/graph'

/**
 * Nhập hàng loạt (bảng dán, GEDCOM), xuất (GEDCOM, dữ liệu để in) và "sức khoẻ" của cây (ADR-0016, TASK-045/047).
 * Nhập: chỉ quản trị dòng họ; mọi thay đổi chạy trong MỘT giao dịch có khoá dòng họ (lỗi → không lưu gì). Không gửi dữ liệu ra dịch vụ ngoài.
 */
const router = Router()
const guard = [treeGate, requireAuth, requireGroupAccess, loadTreeViewer, treeWriteLimit]

// Cột ghi cố định để gộp nhiều người vào một câu INSERT.
const IMPORT_COLS = ['family_id', 'family_name', 'given_name', 'display_name', 'gender', 'birth_date', 'birth_precision', 'birth_lunar_day', 'birth_lunar_month', 'birth_lunar_is_leap',
  'is_deceased', 'death_date', 'death_precision', 'death_lunar_day', 'death_lunar_month', 'death_lunar_is_leap', 'burial_place', 'bio']
const IMPORT_DEFAULTS: Record<string, string | number | null> = { family_id: null, birth_date: null, birth_precision: 'unknown', birth_lunar_day: null, birth_lunar_month: null, birth_lunar_is_leap: 0,
  is_deceased: 0, death_date: null, death_precision: 'unknown', death_lunar_day: null, death_lunar_month: null, death_lunar_is_leap: 0, burial_place: null, bio: null }

type Run = <T>(sql: string, params: unknown[]) => Promise<T[]>
const defaultRun: Run = <T>(sql: string, params: unknown[]) => query<T>(sql, params)

interface Computed { issues: Issue[]; confirms: Issue[]; plan: ImportPlan; idMap: Map<string, string>; rowsCount: number; columns: Map<string, Record<string, string | number | null>> }
type PlanBuilder = (existing: ExistingPerson[]) => { plan: ImportPlan; parseIssues: Issue[]; rowsCount: number }

/** Thân người từ kế hoạch → cột DB (kiểm tra bằng đúng bộ kiểm của API người; lỗi thành lỗi dòng, KHÔNG làm hỏng giao dịch). */
function personBody(p: ImportPlan['persons'][number], familyId: string | null): Record<string, unknown> {
  const parts = p.name.split(' ')
  const body: Record<string, unknown> = { display_name: p.name, family_name: parts.length > 1 ? parts[0] : '', given_name: parts.length > 1 ? parts.slice(1).join(' ') : p.name, gender: p.gender }
  const bd = p.birthFull ?? (p.birth ? String(p.birth) : null); if (bd) body.birth_date = bd
  const dd = p.deathFull ?? (p.death ? String(p.death) : null)
  if (dd) body.death_date = dd
  if (dd || p.deceased) body.is_deceased = true
  if (p.burial) body.burial_place = p.burial
  if (p.bio) body.bio = p.bio
  if (familyId) body.family_id = familyId
  return body
}

async function compute(gid: string, build: PlanBuilder, familyId: string | null, run: Run): Promise<Computed> {
  const existing = (await run<{ id: string; display_name: string; gender: string; birth_year: number | null }>(
    `SELECT id, display_name, gender, IF(birth_precision='unknown', NULL, YEAR(birth_date)) AS birth_year FROM persons WHERE family_group_id=? AND deleted_at IS NULL`, [gid]))
    .map((p): ExistingPerson => ({ id: p.id, display_name: p.display_name, gender: p.gender, birth_year: p.birth_year === null ? null : Number(p.birth_year) }))
  const { plan, parseIssues, rowsCount } = build(existing)
  const idMap = new Map(plan.persons.map(p => [p.key, uuid()] as const))
  const issues: Issue[] = [...parseIssues, ...plan.issues]
  const columns = new Map<string, Record<string, string | number | null>>()
  for (const p of plan.persons) {
    const { errors, columns: cols } = validatePersonInput(personBody(p, familyId), 'create')
    if (errors.length) issues.push({ line: p.line, level: 'error', message: errors[0] }); else columns.set(p.key, cols)
  }
  let confirms: Issue[] = []
  if (!issues.some(i => i.level === 'error')) {
    const graph = await loadGraph(gid, run)
    const chk = checkPlan({ graph, plan, idOf: k => idMap.get(k) ?? k }, familyId)
    issues.push(...chk.errors, ...chk.infos); confirms = chk.confirms
  }
  issues.sort((a, b) => a.line - b.line)
  return { issues, confirms, plan, idMap, rowsCount, columns }
}

const textBuilder = (text: string): PlanBuilder => existing => {
  const parsed = parseImportText(text)
  return { plan: planImport(parsed.rows, existing), parseIssues: parsed.issues, rowsCount: parsed.rows.length }
}
const gedcomBuilder = (text: string): PlanBuilder => existing => {
  const parsed = parseGedcom(text)
  const plan = planFromGedcom(parsed, existing)
  return { plan: { ...plan, issues: plan.issues }, parseIssues: [], rowsCount: parsed.persons.length }
}

/** Ghi kế hoạch theo lô (nhiều dòng/câu lệnh). Gọi trong giao dịch. */
async function applyPlan(conn: { execute: (sql: string, params: never) => Promise<unknown> }, gid: string, userId: string, familyId: string | null, c: Computed): Promise<void> {
  const id = (k: string): string => c.idMap.get(k) ?? k
  const chunk = <T,>(arr: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o }
  const rows = c.plan.persons.map(p => {
    const cols = c.columns.get(p.key) as Record<string, string | number | null>
    return [id(p.key), gid, userId, ...IMPORT_COLS.map(k => (k === 'family_id' ? familyId : (cols[k] ?? IMPORT_DEFAULTS[k])) as string | number | null)]
  })
  for (const part of chunk(rows, 100)) {
    await conn.execute(`INSERT INTO persons (id, family_group_id, created_by, ${IMPORT_COLS.join(', ')}) VALUES ${part.map(() => `(?, ?, ?, ${IMPORT_COLS.map(() => '?').join(', ')})`).join(', ')}`, part.flat() as never)
  }
  for (const part of chunk(c.plan.parents, 200)) {
    await conn.execute(`INSERT INTO person_parents (child_id, parent_id, kind, created_by) VALUES ${part.map(() => '(?, ?, ?, ?)').join(', ')}`, part.flatMap(e => [id(e.childKey), id(e.parentKey), e.kind ?? 'biological', userId]) as never)
  }
  for (const part of chunk(c.plan.unions, 200)) {
    await conn.execute(`INSERT INTO person_unions (id, person_a_id, person_b_id, kind, started_at, ended_at, end_reason, created_by) VALUES ${part.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
      part.flatMap(u => [uuid(), id(u.aKey), id(u.bKey), 'marriage', u.startedAt ?? null, u.endedAt ?? null, u.endReason ?? null, userId]) as never)
  }
}

/** Luồng nhập chung (bảng dán + GEDCOM): kiểm tra → (dry_run | áp dụng trong một giao dịch). */
async function runImport(req: Request, res: Response, kind: 'text' | 'gedcom'): Promise<void> {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin) { res.status(403).json({ success: false, error: 'Chỉ quản trị dòng họ mới nhập hàng loạt' }); return }
  const b = (req.body ?? {}) as { text?: unknown; family_id?: unknown; dry_run?: unknown; force?: unknown }
  if (typeof b.text !== 'string') { res.status(400).json({ success: false, error: 'Thiếu nội dung cần nhập (text)' }); return }
  if (kind === 'gedcom' && b.text.length > MAX_GEDCOM_CHARS) { res.status(413).json({ success: false, error: `Tệp quá lớn (tối đa ${MAX_GEDCOM_CHARS / 1_000_000} MB)` }); return }
  const dry = b.dry_run === true || b.dry_run === 1 || req.query.dry_run === '1'
  if (!withinLimit(`import:${v.userId}:${gid}`, 60 * 60_000, dry ? 120 : 20)) { res.status(429).json({ success: false, error: 'Bạn nhập quá nhiều lần. Vui lòng thử lại sau.' }); return }
  const familyId = typeof b.family_id === 'string' && b.family_id ? b.family_id : null
  if (familyId && !(await branchInGroup(gid, familyId))) { res.status(400).json({ success: false, error: 'Nhánh không thuộc dòng họ này' }); return }
  const build = kind === 'text' ? textBuilder(b.text) : gedcomBuilder(b.text)

  const summary = (c: Computed): { people: number; parents: number; unions: number } => ({ people: c.plan.persons.length, parents: c.plan.parents.length, unions: c.plan.unions.length })
  const view = (c: Computed): { issues: Issue[]; confirmations: Issue[]; summary: ReturnType<typeof summary> } => ({ issues: c.issues, confirmations: c.confirms, summary: summary(c) })

  if (dry) {
    const c = await compute(gid, build, familyId, defaultRun)
    res.json({ success: true, data: { ...view(c), applied: false, ok: !c.issues.some(i => i.level === 'error'), needs_confirmation: c.confirms.length > 0 } })
    return
  }
  const out = await withGroupLock(gid, async conn => {
    const c = await compute(gid, build, familyId, connRunner(conn))
    if (c.issues.some(i => i.level === 'error') || c.rowsCount === 0) return { code: 422, body: { success: false, error: 'Có lỗi — chưa lưu gì. Hãy sửa rồi thử lại.', data: { ...view(c), applied: false, ok: false } } }
    if (c.confirms.length && b.force !== true) return { code: 409, body: { success: false, error: c.confirms[0].message, data: { ...view(c), applied: false, ok: false, needs_confirmation: true } } }
    await applyPlan(conn as never, gid, v.userId, familyId, c)
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, null, v.userId, kind === 'text' ? 'person.import' : 'person.import.gedcom', JSON.stringify(summary(c))])
    return { code: 201, body: { success: true, data: { ...view(c), applied: true, ok: true } } }
  })
  res.status(out.code).json(out.body)
}

// POST /v1/family-groups/:gid/persons/import { text, family_id?, dry_run?, force? } — bảng dán
router.post('/:gid/persons/import', ...guard, async (req: Request, res: Response): Promise<void> => { await runImport(req, res, 'text') })
// POST /v1/family-groups/:gid/import/gedcom { text, family_id?, dry_run?, force? } — GEDCOM 5.5.1 (UTF-8)
router.post('/:gid/import/gedcom', ...guard, async (req: Request, res: Response): Promise<void> => { await runImport(req, res, 'gedcom') })

// ── Xuất ────────────────────────────────────────────────────────────────────────
type ExportRow = PersonRowDb
async function loadAll(gid: string): Promise<{ rows: ExportRow[]; parents: Array<{ child_id: string; parent_id: string; kind: string }>; unions: Array<{ id: string; person_a_id: string; person_b_id: string; started_at: string | null; ended_at: string | null; end_reason: string | null }> }> {
  const rows = await query<ExportRow>(`SELECT ${PERSON_COLUMNS} FROM persons p WHERE p.family_group_id=? AND p.deleted_at IS NULL ORDER BY p.id LIMIT ${MAX_GEDCOM_PERSONS}`, [gid])
  const ids = new Set(rows.map(r => r.id))
  const parents = (await query<{ child_id: string; parent_id: string; kind: string }>(
    `SELECT pp.child_id, pp.parent_id, pp.kind FROM person_parents pp INNER JOIN persons c ON c.id = pp.child_id WHERE c.family_group_id=?`, [gid])).filter(e => ids.has(e.child_id) && ids.has(e.parent_id))
  const unions = (await query<{ id: string; person_a_id: string; person_b_id: string; started_at: string | null; ended_at: string | null; end_reason: string | null }>(
    `SELECT u.id, u.person_a_id, u.person_b_id, DATE_FORMAT(u.started_at,'%Y-%m-%d') AS started_at, DATE_FORMAT(u.ended_at,'%Y-%m-%d') AS ended_at, u.end_reason
     FROM person_unions u INNER JOIN persons a ON a.id = u.person_a_id WHERE a.family_group_id=?`, [gid])).filter(u => ids.has(u.person_a_id) && ids.has(u.person_b_id))
  return { rows, parents, unions }
}

const partial = (d: string | null, precision: string): string | null => (!d || precision === 'unknown' ? null : precision === 'year' ? d.slice(0, 4) : precision === 'month' ? d.slice(0, 7) : d.slice(0, 10))
const lunarText = (d: number | null, m: number | null, leap: number): string | null => (d && m ? `${d}/${m}${leap ? ' nhuận' : ''}` : null)

// GET /v1/family-groups/:gid/export/gedcom — chỉ quản trị dòng họ (xuất đầy đủ, KHÔNG che)
router.get('/:gid/export/gedcom', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin) { res.status(403).json({ success: false, error: 'Chỉ quản trị dòng họ mới xuất GEDCOM' }); return }
  if (!withinLimit(`export:${v.userId}:${gid}`, 60 * 60_000, 20)) { res.status(429).json({ success: false, error: 'Bạn xuất quá nhiều lần. Vui lòng thử lại sau.' }); return }
  const group = await query<{ name: string }>('SELECT name FROM family_groups WHERE id=?', [gid])
  const { rows, parents, unions } = await loadAll(gid)
  const people: GPerson[] = rows.map(r => ({
    id: r.id, display_name: r.display_name, family_name: r.family_name, given_name: r.given_name, gender: r.gender,
    birth_date: partial(r.birth_date, r.birth_precision), death_date: partial(r.death_date, r.death_precision), is_deceased: !!r.is_deceased,
    birth_lunar: lunarText(r.birth_lunar_day, r.birth_lunar_month, r.birth_lunar_is_leap), death_lunar: lunarText(r.death_lunar_day, r.death_lunar_month, r.death_lunar_is_leap),
    burial_place: r.burial_place, bio: r.bio,
  }))
  const text = exportGedcom(people, parents, unions, { groupName: group[0]?.name ?? '', today: new Date().toISOString().slice(0, 10) })
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="gia-pha.ged"')
  res.send(text)
})

// GET /v1/family-groups/:gid/export/tree — dữ liệu để IN (mọi thành viên; đã che người sống theo quyền người xem)
router.get('/:gid/export/tree', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!withinLimit(`export-tree:${v.userId}:${gid}`, 60 * 60_000, 30)) { res.status(429).json({ success: false, error: 'Bạn xuất quá nhiều lần. Vui lòng thử lại sau.' }); return }
  const group = await query<{ name: string }>('SELECT name FROM family_groups WHERE id=?', [gid])
  const { rows, parents, unions } = await loadAll(gid)
  res.json({ success: true, data: { group_name: group[0]?.name ?? '', persons: rows.map(r => redactPerson(r, v)), parents, unions } })
})

function name(names: Map<string, string>, id: string): string { return names.get(id) ?? id }

// GET /v1/family-groups/:gid/tree/health — gợi ý rà soát: người chưa nối, cha mẹ nhỏ tuổi hơn con, nghi trùng tên (chỉ quản trị)
router.get('/:gid/tree/health', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin && ![...v.branchRoles.values()].includes('admin')) { res.status(403).json({ success: false, error: 'Chỉ quản trị mới xem được phần rà soát cây' }); return }
  const g: Graph = await loadGraphCached(gid)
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
