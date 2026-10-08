import type { PoolConnection } from 'mysql2/promise'
import { pool, query, queryOne } from '../../config/db'
import { buildGraph, Graph, GNode, GParentEdge, GUnion, ParentKind } from './graph'
import { PERSON_COLUMNS, PersonRowDb } from './redact'
import { formatPartialDate } from './persons'

/** Truy cập DB dùng chung cho các route cây (người, đồ thị, nhật ký, giao dịch). */

export async function audit(gid: string, personId: string | null, actor: string, action: string, detail: unknown): Promise<void> {
  await query(
    'INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)',
    [gid, personId, actor, action, detail === undefined ? null : JSON.stringify(detail)],
  )
}

export async function getPerson(gid: string, pid: string, includeDeleted = false): Promise<PersonRowDb | null> {
  return queryOne<PersonRowDb>(
    `SELECT ${PERSON_COLUMNS} FROM persons p WHERE p.id=? AND p.family_group_id=?${includeDeleted ? '' : ' AND p.deleted_at IS NULL'}`,
    [pid, gid],
  )
}

/** Nhánh phải thuộc đúng dòng họ này (không cho gắn người vào nhánh của dòng họ khác). */
export async function branchInGroup(gid: string, familyId: string): Promise<boolean> {
  return !!(await queryOne('SELECT id FROM families WHERE id=? AND family_group_id=?', [familyId, gid]))
}

interface NodeRow { id: string; gender: string; family_id: string | null; birth_year: number | null; death_year: number | null; birth_date?: string | null; birth_precision?: string | null }

type Runner = <T>(sql: string, params: unknown[]) => Promise<T[]>
const defaultRunner: Runner = <T>(sql: string, params: unknown[]) => query<T>(sql, params)
/** Chạy truy vấn trên 1 kết nối giao dịch (để đọc đồ thị dưới khoá cùng lúc với ghi). */
export const connRunner = (conn: PoolConnection): Runner => async <T>(sql: string, params: unknown[]) =>
  (await conn.execute(sql, params as never))[0] as unknown as T[]

/** Cột client được phép ghi vào `persons` (user_id/created_by/deleted_at KHÔNG nằm trong đây). */
export const PERSON_WRITABLE = new Set([
  'family_id', 'family_name', 'given_name', 'display_name', 'alias_names', 'gender', 'avatar_url',
  'birth_date', 'birth_precision', 'birth_lunar_day', 'birth_lunar_month', 'birth_lunar_is_leap',
  'is_deceased', 'death_date', 'death_precision', 'death_lunar_day', 'death_lunar_month', 'death_lunar_is_leap',
  'burial_place', 'bio', 'visibility',
])

/**
 * Câu INSERT người mới. `opts.userId` chỉ dùng cho luồng tin cậy phía server (bootstrap từ thành viên) — KHÔNG bao giờ từ body client.
 * `opts.ignore`: INSERT IGNORE (bỏ qua khi đụng UNIQUE (dòng họ, user) — chạy lại bootstrap không tạo trùng).
 */
export function buildInsertPerson(id: string, gid: string, createdBy: string, columns: Record<string, string | number | null>, opts: { userId?: string; ignore?: boolean } = {}): { sql: string; params: unknown[] } {
  const cols = Object.keys(columns).filter(k => PERSON_WRITABLE.has(k))
  if (opts.userId) cols.push('user_id')
  const val = (k: string): string | number | null => (k === 'user_id' ? (opts.userId as string) : columns[k])
  return {
    sql: `INSERT ${opts.ignore ? 'IGNORE ' : ''}INTO persons (id, family_group_id, created_by, ${cols.join(', ')}) VALUES (?, ?, ?, ${cols.map(() => '?').join(', ')})`,
    params: [id, gid, createdBy, ...cols.map(val)],
  }
}

/** Giao dịch có khoá hàng dòng họ (tuần tự hoá mọi thay đổi cây/liên kết của cùng 1 dòng họ). */
export async function withGroupLock<T>(gid: string, fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  return withTx(async conn => {
    await conn.execute('SELECT id FROM family_groups WHERE id=? FOR UPDATE', [gid])
    return fn(conn)
  })
}

