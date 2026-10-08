/**
 * Đo hiệu năng API cây dòng họ trên MySQL THẬT (TASK-050). KHÔNG chạy trong `npm test`.
 *   DB_HOST=… DB_PORT=… DB_USER=… DB_PASSWORD=… JWT_SECRET=… FAMILY_TREE_ENABLED=1 npx ts-node --transpile-only tests/perf/treePerf.ts 500 2000 5000
 * Mỗi quy mô tạo một dòng họ riêng bằng INSERT lô, rồi đo các endpoint đọc (lạnh = lần đầu, ấm = bộ nhớ đệm) và in bảng số đo + EXPLAIN.
 * Lưu ý: nếu DB ở xa (SSH tunnel) thì mỗi lượt đi–về cộng thêm RTT — script in RTT để trừ ra khi so với ngân sách.
 */
import 'express-async-errors'
import express from 'express'
import jwt from 'jsonwebtoken'
import { v4 as uuid } from 'uuid'
import type { AddressInfo } from 'net'
import { query } from '../../src/config/db'
import personsRouter from '../../src/routes/familyTree'
import relRouter from '../../src/routes/familyTreeRelations'
import { buildLargeTree } from '../fixtures/familyTree'
import { resetGraphCache } from '../../src/services/familyTree/store'

const SECRET = process.env.JWT_SECRET as string
const sizes = process.argv.slice(2).map(Number).filter(Boolean)
const med = (a: number[]): number => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]

async function seedGroup(n: number): Promise<{ gid: string; uid: string; root: string; someId: string; otherId: string }> {
  const uid = uuid(); const gid = uuid(); const fid = uuid()
  await query('INSERT INTO users (id, phone, name, email) VALUES (?, ?, ?, ?)', [uid, `+8490${Math.floor(Math.random() * 1e7)}`, 'Perf', `${uid}@x.test`])
  await query("INSERT INTO family_groups (id, name, invite_code) VALUES (?, 'Perf', ?)", [gid, 'P' + Math.floor(Math.random() * 1e5)])
  await query('INSERT INTO families (id, name, invite_code, family_group_id, created_by) VALUES (?, ?, ?, ?, ?)', [fid, 'N', 'Q' + Math.floor(Math.random() * 1e6), gid, uid])
  await query("INSERT INTO group_members (id, group_id, user_id, role) VALUES (?, ?, ?, 'group_admin')", [uuid(), gid, uid])
  const t = buildLargeTree(n, 21)
  const ids = new Map(t.persons.map(p => [p.id, uuid()] as const))
  const chunk = <T,>(a: T[], k: number): T[][] => { const o: T[][] = []; for (let i = 0; i < a.length; i += k) o.push(a.slice(i, i + k)); return o }
  for (const c of chunk(t.persons, 200)) {
    await query(`INSERT INTO persons (id, family_group_id, family_id, family_name, given_name, display_name, gender, birth_date, birth_precision, is_deceased) VALUES ${c.map(() => '(?,?,?,?,?,?,?,?,?,?)').join(',')}`,
      c.flatMap(p => [ids.get(p.id), gid, fid, 'Nguyễn', `Văn ${p.id}`, p.name, p.gender, p.born ? `${p.born}-01-01` : null, p.born ? 'year' : 'unknown', p.died ? 1 : 0]))
  }
  for (const c of chunk(t.parents, 400)) await query(`INSERT INTO person_parents (child_id, parent_id, kind) VALUES ${c.map(() => '(?,?,?)').join(',')}`, c.flatMap(e => [ids.get(e.child), ids.get(e.parent), e.kind]))
  for (const c of chunk(t.unions, 400)) {
    await query(`INSERT INTO person_unions (id, person_a_id, person_b_id) VALUES ${c.map(() => '(?,?,?)').join(',')}`, c.flatMap(u => { const a = ids.get(u.a) as string; const b = ids.get(u.b) as string; return [uuid(), a < b ? a : b, a < b ? b : a] }))
  }
  return { gid, uid, root: ids.get('p1') as string, someId: ids.get(`p${Math.floor(n / 2)}`) as string, otherId: ids.get(`p${Math.floor(n / 3)}`) as string }
}

