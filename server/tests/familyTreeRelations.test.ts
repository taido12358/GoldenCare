import 'express-async-errors'
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'
import { buildSampleTree } from './fixtures/familyTree'
import type { PersonRowDb } from '../src/services/familyTree/redact'

const SECRET = 'user-secret-user-secret-user-secret-rel-0001'
process.env.JWT_SECRET = SECRET
process.env.FAMILY_TREE_ENABLED = '1'

interface SP { id: string; gid: string; family_id: string | null; name: string; gender: string; born: number | null; died: number | null }
interface SE { child: string; parent: string; kind: string }
interface SU { id: string; a: string; b: string; kind: string; started: string | null; ended: string | null; reason: string | null }

let P: SP[]; let E: SE[]; let U: SU[]
let groupRoles: Record<string, string>
let branches: Array<{ gid: string; fid: string; uid: string; role: string }>
let calls: Array<{ sql: string; params: unknown[] }>
let rollbacks = 0
let failParentInsert = false
let server: Server; let base = ''

const BRANCH_OF: Record<string, string> = { ca: 'fA1', lan: 'fA1', duc: 'fA1', yen: 'fA1', hanh: 'fA1', long: 'fA1', an: 'fA1', binh: 'fA1', chau: 'fA1' }
function seed(): void {
  const t = buildSampleTree()
  P = t.persons.map(p => ({ id: p.id, gid: 'gA', family_id: BRANCH_OF[p.id] ?? 'fA2', name: p.name, gender: p.gender, born: p.born, died: p.died }))
  E = t.parents.map(e => ({ child: e.child, parent: e.parent, kind: e.kind }))
  U = t.unions.map((u, i) => ({ id: `un${i}`, a: u.a < u.b ? u.a : u.b, b: u.a < u.b ? u.b : u.a, kind: 'marriage', started: null, ended: null, reason: u.ended }))
  P.push({ id: 'pB1', gid: 'gB', family_id: 'fB1', name: 'Người họ B', gender: 'male', born: 1950, died: null })
}
function dbRow(p: SP): PersonRowDb {
  return {
    id: p.id, family_group_id: p.gid, family_id: p.family_id, user_id: null, family_name: '', given_name: '', display_name: p.name, alias_names: null,
    gender: p.gender, avatar_url: null, birth_date: p.born ? `${p.born}-04-05` : null, birth_precision: p.born ? 'day' : 'unknown',
    birth_lunar_day: 1, birth_lunar_month: 1, birth_lunar_is_leap: 0, is_deceased: p.died ? 1 : 0,
    death_date: p.died ? `${p.died}-01-01` : null, death_precision: p.died ? 'year' : 'unknown', death_lunar_day: null, death_lunar_month: null, death_lunar_is_leap: 0,
    burial_place: null, bio: 'riêng', visibility: 'group', created_at: null, updated_at: null, deleted_at: null,
  }
}

