import 'express-async-errors'
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-memp-0001'
process.env.JWT_SECRET = SECRET
process.env.FAMILY_TREE_ENABLED = '1'

let roles: Record<string, string>               // `${fid}:${uid}` → 'admin' | 'member'
let familyGroup: Record<string, string>         // fid → gid
let memories: Array<{ id: string; family_id: string; created_by: string; scope: string; gid: string | null }>
let persons: Array<{ id: string; gid: string; deleted: boolean; name: string }>
let links: Array<{ memory_id: string; person_id: string }>
let calls: Array<{ sql: string; params: unknown[] }>
let server: Server; let base = ''
const sqlN = (s: string): string => s.replace(/\s+/g, ' ').trim()

function handler(rawSql: string, params: unknown[]): unknown[] {
  const sql = sqlN(rawSql)
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) { const r = roles[`${params[0]}:${params[1]}`]; return r ? [{ role: r }] : [] }
  if (/^SELECT family_group_id FROM families WHERE id=\?/.test(sql)) return familyGroup[String(params[0])] ? [{ family_group_id: familyGroup[String(params[0])] }] : []
  if (/^SELECT id FROM memories WHERE id=\? AND \(family_id=\? OR/.test(sql)) { const m = memories.find(x => x.id === params[0] && (x.family_id === params[1] || (x.scope === 'group' && x.gid === params[2]))); return m ? [{ id: m.id }] : [] }
  if (/^SELECT id, created_by FROM memories WHERE id=\? AND family_id=\?/.test(sql)) { const m = memories.find(x => x.id === params[0] && x.family_id === params[1]); return m ? [{ id: m.id, created_by: m.created_by }] : [] }
  if (/FROM memory_persons mp INNER JOIN persons p/.test(sql) && /WHERE mp\.memory_id=\?/.test(sql)) return links.filter(l => l.memory_id === params[0]).map(l => persons.find(p => p.id === l.person_id)).filter(p => p && !p.deleted).map(p => ({ id: p!.id, display_name: p!.name, avatar_url: null, is_deceased: 0 }))
  if (/^SELECT id FROM persons WHERE family_group_id=\? AND deleted_at IS NULL AND id IN/.test(sql)) return persons.filter(p => p.gid === params[0] && !p.deleted && params.slice(1).includes(p.id)).map(p => ({ id: p.id }))
  if (/^SELECT id FROM persons WHERE id=\? AND family_group_id=\? AND deleted_at IS NULL/.test(sql)) return persons.some(p => p.id === params[0] && p.gid === params[1] && !p.deleted) ? [{ id: params[0] }] : []
  if (/^DELETE FROM memory_persons WHERE memory_id=\?/.test(sql)) { links = links.filter(l => l.memory_id !== params[0]); return [] }
  if (/^INSERT INTO memory_persons/.test(sql)) { links.push({ memory_id: String(params[0]), person_id: String(params[1]) }); return [] }
  if (/FROM memory_persons mp INNER JOIN memories m/.test(sql)) return [{ id: 'm-visible' }]
  if (/FROM calendar_events e WHERE e\.person_id=\?/.test(sql)) return [{ id: 'e1', title: 'Giỗ' }]
  return []
}