/** Nạp toàn bộ đồ thị của 1 dòng họ (3 truy vấn). Người xoá mềm bị loại → cạnh nối tới họ cũng bị loại. */
export async function loadGraph(gid: string, run: Runner = defaultRunner): Promise<Graph> {
  const q = run
  const [people, parents, unions] = await Promise.all([
    q<NodeRow>(
      `SELECT id, gender, family_id,
         IF(birth_precision='unknown', NULL, YEAR(birth_date)) AS birth_year, DATE_FORMAT(birth_date,'%Y-%m-%d') AS birth_date, birth_precision,
         IF(death_precision='unknown', NULL, YEAR(death_date)) AS death_year
       FROM persons WHERE family_group_id=? AND deleted_at IS NULL`, [gid]),
    q<{ child_id: string; parent_id: string; kind: ParentKind }>(
      `SELECT pp.child_id, pp.parent_id, pp.kind FROM person_parents pp
       INNER JOIN persons c ON c.id = pp.child_id WHERE c.family_group_id=?`, [gid]),
    q<{ id: string; person_a_id: string; person_b_id: string; kind: string; started_at: string | null; ended_at: string | null; end_reason: string | null }>(
      `SELECT /*+ JOIN_ORDER(a, u) */ u.id, u.person_a_id, u.person_b_id, u.kind, DATE_FORMAT(u.started_at,'%Y-%m-%d') AS started_at,
         DATE_FORMAT(u.ended_at,'%Y-%m-%d') AS ended_at, u.end_reason
       FROM person_unions u INNER JOIN persons a ON a.id = u.person_a_id WHERE a.family_group_id=?`, [gid]),
  ])
  const nodes: GNode[] = people.map(p => ({
    id: p.id, gender: p.gender, familyId: p.family_id,
    birthYear: p.birth_year === null ? null : Number(p.birth_year), deathYear: p.death_year === null ? null : Number(p.death_year),
    birthKey: formatPartialDate(p.birth_date, p.birth_precision),
  }))
  const edges: GParentEdge[] = parents.map(e => ({ childId: e.child_id, parentId: e.parent_id, kind: e.kind }))
  const us: GUnion[] = unions.map(u => ({ id: u.id, aId: u.person_a_id, bId: u.person_b_id, kind: u.kind, startedAt: u.started_at, endedAt: u.ended_at, endReason: u.end_reason }))
  return buildGraph(nodes, edges, us)
}

/** Chạy `fn` trong 1 giao dịch; lỗi giữa chừng → rollback (không để lại người mồ côi/cạnh dở dang). */
export async function withTx<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const r = await fn(conn)
    await conn.commit()
    return r
  } catch (err) {
    try { await conn.rollback() } catch { /* bỏ qua lỗi rollback */ }
    throw err
  } finally {
    conn.release()
  }
}

// ── Bộ nhớ đệm ngắn hạn cho đồ thị (đường ĐỌC) ─────────────────────────────────────────────────────────────────────
// Mỗi lần xem cây/hồ sơ/xưng hô đều cần đồ thị cả dòng họ (3 truy vấn). Dòng họ lớn mở cây liên tục không nên đè DB và tiến trình Node duy
// nhất: giữ đồ thị 5 giây theo dòng họ (cache cả Promise → nhiều request đồng thời chỉ tải MỘT lần). Mọi request GHI qua guard của cây
// đều xoá cache khi xong (treeWriteLimit) nên người vừa sửa luôn thấy kết quả mới; ghi ngoài guard (rời gia đình…) chậm tối đa 5 giây.
// Đồ thị trong cache chỉ được ĐỌC (không sửa tại chỗ). Test dưới `node --test` mặc định tắt cache (NODE_TEST_CONTEXT) để trạng thái giả không bị giữ.
const GRAPH_CACHE_MAX = 50
const graphCache = new Map<string, { at: number; graph: Promise<Graph> }>()
const graphTtl = (): number => Number(process.env.FAMILY_TREE_GRAPH_CACHE_MS ?? (process.env.NODE_TEST_CONTEXT ? '0' : '5000'))

export function loadGraphCached(gid: string): Promise<Graph> {
  const ttl = graphTtl()
  if (ttl <= 0) return loadGraph(gid)
  const now = Date.now()
  const hit = graphCache.get(gid)
  if (hit && now - hit.at < ttl) return hit.graph
  const graph = loadGraph(gid)
  graphCache.set(gid, { at: now, graph })
  graph.catch(() => { if (graphCache.get(gid)?.graph === graph) graphCache.delete(gid) })
  if (graphCache.size > GRAPH_CACHE_MAX) { const oldest = [...graphCache.entries()].sort((a, b) => a[1].at - b[1].at)[0]; if (oldest) graphCache.delete(oldest[0]) }
  return graph
}
export function invalidateGraph(gid: string): void { graphCache.delete(gid) }
export function resetGraphCache(): void { graphCache.clear() }