async function main(): Promise<void> {
  if (!sizes.length) { console.log('Cách dùng: treePerf.ts <n> [<n> …]'); process.exit(1) }
  const app = express(); app.set('trust proxy', 1); app.use(express.json())
  app.use('/v1/family-groups', personsRouter); app.use('/v1/family-groups', relRouter)
  app.use((err: Error, _q: express.Request, res: express.Response, _n: express.NextFunction) => { res.status(500).json({ error: err.message }) })
  const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/family-groups`

  // RTT tới DB (để trừ ra khi DB ở xa)
  const rtts: number[] = []
  for (let i = 0; i < 7; i++) { const t0 = performance.now(); await query('SELECT 1'); rtts.push(performance.now() - t0) }
  console.log(`RTT DB (trung vị): ${med(rtts).toFixed(1)} ms`)

  console.log('| Người | Endpoint | Lạnh (ms) | Ấm trung vị (ms) | Kích thước JSON (KB) | Ghi chú |\n|---|---|---|---|---|---|')
  for (const n of sizes) {
    const s = await seedGroup(n)
    const token = jwt.sign({ id: s.uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
    const get = async (p: string): Promise<{ ms: number; kb: number; j: any }> => {
      const t0 = performance.now(); const r = await fetch(base + p, { headers: { Authorization: `Bearer ${token}` } }); const text = await r.text(); const ms = performance.now() - t0
      if (r.status !== 200) throw new Error(`${p} → ${r.status} ${text.slice(0, 120)}`)
      return { ms, kb: text.length / 1024, j: JSON.parse(text) }
    }
    const cases: Array<[string, string]> = [
      ['GET /tree (mặc định, descendants depth 4)', `/${s.gid}/tree?direction=descendants&depth=4`],
      ['GET /tree (cả hai, root, depth 4)', `/${s.gid}/tree?root=${s.root}&direction=both&depth=4`],
      ['GET /tree (tập trung 1 người, depth 3)', `/${s.gid}/tree?root=${s.someId}&direction=both&depth=3`],
      ['GET /persons?search=', `/${s.gid}/persons?search=${encodeURIComponent('Người 15')}&limit=50`],
      ['GET /persons/:id/relatives', `/${s.gid}/persons/${s.someId}/relatives`],
      ['GET /tree/path', `/${s.gid}/tree/path?from=${s.someId}&to=${s.otherId}`],
      ['GET /persons/:id/relation-to/:id', `/${s.gid}/persons/${s.someId}/relation-to/${s.otherId}`],
    ]
    for (const [name, p] of cases) {
      resetGraphCache()
      const cold = await get(p)
      const warm: number[] = []
      for (let i = 0; i < 7; i++) warm.push((await get(p)).ms)
      const note = name.startsWith('GET /tree (') ? `${cold.j.data.persons.length} nút${cold.j.data.truncated ? ', truncated=true' : ''}` : ''
      console.log(`| ${n} | ${name} | ${cold.ms.toFixed(0)} | ${med(warm).toFixed(0)} | ${cold.kb.toFixed(0)} | ${note} |`)
    }
    // Thời gian từng truy vấn tải đồ thị (3 lần, trung vị) — chỉ rõ chi phí nằm ở DB hay ở xử lý
    {
      const t = async (sql: string): Promise<number> => { const xs: number[] = []; for (let i = 0; i < 3; i++) { const t0 = performance.now(); await query(sql, [s.gid]); xs.push(performance.now() - t0) } return med(xs) }
      const a = await t("SELECT id, gender, family_id, IF(birth_precision='unknown', NULL, YEAR(birth_date)) AS birth_year, DATE_FORMAT(birth_date,'%Y-%m-%d') AS birth_date, birth_precision, IF(death_precision='unknown', NULL, YEAR(death_date)) AS death_year FROM persons WHERE family_group_id=? AND deleted_at IS NULL")
      const b = await t('SELECT pp.child_id, pp.parent_id, pp.kind FROM person_parents pp INNER JOIN persons c ON c.id = pp.child_id WHERE c.family_group_id=?')
      const c = await t("SELECT /*+ JOIN_ORDER(a, u) */ u.id, u.person_a_id, u.person_b_id, u.kind, DATE_FORMAT(u.started_at,'%Y-%m-%d') AS started_at, DATE_FORMAT(u.ended_at,'%Y-%m-%d') AS ended_at, u.end_reason FROM person_unions u INNER JOIN persons a ON a.id = u.person_a_id WHERE a.family_group_id=?")
      console.log(`| ${n} | truy vấn tải đồ thị (persons / parents / unions) | ${a.toFixed(0)} / ${b.toFixed(0)} / ${c.toFixed(0)} |  |  | ${'chạy song song'} |`)
    }
    // EXPLAIN các truy vấn tải đồ thị
    if (n === sizes[sizes.length - 1]) {
      const ex = async (label: string, sql: string, params: unknown[]): Promise<void> => {
        const rows = await query<Record<string, unknown>>(`EXPLAIN ${sql}`, params)
        console.log(`EXPLAIN ${label}: ` + rows.map(r => `${r.table}[type=${r.type}, key=${r.key}, rows=${r.rows}]`).join(' ; '))
      }
      await ex('persons', 'SELECT id, gender, family_id FROM persons WHERE family_group_id=? AND deleted_at IS NULL', [s.gid])
      await ex('person_parents', 'SELECT pp.child_id, pp.parent_id, pp.kind FROM person_parents pp INNER JOIN persons c ON c.id = pp.child_id WHERE c.family_group_id=?', [s.gid])
      await ex('person_unions', 'SELECT /*+ JOIN_ORDER(a, u) */ u.id FROM person_unions u INNER JOIN persons a ON a.id = u.person_a_id WHERE a.family_group_id=?', [s.gid])
    }
  }
  server.close(); process.exit(0)
}
main().catch(e => { console.error('PERF ERROR', e); process.exit(1) })