before(async () => {
  calls = mockDb(handler).calls
  const router = fresh<{ default: express.Router }>('src/routes/memoryPersons').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json()); app.use('/v1/families', router)
  await new Promise<void>(r => { server = app.listen(0, '127.0.0.1', r) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/families`
})
after(() => { server.close() })
beforeEach(() => {
  calls.length = 0
  roles = { 'fA:u-creator': 'member', 'fA:u-admin': 'admin', 'fA:u-other': 'member', 'fB:u-b': 'admin' }
  familyGroup = { fA: 'gA', fB: 'gB' }
  memories = [{ id: 'm1', family_id: 'fA', created_by: 'u-creator', scope: 'family', gid: null }, { id: 'mB', family_id: 'fB', created_by: 'u-b', scope: 'family', gid: null }]
  persons = [{ id: 'pA1', gid: 'gA', deleted: false, name: 'Ông A' }, { id: 'pA2', gid: 'gA', deleted: false, name: 'Bà A' }, { id: 'pDel', gid: 'gA', deleted: true, name: 'Đã xoá' }, { id: 'pB1', gid: 'gB', deleted: false, name: 'Người họ B' }]
  links = []
})

function api(pth: string, uid: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, { method: opts.method ?? 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.3.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` }, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
    .then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const wrote = (re: RegExp): boolean => calls.some(c => re.test(sqlN(c.sql)))

test('PUT persons: người tạo gắn được; quản trị gia đình gắn được; thành viên khác 403', async () => {
  assert.equal((await api('/fA/memories/m1/persons', 'u-creator', { method: 'PUT', body: { person_ids: ['pA1', 'pA2'] } })).status, 200)
  assert.deepEqual(links.map(l => l.person_id).sort(), ['pA1', 'pA2'])
  assert.equal((await api('/fA/memories/m1/persons', 'u-admin', { method: 'PUT', body: { person_ids: ['pA1'] } })).status, 200)
  assert.deepEqual(links.map(l => l.person_id), ['pA1'], 'thay toàn bộ danh sách')
  assert.equal((await api('/fA/memories/m1/persons', 'u-other', { method: 'PUT', body: { person_ids: [] } })).status, 403)
  assert.deepEqual(links.map(l => l.person_id), ['pA1'])
})

test('A-vs-B: không gắn được người của dòng họ khác / người đã xoá; không đụng kỷ niệm gia đình khác', async () => {
  assert.equal((await api('/fA/memories/m1/persons', 'u-creator', { method: 'PUT', body: { person_ids: ['pB1'] } })).status, 400)
  assert.equal((await api('/fA/memories/m1/persons', 'u-creator', { method: 'PUT', body: { person_ids: ['pA1', 'pDel'] } })).status, 400)
  assert.equal((await api('/fA/memories/mB/persons', 'u-creator', { method: 'PUT', body: { person_ids: ['pA1'] } })).status, 404, 'kỷ niệm của gia đình B qua :fid của A')
  assert.equal((await api('/fA/memories/m1/persons', 'u-b', { method: 'PUT', body: { person_ids: ['pA1'] } })).status, 403, 'người gia đình B không thuộc A')
  assert.equal((await api('/fB/memories/m1/persons', 'u-b', { method: 'GET' })).status, 404)
  assert.ok(!wrote(/^INSERT INTO memory_persons/)); assert.equal(links.length, 0)
})

test('PUT persons: dữ liệu sai → 400 (không phải mảng, phần tử rỗng/sai kiểu, quá 20 người); trùng id được gộp', async () => {
  for (const bad of [undefined, 'pA1', [''], [1], Array.from({ length: 21 }, (_, i) => `p${i}`)]) {
    assert.equal((await api('/fA/memories/m1/persons', 'u-creator', { method: 'PUT', body: { person_ids: bad } })).status, 400, JSON.stringify(bad)?.slice(0, 30))
  }
  assert.equal((await api('/fA/memories/m1/persons', 'u-creator', { method: 'PUT', body: { person_ids: ['pA1', 'pA1'] } })).status, 200)
  assert.equal(links.length, 1)
})

test('GET persons của kỷ niệm: chỉ thông tin tối thiểu (tên/ảnh), bỏ người đã xoá, không lộ ngày sinh/tiểu sử', async () => {
  links = [{ memory_id: 'm1', person_id: 'pA1' }, { memory_id: 'm1', person_id: 'pDel' }]
  const r = await api('/fA/memories/m1/persons', 'u-other')
  assert.equal(r.status, 200); assert.deepEqual(r.json.data.people.map((p: any) => p.id), ['pA1'])
  assert.deepEqual(Object.keys(r.json.data.people[0]).sort(), ['avatar_url', 'display_name', 'id', 'is_deceased'])
})

test('hồ sơ người: kỷ niệm/sự kiện chỉ qua dòng họ của người xem; người dòng họ khác → 404; sự kiện riêng tư lọc theo người xem', async () => {
  assert.equal((await api('/fA/persons/pA1/memories', 'u-other')).status, 200)
  assert.equal((await api('/fA/persons/pB1/memories', 'u-other')).status, 404)
  assert.equal((await api('/fA/persons/pB1/events', 'u-other')).status, 404)
  assert.equal((await api('/fA/persons/pDel/events', 'u-other')).status, 404)
  assert.equal((await api('/fA/persons/pA1/memories', 'u-b')).status, 403)
  const ev = await api('/fA/persons/pA1/events', 'u-other')
  assert.equal(ev.status, 200)
  const q = calls.find(c => /FROM calendar_events e WHERE e\.person_id=\?/.test(sqlN(c.sql)))!
  assert.match(sqlN(q.sql), /\(e\.is_private=0 OR e\.created_by=\?\)/); assert.ok(q.params.includes('u-other'))
  const mq = calls.find(c => /FROM memory_persons mp INNER JOIN memories m/.test(sqlN(c.sql)))!
  assert.match(sqlN(mq.sql), /m\.family_id=\? OR \(m\.visibility_scope='group' AND m\.family_group_id=\?\)/)
})

test('cờ tắt → 404 cho mọi route; chưa đăng nhập → 401', async () => {
  process.env.FAMILY_TREE_ENABLED = '0'
  try {
    assert.equal((await api('/fA/memories/m1/persons', 'u-creator')).status, 404)
    assert.equal((await api('/fA/persons/pA1/events', 'u-creator')).status, 404)
  } finally { process.env.FAMILY_TREE_ENABLED = '1' }
  assert.equal((await fetch(`${base}/fA/memories/m1/persons`)).status, 401)
})