function handler(sql: string, params: unknown[]): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM group_members WHERE group_id=\? AND user_id=\?/.test(sql)) { const r = groupRoles[`${params[0]}:${params[1]}`]; return r ? [{ role: r }] : [] }
  if (/FROM families f\s+INNER JOIN family_members fm/.test(sql)) { const b = branches.find(x => x.gid === params[0] && x.uid === params[1]); return b ? [{ id: b.fid }] : [] }
  if (/SELECT fm\.family_id, fm\.role FROM family_members fm/.test(sql)) return branches.filter(x => x.gid === params[0] && x.uid === params[1]).map(x => ({ family_id: x.fid, role: x.role }))
  if (/SELECT id FROM families WHERE id=\? AND family_group_id=\?/.test(sql)) return branches.some(x => x.fid === params[0] && x.gid === params[1]) ? [{ id: params[0] }] : []
  if (/SELECT id FROM family_groups WHERE id=\? FOR UPDATE/.test(sql)) return [{ id: params[0] }]
  // loadGraph
  if (/FROM persons WHERE family_group_id=\? AND deleted_at IS NULL/.test(sql) && /birth_year/.test(sql)) {
    return P.filter(p => p.gid === params[0]).map(p => ({ id: p.id, gender: p.gender, family_id: p.family_id, birth_year: p.born, death_year: p.died, birth_date: p.born ? `${p.born}-01-01` : null, birth_precision: p.born ? 'year' : 'unknown' }))
  }
  if (/FROM person_parents pp/.test(sql)) { const ids = new Set(P.filter(p => p.gid === params[0]).map(p => p.id)); return E.filter(e => ids.has(e.child)).map(e => ({ child_id: e.child, parent_id: e.parent, kind: e.kind })) }
  if (/FROM person_unions u/.test(sql)) { const ids = new Set(P.filter(p => p.gid === params[0]).map(p => p.id)); return U.filter(u => ids.has(u.a)).map(u => ({ id: u.id, person_a_id: u.a, person_b_id: u.b, kind: u.kind, started_at: u.started, ended_at: u.ended, end_reason: u.reason })) }
  // tree rows / path names
  if (/FROM persons p WHERE p\.family_group_id=\? AND p\.deleted_at IS NULL AND p\.id IN/.test(sql)) { const ids = new Set(params.slice(1) as string[]); return P.filter(p => p.gid === params[0] && ids.has(p.id)).map(dbRow) }
  if (/SELECT id, display_name FROM persons WHERE family_group_id=\? AND id IN/.test(sql)) { const ids = new Set(params.slice(1) as string[]); return P.filter(p => p.gid === params[0] && ids.has(p.id)).map(p => ({ id: p.id, display_name: p.name })) }
  // ghi
  if (/^INSERT INTO persons/.test(sql)) {
    const cols = /\(id, family_group_id, created_by, ([^)]*)\)/.exec(sql)![1].split(', '); const o = Object.fromEntries(cols.map((c, i) => [c, params[3 + i]]))
    P.push({ id: String(params[0]), gid: String(params[1]), family_id: (o.family_id as string | null) ?? null, name: String(o.display_name), gender: (o.gender as string) ?? 'unknown', born: o.birth_date ? Number(String(o.birth_date).slice(0, 4)) : null, died: null })
    return []
  }
  if (/^INSERT INTO person_parents/.test(sql)) { if (failParentInsert) throw new Error('boom'); E.push({ child: String(params[0]), parent: String(params[1]), kind: String(params[2]) }); return [] }
  if (/^INSERT INTO person_unions/.test(sql)) { U.push({ id: String(params[0]), a: String(params[1]), b: String(params[2]), kind: String(params[3]), started: params[4] as string | null, ended: null, reason: null }); return [] }
  if (/^UPDATE person_parents SET kind=\?/.test(sql)) { const e = E.find(x => x.child === params[1] && x.parent === params[2]); if (e) e.kind = String(params[0]); return [] }
  if (/^SELECT id, family_id, user_id FROM persons WHERE id=\? AND family_group_id=\?/.test(sql)) { const p = P.find(x => x.id === params[0] && x.gid === params[1]); return p ? [{ id: p.id, family_id: p.family_id, user_id: null }] : [] }
  if (/FROM person_audit_log a LEFT JOIN users u/.test(sql)) return [{ action: 'person.update', created_at: null, actor_name: 'Quản trị' }]
  if (/^DELETE FROM person_parents/.test(sql)) { E = E.filter(e => !(e.child === params[0] && e.parent === params[1])); return [] }
  if (/^DELETE FROM person_unions/.test(sql)) { U = U.filter(u => u.id !== params[0]); return [] }
  return []
}

before(async () => {
  calls = mockDb(handler).calls
  const dbm = require('../src/config/db') as { pool: { getConnection: () => Promise<{ rollback: () => Promise<void> }> } }
  const orig = dbm.pool.getConnection
  let wrapped = false // mockDb trả cùng 1 đối tượng kết nối → chỉ bọc rollback một lần
  dbm.pool.getConnection = async () => { const c = await orig(); if (!wrapped) { wrapped = true; const rb = c.rollback; c.rollback = async () => { rollbacks++; return rb() } } return c }
  fresh('src/utils/uploadedFile')
  const router = fresh<{ default: express.Router }>('src/routes/familyTreeRelations').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json())
  app.use('/v1/family-groups', router)
  await new Promise<void>(r => { server = app.listen(0, '127.0.0.1', r) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/family-groups/gA`
})
after(() => { server.close() })
beforeEach(() => {
  calls.length = 0; rollbacks = 0; failParentInsert = false
  seed()
  groupRoles = { 'gA:u-gadmin': 'group_admin', 'gB:u-b': 'group_admin' }
  branches = [
    { gid: 'gA', fid: 'fA1', uid: 'u-b1', role: 'admin' }, { gid: 'gA', fid: 'fA1', uid: 'u-m', role: 'member' },
    { gid: 'gA', fid: 'fA2', uid: 'u-b2', role: 'admin' }, { gid: 'gB', fid: 'fB1', uid: 'u-b', role: 'admin' },
  ]
})

function api(pth: string, uid: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.8.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }).then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const wrote = (re: RegExp): boolean => calls.some(c => re.test(c.sql))
const edgeWrite = /^(INSERT INTO|DELETE FROM|UPDATE) (person_parents|person_unions|persons)/

// ── Cạnh cha/mẹ ─────────────────────────────────────────────────────────────
test('vòng lặp: nối hậu duệ làm cha/mẹ của tổ tiên bị chặn (kể cả force)', async () => {
  for (const force of [false, true]) {
    const r = await api('/persons/to/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'an', force } })
    assert.equal(r.status, 409); assert.equal(r.json.code, 'cycle'); assert.equal(r.json.needs_confirmation, false)
  }
  assert.ok(!wrote(edgeWrite))
})

test('3 cha/mẹ ruột bị chặn; thêm dạng con nuôi thì được', async () => {
  const bad = await api('/persons/an/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'ca' } })
  assert.equal(bad.status, 409); assert.equal(bad.json.code, 'too_many_parents')
  const ok = await api('/persons/an/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'ca', kind: 'adopted' } })
  assert.equal(ok.status, 201); assert.ok(E.some(e => e.child === 'an' && e.parent === 'ca' && e.kind === 'adopted'))
})

test('cha nhỏ tuổi hơn con → 409 needs_confirmation; force=true mới ghi', async () => {
  const first = await api('/persons/duc/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'minh', kind: 'adopted' } })
  assert.equal(first.status, 409); assert.equal(first.json.needs_confirmation, true); assert.equal(first.json.code, 'age_gap')
  assert.ok(!wrote(/^INSERT INTO person_parents/))
  const forced = await api('/persons/duc/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'minh', kind: 'adopted', force: true } })
  assert.equal(forced.status, 201); assert.ok(wrote(/^INSERT INTO person_parents/))
  assert.ok(wrote(/^INSERT INTO person_audit_log/))
})

test('/children là chiều ngược của /parents (cùng ràng buộc)', async () => {
  const r = await api('/persons/an/children', 'u-gadmin', { method: 'POST', body: { child_id: 'to' } })
  assert.equal(r.status, 409); assert.equal(r.json.code, 'cycle')
})

test('gỡ cạnh cha/mẹ không xoá người; cạnh không tồn tại → 404', async () => {
  assert.equal((await api('/persons/minh/parents/tu', 'u-gadmin', { method: 'DELETE' })).status, 200)
  assert.ok(!E.some(e => e.child === 'minh')); assert.ok(P.some(p => p.id === 'minh'))
  assert.ok(!wrote(/^DELETE FROM persons/))
  assert.equal((await api('/persons/minh/parents/tu', 'u-gadmin', { method: 'DELETE' })).status, 404)
})

// ── Vợ/chồng ────────────────────────────────────────────────────────────────
test('vợ/chồng: trùng và đảo thứ tự → 409; cặp hợp lệ được chuẩn hoá a<b; anh em ruột cần force', async () => {
  assert.equal((await api('/persons/lan/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'ca' } })).json.code, 'duplicate')
  assert.equal((await api('/persons/ca/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'lan' } })).status, 409)
  const r = await api('/persons/minh/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'chau', started_at: '2020-05-01' } })
  assert.equal(r.status, 201); assert.equal(r.json.data.person_a_id, 'chau'); assert.equal(r.json.data.person_b_id, 'minh')
  const sib = await api('/persons/ca/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'tu' } })
  assert.equal(sib.status, 409); assert.equal(sib.json.needs_confirmation, true)
  assert.equal((await api('/persons/ca/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'tu', force: true } })).status, 201)
})

test('vợ/chồng: ngày/loại sai → 400; sửa kết thúc ly hôn; ngày kết thúc trước ngày cưới → 400; xoá', async () => {
  assert.equal((await api('/persons/minh/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'chau', started_at: '2020' } })).status, 400)
  assert.equal((await api('/persons/minh/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'chau', kind: 'x' } })).status, 400)
  const id = (await api('/persons/minh/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'chau', started_at: '2020-05-01' } })).json.data.id as string
  assert.equal((await api(`/unions/${id}`, 'u-gadmin', { method: 'PATCH', body: { ended_at: '2019-01-01' } })).status, 400)
  assert.equal((await api(`/unions/${id}`, 'u-gadmin', { method: 'PATCH', body: { ended_at: '2022-01-01', end_reason: 'divorce' } })).status, 200)
  assert.ok(wrote(/^UPDATE person_unions SET ended_at=\?, end_reason=\? WHERE id=\?/))
  assert.equal((await api(`/unions/${id}`, 'u-gadmin', { method: 'PATCH', body: { end_reason: 'x' } })).status, 400)
  assert.equal((await api(`/unions/${id}`, 'u-gadmin', { method: 'DELETE' })).status, 200)
  assert.ok(!U.some(u => u.id === id))
  assert.equal((await api(`/unions/${id}`, 'u-gadmin', { method: 'DELETE' })).status, 404)
})

// ── Quyền ───────────────────────────────────────────────────────────────────
test('quyền: thành viên thường 403; quản trị nhánh chỉ nối cho người nhánh mình; vợ/chồng chỉ cần 1 trong 2 nhánh', async () => {
  assert.equal((await api('/persons/an/parents', 'u-m', { method: 'POST', body: { parent_id: 'ca', kind: 'adopted' } })).status, 403)
  assert.equal((await api('/persons/khoa/parents', 'u-b1', { method: 'POST', body: { parent_id: 'to', kind: 'adopted' } })).status, 403, 'Khoa thuộc nhánh fA2')
  assert.equal((await api('/persons/an/parents', 'u-b1', { method: 'POST', body: { parent_id: 'ba', kind: 'step' } })).status, 201, 'An thuộc fA1 (cha/mẹ ở nhánh khác vẫn được vì quyền theo người CON)')
  assert.equal((await api('/persons/minh/unions', 'u-b1', { method: 'POST', body: { partner_id: 'chau' } })).status, 201, 'Châu thuộc fA1')
  assert.equal((await api('/persons/minh/unions', 'u-b1', { method: 'POST', body: { partner_id: 'nam' } })).status, 403, 'cả Minh và Nam đều ngoài fA1')
})

test('A-vs-B: người dòng họ B bị chặn 403; id người của B qua :gid của A → 404', async () => {
  assert.equal((await api('/persons/an/parents', 'u-b', { method: 'POST', body: { parent_id: 'ca', kind: 'adopted' } })).status, 403)
  assert.equal((await api('/tree', 'u-b')).status, 403)
  assert.equal((await api('/persons/an/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'pB1', kind: 'adopted' } })).status, 404)
  assert.equal((await api('/persons/pB1/unions', 'u-gadmin', { method: 'POST', body: { partner_id: 'an' } })).status, 404)
  assert.equal((await api('/tree?root=pB1', 'u-gadmin')).status, 404)
  assert.ok(!wrote(edgeWrite))
})

// ── Lối tắt ─────────────────────────────────────────────────────────────────
test('add-child: tạo người + cạnh trong MỘT giao dịch; nhánh mặc định theo cha/mẹ', async () => {
  const r = await api('/persons/duc/add-child', 'u-b1', { method: 'POST', body: { person: { family_name: 'Nguyễn', given_name: 'Mới', gender: 'male', birth_date: '2010' } } })
  assert.equal(r.status, 201)
  const id = r.json.data.id as string
  assert.equal(r.json.data.family_id, 'fA1')
  assert.ok(P.some(p => p.id === id && p.name === 'Nguyễn Mới')); assert.ok(E.some(e => e.child === id && e.parent === 'duc'))
  assert.equal(rollbacks, 0)
})

test('add-child lỗi giữa chừng → rollback, không để lại người mồ côi', async () => {
  failParentInsert = true
  const before = P.length
  const r = await api('/persons/duc/add-child', 'u-b1', { method: 'POST', body: { person: { given_name: 'Lỗi' } } })
  assert.equal(r.status, 500)
  assert.equal(rollbacks, 1)
  // mock không hoàn tác dữ liệu thật; điều cần chứng minh là rollback được gọi trước khi giải phóng kết nối.
  assert.equal(before + 1, P.length)
})

test('add-sibling: sao chép cha mẹ; không có cha mẹ → 422', async () => {
  const r = await api('/persons/duc/add-sibling', 'u-b1', { method: 'POST', body: { person: { given_name: 'Em' } } })
  assert.equal(r.status, 201)
  const id = r.json.data.id as string
  assert.deepEqual(E.filter(e => e.child === id).map(e => e.parent).sort(), ['ca', 'lan'])
  const none = await api('/persons/to/add-sibling', 'u-gadmin', { method: 'POST', body: { person: { given_name: 'Em' } } })
  assert.equal(none.status, 422)
})

test('add-parent / add-spouse: kiểm tra ràng buộc dùng cả người mới (cha 3 → chặn; vợ/chồng tạo cặp)', async () => {
  const okP = await api('/persons/minh/add-parent', 'u-gadmin', { method: 'POST', body: { person: { given_name: 'Cha nuôi', gender: 'male', birth_date: '1960' }, kind: 'adopted' } })
  assert.equal(okP.status, 201)
  const tooMany = await api('/persons/an/add-parent', 'u-gadmin', { method: 'POST', body: { person: { given_name: 'Ba' } } })
  assert.equal(tooMany.status, 409); assert.equal(tooMany.json.code, 'too_many_parents')
  const young = await api('/persons/an/add-parent', 'u-gadmin', { method: 'POST', body: { person: { given_name: 'Trẻ', birth_date: '2000' }, kind: 'adopted' } })
  assert.equal(young.status, 409); assert.equal(young.json.needs_confirmation, true)
  const sp = await api('/persons/binh/add-spouse', 'u-b1', { method: 'POST', body: { person: { given_name: 'Chồng', gender: 'male' }, started_at: '2030-01-01' } })
  assert.equal(sp.status, 400, 'ngày kết hôn ở tương lai xa không hợp lệ (quá năm hiện tại + 1)')
  const sp2 = await api('/persons/binh/add-spouse', 'u-b1', { method: 'POST', body: { person: { given_name: 'Chồng', gender: 'male' } } })
  assert.equal(sp2.status, 201); assert.ok(U.some(u => u.a === 'binh' || u.b === 'binh'))
})

test('add-*: thiếu person/tên → 400; nhánh lạ → 400; ngoài quyền nhánh đích → 403; không ghi gì', async () => {
  assert.equal((await api('/persons/duc/add-child', 'u-b1', { method: 'POST', body: {} })).status, 400)
  assert.equal((await api('/persons/duc/add-child', 'u-b1', { method: 'POST', body: { person: {} } })).status, 400)
  assert.equal((await api('/persons/duc/add-child', 'u-gadmin', { method: 'POST', body: { person: { given_name: 'X', family_id: 'fB1' } } })).status, 400)
  assert.equal((await api('/persons/duc/add-child', 'u-b1', { method: 'POST', body: { person: { given_name: 'X', family_id: 'fA2' } } })).status, 403)
  assert.ok(!wrote(edgeWrite))
})

// ── Dữ liệu cây ─────────────────────────────────────────────────────────────
test('GET /tree: hậu duệ của Cả depth=1 — đúng nút/cạnh, có đời, expandable, che dữ liệu người sống ngoài nhánh', async () => {
  const r = await api('/tree?root=ca&direction=descendants&depth=1', 'u-b2')
  assert.equal(r.status, 200)
  const d = r.json.data
  assert.deepEqual(d.persons.map((p: any) => p.id).sort(), ['ca', 'duc', 'hanh', 'lan', 'long', 'yen'])
  assert.equal(d.root_id, 'ca'); assert.equal(d.total_persons, 22)
  assert.deepEqual(d.expandable.sort(), ['duc', 'hanh'])
  assert.ok(d.parents.every((e: any) => ['ca', 'lan'].includes(e.parent_id)))
  assert.equal(d.parents.length, 4); assert.equal(d.unions.length, 3)
  const duc = d.persons.find((p: any) => p.id === 'duc')
  assert.equal(duc.generation, 2)
  assert.equal(duc.birth_date, '1975', 'u-b2 thuộc nhánh khác nhánh của Đức → chỉ thấy năm')
  const own = await api('/tree?root=ca&direction=descendants&depth=1', 'u-b1')
  assert.equal(own.json.data.persons.find((p: any) => p.id === 'duc').birth_date, '1975-04-05')
  assert.ok(!JSON.stringify(d).includes('pB1'), 'không lẫn người dòng họ khác')
})

test('GET /tree: không root → gốc mặc định; direction/depth sai xử lý an toàn; nhóm rỗng', async () => {
  const def = await api('/tree', 'u-m')
  assert.equal(def.json.data.root_id, 'to')
  assert.equal((await api('/tree?direction=sideways', 'u-m')).status, 400)
  assert.equal((await api('/tree?depth=999&root=an&direction=ancestors', 'u-m')).status, 200)
  P = P.filter(p => p.gid !== 'gA')
  const empty = await api('/tree', 'u-gadmin')
  assert.equal(empty.json.data.root_id, null); assert.deepEqual(empty.json.data.persons, [])
})

test('GET /tree/path: đường nối + tên; không nối được → connected=false; thiếu tham số → 400', async () => {
  const r = await api('/tree/path?from=an&to=chau', 'u-m')
  assert.deepEqual(r.json.data.path.map((s: any) => s.id), ['an', 'duc', 'ca', 'hanh', 'chau'])
  assert.equal(r.json.data.path[0].display_name, 'Nguyễn Văn An')
  P.push({ id: 'lone', gid: 'gA', family_id: null, name: 'Lẻ loi', gender: 'male', born: null, died: null })
  assert.equal((await api('/tree/path?from=an&to=lone', 'u-m')).json.data.connected, false)
  assert.equal((await api('/tree/path?from=an', 'u-m')).status, 400)
  assert.equal((await api('/tree/path?from=an&to=pB1', 'u-m')).status, 404)
})

// ── Xưng hô ─────────────────────────────────────────────────────────────────
test('GET /relation-to: hai chiều + tên; order=age; không tìm thấy → 404; người dòng họ khác → 403/404', async () => {
  const r = await api('/persons/an/relation-to/ba', 'u-m')
  assert.equal(r.status, 200)
  assert.equal(r.json.data.a_calls_b.term, 'ông chú'); assert.equal(r.json.data.b_calls_a.term, 'cháu')
  assert.equal(r.json.data.a.display_name, 'Nguyễn Văn An'); assert.equal(r.json.data.order, 'rank')
  const cousin = await api('/persons/chau/relation-to/binh', 'u-m')
  assert.equal(cousin.json.data.a_calls_b.term, 'chị họ')
  assert.equal((await api('/persons/chau/relation-to/binh?order=age', 'u-m')).json.data.a_calls_b.term, 'em họ')
  assert.equal((await api('/persons/an/relation-to/pB1', 'u-m')).status, 404)
  assert.equal((await api('/persons/an/relation-to/ba', 'u-b')).status, 403)
})

test('GET /relation-to: thiếu giới tính → status insufficient (HTTP 200), không đoán', async () => {
  P.find(p => p.id === 'duc')!.gender = 'unknown'
  const r = await api('/persons/an/relation-to/duc', 'u-m')
  assert.equal(r.status, 200); assert.equal(r.json.data.a_calls_b.status, 'insufficient'); assert.equal(r.json.data.a_calls_b.term, null)
  assert.deepEqual(r.json.data.a_calls_b.missing, ['gender:duc'])
})

// ── Hồ sơ: đổi loại quan hệ, người thân, nhật ký ───────────────────────────────
test('PATCH parents/:id đổi loại: ruột → nuôi ok; thành ruột khi đã đủ 2 ruột bị chặn; quyền theo nhánh người con', async () => {
  assert.equal((await api('/persons/an/parents/duc', 'u-gadmin', { method: 'PATCH', body: { kind: 'adopted' } })).status, 200)
  assert.equal(E.find(e => e.child === 'an' && e.parent === 'duc')!.kind, 'adopted')
  assert.equal((await api('/persons/an/parents/duc', 'u-gadmin', { method: 'PATCH', body: { kind: 'biological' } })).status, 200, 'còn 1 ruột (Yến) → được')
  await api('/persons/an/parents', 'u-gadmin', { method: 'POST', body: { parent_id: 'ca', kind: 'adopted' } })
  assert.equal((await api('/persons/an/parents/ca', 'u-gadmin', { method: 'PATCH', body: { kind: 'biological' } })).status, 409)
  assert.equal((await api('/persons/an/parents/duc', 'u-gadmin', { method: 'PATCH', body: { kind: 'x' } })).status, 400)
  assert.equal((await api('/persons/an/parents/duc', 'u-m', { method: 'PATCH', body: { kind: 'step' } })).status, 403)
  assert.equal((await api('/persons/khoa/parents/ba', 'u-b1', { method: 'PATCH', body: { kind: 'step' } })).status, 403, 'Khoa ở nhánh fA2')
  assert.equal((await api('/persons/an/parents/to', 'u-gadmin', { method: 'PATCH', body: { kind: 'step' } })).status, 404)
})

test('GET relatives: cha mẹ, vợ/chồng, con, anh chị em (cùng cha khác mẹ = half); người dòng họ khác → 404/403', async () => {
  const r = await api('/persons/khoa/relatives', 'u-m')
  assert.equal(r.status, 200)
  assert.deepEqual(r.json.data.parents.map((x: any) => x.person.id).sort(), ['ba', 'mai'])
  const sib = r.json.data.siblings.find((x: any) => x.person.id === 'linh')
  assert.ok(sib && sib.half === true, 'Linh là em cùng cha khác mẹ')
  const ba = await api('/persons/ba/relatives', 'u-m')
  assert.deepEqual(ba.json.data.spouses.map((x: any) => x.person.id).sort(), ['mai', 'nga'])
  assert.equal(ba.json.data.spouses.find((x: any) => x.person.id === 'mai').union.end_reason, 'divorce')
  assert.deepEqual(ba.json.data.children.map((x: any) => x.person.id).sort(), ['khoa', 'linh'])
  const duc = await api('/persons/duc/relatives', 'u-m')
  assert.equal(duc.json.data.siblings.find((x: any) => x.person.id === 'hanh').half, false)
  assert.equal((await api('/persons/pB1/relatives', 'u-m')).status, 404)
  assert.equal((await api('/persons/an/relatives', 'u-b')).status, 403)
})

test('GET history: quản trị nhánh xem được; thành viên thường 403; người không tồn tại 404', async () => {
  assert.equal((await api('/persons/an/history', 'u-b1')).json.data.history[0].action, 'person.update')
  assert.equal((await api('/persons/an/history', 'u-m')).status, 403)
  assert.equal((await api('/persons/pB1/history', 'u-gadmin')).status, 404)
})

test('GET /tree không root + direction=descendants → cây nhiều gốc (root_ids), gồm cả người chưa nối', async () => {
  P.push({ id: 'lone', gid: 'gA', family_id: null, name: 'Chưa nối', gender: 'male', born: 1999, died: null })
  const r = await api('/tree?direction=descendants&depth=6', 'u-m')
  assert.equal(r.status, 200)
  assert.deepEqual(r.json.data.root_ids, ['to', 'lone']); assert.equal(r.json.data.root_id, 'to')
  assert.ok(r.json.data.persons.some((p: any) => p.id === 'lone') && r.json.data.persons.some((p: any) => p.id === 'an'))
  const both = await api('/tree?direction=both', 'u-m')
  assert.deepEqual(both.json.data.root_ids, ['to'], 'both/ancestors vẫn một gốc')
})

test('riêng tư ở MỌI đầu ra: relatives/tree/path không lộ ngày sinh đầy đủ + tiểu sử của người sống cho người ngoài nhánh; người cùng nhánh thấy đủ', async () => {
  const other = await api('/persons/duc/relatives', 'u-b2') // u-b2 là quản trị nhánh fA2, KHÔNG thuộc fA1 của Đức
  const all = [...other.json.data.parents, ...other.json.data.spouses, ...other.json.data.children, ...other.json.data.siblings].map((x: any) => x.person)
  assert.ok(all.length > 0)
  for (const p of all.filter((x: any) => !x.is_deceased && x.family_id === 'fA1')) {
    assert.match(p.birth_date, /^\d{4}$/, `${p.display_name}: chỉ còn năm`); assert.equal(p.bio, null); assert.equal(p.redacted, true); assert.equal(p.user_id, undefined)
  }
  const own = await api('/persons/duc/relatives', 'u-b1') // quản trị fA1
  const mine = [...own.json.data.parents, ...own.json.data.children].map((x: any) => x.person).filter((p: any) => p.family_id === 'fA1' && !p.is_deceased)
  assert.ok(mine.some((p: any) => /^\d{4}-\d{2}-\d{2}$/.test(p.birth_date)), 'cùng nhánh thấy ngày sinh đầy đủ')
  const tree = await api('/tree?root=duc&direction=both&depth=2', 'u-b2')
  assert.ok(tree.json.data.persons.filter((p: any) => !p.is_deceased && p.family_id === 'fA1').every((p: any) => /^\d{4}$/.test(p.birth_date) && p.bio === null))
  assert.ok(!JSON.stringify(tree.json).includes('"user_id"'), 'không lộ user_id')
})
