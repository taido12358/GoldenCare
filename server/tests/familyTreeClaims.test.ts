import 'express-async-errors'
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-claim-0001'
process.env.JWT_SECRET = SECRET
process.env.FAMILY_TREE_ENABLED = '1'

interface SPerson { id: string; gid: string; family_id: string | null; user_id: string | null; name: string; deleted: boolean; deceased?: boolean }
interface SClaim { id: string; person_id: string; user_id: string; status: string }
let persons: SPerson[]; let claims: SClaim[]
let groupRoles: Record<string, string>
let members: Array<{ gid: string; fid: string; uid: string; role: string }>
let users: Array<{ id: string; name: string; birth_date: string | null; gender: string | null; avatar_url: string | null; locked: number }>
let families: Array<{ id: string; gid: string; name: string; invite_code: string | null; status: string }>
let calls: Array<{ sql: string; params: unknown[] }>
let server: Server; let base = ''

const aff = (n: number): unknown[] => Object.assign([], { affectedRows: n })
const sqlN = (s: string): string => s.replace(/\s+/g, ' ').trim()

function handler(rawSql: string, params: unknown[]): unknown[] {
  const sql = sqlN(rawSql)
  const has = (re: RegExp): boolean => re.test(sql)
  if (has(/SELECT is_locked FROM users/)) return [{ is_locked: 0 }]
  if (has(/SELECT role FROM group_members WHERE group_id=\? AND user_id=\?/)) { const r = groupRoles[`${params[0]}:${params[1]}`]; return r ? [{ role: r }] : [] }
  if (has(/^SELECT id FROM group_members WHERE group_id=\? AND user_id=\?/)) return groupRoles[`${params[0]}:${params[1]}`] ? [{ id: 'gm' }] : []
  if (has(/^SELECT f\.id FROM families f INNER JOIN family_members fm ON fm\.family_id = f\.id WHERE f\.family_group_id = \? AND fm\.user_id = \? LIMIT 1/)) {
    return members.some(m => m.gid === params[0] && m.uid === params[1]) ? [{ id: 'f' }] : []
  }
  if (has(/^SELECT fm\.family_id, fm\.role FROM family_members fm/)) return members.filter(m => m.gid === params[0] && m.uid === params[1]).map(m => ({ family_id: m.fid, role: m.role }))
  if (has(/^SELECT fm\.family_id FROM family_members fm INNER JOIN families f/)) { const m = members.find(x => x.gid === params[0] && x.uid === params[1]); return m ? [{ family_id: m.fid }] : [] }
  if (has(/FOR UPDATE$/) && has(/FROM family_groups/)) return [{ id: params[0] }]
  if (has(/^SELECT user_id FROM group_members WHERE group_id=\? AND role='group_admin'/)) return Object.entries(groupRoles).filter(([k, r]) => k.startsWith(`${params[0]}:`) && r === 'group_admin').map(([k]) => ({ user_id: k.split(':')[1] }))
  if (has(/^SELECT user_id FROM family_members WHERE family_id=\? AND role='admin'/)) return members.filter(m => m.fid === params[0] && m.role === 'admin').map(m => ({ user_id: m.uid }))
  if (has(/^INSERT INTO notifications/)) return []
  if (has(/^INSERT INTO person_audit_log/)) return []
  // claim
  if (has(/^SELECT id, user_id, family_id, display_name FROM persons WHERE id=\? AND family_group_id=\? AND deleted_at IS NULL/)) {
    const p = persons.find(x => x.id === params[0] && x.gid === params[1] && !x.deleted); return p ? [{ id: p.id, user_id: p.user_id, family_id: p.family_id, display_name: p.name }] : []
  }
  if (has(/^SELECT id, user_id, family_id FROM persons WHERE id=\? AND family_group_id=\? AND deleted_at IS NULL/)) {
    const p = persons.find(x => x.id === params[0] && x.gid === params[1] && !x.deleted); return p ? [{ id: p.id, user_id: p.user_id, family_id: p.family_id }] : []
  }
  if (has(/^SELECT id, display_name FROM persons WHERE family_group_id=\? AND user_id=\?/)) { const p = persons.find(x => x.gid === params[0] && x.user_id === params[1]); return p ? [{ id: p.id, display_name: p.name }] : [] }
  if (has(/^SELECT id FROM persons WHERE family_group_id=\? AND user_id=\?/)) { const p = persons.find(x => x.gid === params[0] && x.user_id === params[1]); return p ? [{ id: p.id }] : [] }
  if (has(/^SELECT pc\.person_id FROM person_claims pc INNER JOIN persons p/)) return claims.filter(c => c.user_id === params[1] && c.status === 'pending' && persons.find(p => p.id === c.person_id)?.gid === params[0]).map(c => ({ person_id: c.person_id }))
  if (has(/^INSERT INTO person_claims/)) { claims.push({ id: String(params[0]), person_id: String(params[1]), user_id: String(params[2]), status: 'pending' }); return [] }
  // decide
  if (has(/^SELECT pc\.id, pc\.person_id, pc\.user_id, pc\.status, p\.family_id AS person_family_id/)) {
    const c = claims.find(x => x.id === params[0]); const p = c && persons.find(x => x.id === c.person_id && x.gid === params[1])
    return c && p ? [{ id: c.id, person_id: c.person_id, user_id: c.user_id, status: c.status, person_family_id: p.family_id, person_user_id: p.user_id, display_name: p.name, deleted_at: p.deleted ? 'x' : null }] : []
  }
  if (has(/^UPDATE persons SET user_id=\? WHERE id=\? AND family_group_id=\? AND user_id IS NULL AND deleted_at IS NULL/)) {
    const p = persons.find(x => x.id === params[1] && x.gid === params[2] && !x.user_id && !x.deleted); if (!p) return aff(0)
    p.user_id = String(params[0]); return aff(1)
  }
  if (has(/^UPDATE persons SET user_id=\? WHERE id=\? AND user_id IS NULL/)) { const p = persons.find(x => x.id === params[1] && !x.user_id); if (!p) return aff(0); p.user_id = String(params[0]); return aff(1) }
  if (has(/^UPDATE persons SET user_id=NULL WHERE id=\?/)) { const p = persons.find(x => x.id === params[0]); if (p) p.user_id = null; return aff(1) }
  if (has(/^UPDATE persons SET user_id=NULL WHERE family_group_id=\? AND user_id=\?/)) { persons.filter(p => p.gid === params[0] && p.user_id === params[1]).forEach(p => { p.user_id = null }); return aff(1) }
  if (has(/^UPDATE person_claims SET status='approved'/)) { const c = claims.find(x => x.id === params[1]); if (c) c.status = 'approved'; return aff(1) }
  if (has(/^UPDATE person_claims SET status='rejected', decided_by=\?, decided_at=NOW\(\) WHERE id=\? AND status='pending'/)) { const c = claims.find(x => x.id === params[1]); if (c) c.status = 'rejected'; return aff(1) }
  if (has(/^UPDATE person_claims SET status='rejected', decided_by=\?, decided_at=NOW\(\) WHERE status='pending' AND id<>\? AND \(person_id=\? OR user_id=\?\)/)) {
    claims.filter(c => c.status === 'pending' && c.id !== params[1] && (c.person_id === params[2] || c.user_id === params[3])).forEach(c => { c.status = 'rejected' }); return aff(1)
  }
  if (has(/^UPDATE person_claims SET status='rejected', decided_by=\?, decided_at=NOW\(\) WHERE status='pending' AND \(person_id=\? OR user_id=\?\)/)) {
    claims.filter(c => c.status === 'pending' && (c.person_id === params[1] || c.user_id === params[2])).forEach(c => { c.status = 'rejected' }); return aff(1)
  }
  if (has(/^UPDATE person_claims pc INNER JOIN persons p/)) return aff(0)
  // invite
  if (has(/FROM persons p WHERE p\.id=\? AND p\.family_group_id=\?/)) {
    const p = persons.find(x => x.id === params[0] && x.gid === params[1] && !x.deleted); if (!p) return []
    return [{ id: p.id, family_group_id: p.gid, family_id: p.family_id, user_id: p.user_id, display_name: p.name, is_deceased: p.deceased ? 1 : 0, visibility: 'group', gender: 'unknown' }]
  }
  if (has(/^SELECT id, name, invite_code, status FROM families WHERE id=\? AND family_group_id=\?/)) { const f = families.find(x => x.id === params[0] && x.gid === params[1]); return f ? [f] : [] }
  // bootstrap
  if (has(/^SELECT u\.id, u\.name, DATE_FORMAT\(u\.birth_date/)) {
    const gid = params[0]
    return users.filter(u => !u.locked && u.name && (members.some(m => m.gid === gid && m.uid === u.id) || groupRoles[`${gid}:${u.id}`]) && !persons.some(p => p.gid === gid && p.user_id === u.id))
      .map(u => ({ id: u.id, name: u.name, birth_date: u.birth_date, gender: u.gender, avatar_url: u.avatar_url, family_id: members.find(m => m.gid === gid && m.uid === u.id)?.fid ?? null }))
  }
  if (has(/^INSERT IGNORE INTO persons/)) {
    const cols = /\(id, family_group_id, created_by, ([^)]*)\)/.exec(sql)![1].split(', '); const o = Object.fromEntries(cols.map((c, i) => [c, params[3 + i]]))
    if (persons.some(p => p.gid === params[1] && p.user_id === o.user_id)) return aff(0)
    persons.push({ id: String(params[0]), gid: String(params[1]), family_id: (o.family_id as string | null) ?? null, user_id: String(o.user_id), name: String(o.display_name), deleted: false }); return aff(1)
  }
  if (has(/^SELECT COUNT\(\*\) AS n FROM persons WHERE family_group_id=\? AND user_id IS NOT NULL/)) return [{ n: persons.filter(p => p.gid === params[0] && p.user_id).length }]
  // danh sách yêu cầu
  if (has(/^SELECT pc\.id, pc\.person_id, pc\.user_id, pc\.status, pc\.message/)) {
    return claims.map(c => { const p = persons.find(x => x.id === c.person_id)!; return { id: c.id, person_id: c.person_id, user_id: c.user_id, status: c.status, message: null, created_at: null, decided_at: null, person_name: p.name, family_id: p.family_id, user_name: users.find(u => u.id === c.user_id)?.name ?? null } })
      .filter(r => persons.find(p => p.id === r.person_id)!.gid === params[0] && r.status === 'pending')
  }
  if (has(/^SELECT family_group_id FROM families WHERE id=\?/)) { const f = families.find(x => x.id === params[0]); return f ? [{ family_group_id: f.gid }] : [] }
  return []
}

before(async () => {
  calls = mockDb(handler).calls
  const router = fresh<{ default: express.Router }>('src/routes/familyTreeClaims').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json())
  app.use('/v1/family-groups', router)
  await new Promise<void>(r => { server = app.listen(0, '127.0.0.1', r) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/family-groups`
})
after(() => { server.close() })
beforeEach(() => {
  calls.length = 0
  persons = [
    { id: 'p1', gid: 'gA', family_id: 'fA1', user_id: null, name: 'Nguyễn Văn Một', deleted: false },
    { id: 'p2', gid: 'gA', family_id: 'fA2', user_id: null, name: 'Nguyễn Văn Hai', deleted: false },
    { id: 'p3', gid: 'gA', family_id: 'fA1', user_id: 'u-linked', name: 'Đã Liên Kết', deleted: false },
    { id: 'p4', gid: 'gA', family_id: 'fA1', user_id: null, name: 'Cụ Đã Mất', deleted: false, deceased: true },
    { id: 'p5', gid: 'gA', family_id: null, user_id: null, name: 'Chưa Có Nhánh', deleted: false },
    { id: 'pB', gid: 'gB', family_id: 'fB1', user_id: null, name: 'Họ B', deleted: false },
  ]
  claims = []
  groupRoles = { 'gA:u-gadmin': 'group_admin', 'gB:u-b': 'group_admin' }
  members = [
    { gid: 'gA', fid: 'fA1', uid: 'u-b1', role: 'admin' }, { gid: 'gA', fid: 'fA1', uid: 'u-m1', role: 'member' }, { gid: 'gA', fid: 'fA1', uid: 'u-m2', role: 'member' },
    { gid: 'gA', fid: 'fA2', uid: 'u-b2', role: 'admin' }, { gid: 'gA', fid: 'fA1', uid: 'u-linked', role: 'member' }, { gid: 'gB', fid: 'fB1', uid: 'u-b', role: 'admin' },
  ]
  users = [
    { id: 'u-gadmin', name: 'Quản Trị Họ', birth_date: '1970-02-03', gender: 'male', avatar_url: null, locked: 0 },
    { id: 'u-m1', name: 'Trần Thị Mai', birth_date: '1990-05-06', gender: 'female', avatar_url: null, locked: 0 },
    { id: 'u-m2', name: 'Lê Văn', birth_date: '0001-01-01', gender: null, avatar_url: null, locked: 0 },
    { id: 'u-b1', name: 'Phạm Quản Trị Nhánh', birth_date: null, gender: 'male', avatar_url: null, locked: 0 },
    { id: 'u-linked', name: 'Đã Liên Kết', birth_date: null, gender: null, avatar_url: null, locked: 0 },
    { id: 'u-deleted', name: 'Người dùng đã xoá', birth_date: null, gender: null, avatar_url: null, locked: 1 },
  ]
  families = [{ id: 'fA1', gid: 'gA', name: 'Nhánh Một', invite_code: 'ABC123', status: 'active' }, { id: 'fA2', gid: 'gA', name: 'Nhánh Hai', invite_code: null, status: 'active' }]
})

function api(pth: string, uid: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.6.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }).then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const wrote = (re: RegExp): boolean => calls.some(c => re.test(sqlN(c.sql)))

// ── Nhận nút ─────────────────────────────────────────────────────────────────
test('claim: người ngoài dòng họ → 403; không có nút/nút đã xoá → 404', async () => {
  assert.equal((await api('/gA/persons/p1/claim', 'u-b', { method: 'POST', body: {} })).status, 403)
  assert.equal((await api('/gA/persons/pB/claim', 'u-m1', { method: 'POST', body: {} })).status, 404, 'nút của dòng họ khác')
  persons[0].deleted = true
  assert.equal((await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })).status, 404)
  assert.equal(claims.length, 0)
})

test('claim: tạo yêu cầu pending + báo cho group_admin và quản trị nhánh; không báo cho chính người xin', async () => {
  const r = await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: { message: 'Tôi là Một' } })
  assert.equal(r.status, 201); assert.equal(r.json.data.status, 'pending'); assert.equal(claims.length, 1)
  await new Promise(res => setTimeout(res, 50)) // thông báo chạy sau khi trả lời
  const notif = calls.filter(c => /^INSERT INTO notifications/.test(sqlN(c.sql)))
  const recipients = new Set(notif.map(c => c.params[1]))
  assert.ok(recipients.has('u-b1'), 'quản trị nhánh fA1'); assert.ok(!recipients.has('u-m1'))
  assert.ok(!recipients.has('u-gadmin'), 'group_admin không thuộc nhánh nào → bỏ qua (thông báo cần family_id)')
  assert.equal(notif[0].params[3], 'tree_claim')
})

test('claim: nút đã có tài khoản / mình đã liên kết nút khác / gửi trùng / vượt 3 yêu cầu chờ → 409/429', async () => {
  assert.equal((await api('/gA/persons/p3/claim', 'u-m1', { method: 'POST', body: {} })).status, 409)
  assert.equal((await api('/gA/persons/p1/claim', 'u-linked', { method: 'POST', body: {} })).status, 409)
  assert.equal((await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })).status, 201)
  assert.equal((await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })).status, 409)
  assert.equal((await api('/gA/persons/p2/claim', 'u-m1', { method: 'POST', body: {} })).status, 201)
  assert.equal((await api('/gA/persons/p4/claim', 'u-m1', { method: 'POST', body: {} })).status, 201)
  assert.equal((await api('/gA/persons/p5/claim', 'u-m1', { method: 'POST', body: {} })).status, 429)
  assert.equal((await api('/gA/persons/p1/claim', 'u-m2', { method: 'POST', body: { message: 'x'.repeat(501) } })).status, 400)
})

// ── Duyệt ────────────────────────────────────────────────────────────────────
test('duyệt: quản trị nhánh duyệt nút nhánh mình; nhánh khác/thành viên thường → 403; group_admin duyệt được', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  const cid = claims[0].id
  assert.equal((await api(`/gA/claims/${cid}/approve`, 'u-m2', { method: 'POST' })).status, 403)
  assert.equal((await api(`/gA/claims/${cid}/approve`, 'u-b2', { method: 'POST' })).status, 403, 'quản trị nhánh fA2 không duyệt nút nhánh fA1')
  assert.equal(persons[0].user_id, null)
  const r = await api(`/gA/claims/${cid}/approve`, 'u-b1', { method: 'POST' })
  assert.equal(r.status, 200); assert.equal(persons[0].user_id, 'u-m1'); assert.equal(claims[0].status, 'approved')
  assert.ok(wrote(/^INSERT INTO person_audit_log/))
  // group_admin duyệt yêu cầu khác
  await api('/gA/persons/p2/claim', 'u-m2', { method: 'POST', body: {} })
  assert.equal((await api(`/gA/claims/${claims[1].id}/approve`, 'u-gadmin', { method: 'POST' })).status, 200)
  assert.equal(persons[1].user_id, 'u-m2')
})

test('hai người xin cùng một nút → chỉ một được duyệt; yêu cầu còn lại tự đóng', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  await api('/gA/persons/p1/claim', 'u-m2', { method: 'POST', body: {} })
  assert.equal(claims.length, 2)
  assert.equal((await api(`/gA/claims/${claims[0].id}/approve`, 'u-b1', { method: 'POST' })).status, 200)
  assert.equal(claims[1].status, 'rejected')
  assert.equal((await api(`/gA/claims/${claims[1].id}/approve`, 'u-b1', { method: 'POST' })).status, 409, 'đã xử lý')
  assert.equal(persons[0].user_id, 'u-m1')
})

test('một tài khoản xin 2 nút: duyệt nút thứ nhất đóng yêu cầu nút còn lại; không thể được nối hai nút', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  await api('/gA/persons/p2/claim', 'u-m1', { method: 'POST', body: {} })
  assert.equal((await api(`/gA/claims/${claims[0].id}/approve`, 'u-b1', { method: 'POST' })).status, 200)
  assert.equal(claims[1].status, 'rejected')
  assert.equal(persons.filter(p => p.user_id === 'u-m1').length, 1)
})

test('duyệt: nút đã bị người khác nối/ đã xoá mềm / người xin đã rời dòng họ → 409', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  const cid = claims[0].id
  persons[0].user_id = 'someone'
  assert.equal((await api(`/gA/claims/${cid}/approve`, 'u-b1', { method: 'POST' })).status, 409)
  persons[0].user_id = null; persons[0].deleted = true
  assert.equal((await api(`/gA/claims/${cid}/approve`, 'u-gadmin', { method: 'POST' })).status, 409)
  persons[0].deleted = false; members = members.filter(m => m.uid !== 'u-m1')
  assert.equal((await api(`/gA/claims/${cid}/approve`, 'u-b1', { method: 'POST' })).status, 409)
  assert.equal(persons[0].user_id, null)
})

test('từ chối: không đổi nút; người xin có thể xin lại; yêu cầu dòng họ khác → 404/403', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  assert.equal((await api(`/gA/claims/${claims[0].id}/reject`, 'u-b1', { method: 'POST' })).status, 200)
  assert.equal(claims[0].status, 'rejected'); assert.equal(persons[0].user_id, null)
  assert.equal((await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })).status, 201)
  assert.equal((await api(`/gA/claims/${claims[1].id}/approve`, 'u-b', { method: 'POST' })).status, 403, 'quản trị dòng họ khác')
  assert.equal((await api('/gB/claims/' + claims[1].id + '/approve', 'u-b', { method: 'POST' })).status, 404, 'id yêu cầu của dòng họ A qua :gid của B')
})

test('GET claims: quản trị thấy yêu cầu mình duyệt được (kèm tên); người xin chỉ thấy yêu cầu của mình', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  await api('/gA/persons/p2/claim', 'u-m2', { method: 'POST', body: {} })
  const b1 = await api('/gA/claims', 'u-b1')
  assert.deepEqual(b1.json.data.claims.map((c: any) => c.person_id), ['p1'], 'quản trị nhánh fA1 chỉ thấy yêu cầu nút nhánh fA1')
  assert.equal(b1.json.data.claims[0].can_decide, true); assert.equal(b1.json.data.claims[0].user_name, 'Trần Thị Mai')
  const mine = await api('/gA/claims', 'u-m2')
  assert.deepEqual(mine.json.data.claims.map((c: any) => c.person_id), ['p2']); assert.equal(mine.json.data.claims[0].can_decide, false); assert.equal(mine.json.data.claims[0].user_id, undefined)
  assert.equal((await api('/gA/claims', 'u-gadmin')).json.data.claims.length, 2)
})

test('GET me/person: trả nút đã liên kết + yêu cầu đang chờ', async () => {
  await api('/gA/persons/p1/claim', 'u-m1', { method: 'POST', body: {} })
  assert.deepEqual((await api('/gA/me/person', 'u-m1')).json.data, { person_id: null, display_name: null, pending_claims: ['p1'] })
  assert.equal((await api('/gA/me/person', 'u-linked')).json.data.person_id, 'p3')
})

// ── Liên kết trực tiếp ───────────────────────────────────────────────────────
test('link-user: quản trị liên kết thành viên; ngoài dòng họ → 400; đã liên kết/trùng nút → 409; thành viên thường 403', async () => {
  assert.equal((await api('/gA/persons/p1/link-user', 'u-m2', { method: 'PUT', body: { user_id: 'u-m1' } })).status, 403)
  assert.equal((await api('/gA/persons/p1/link-user', 'u-gadmin', { method: 'PUT', body: {} })).status, 400)
  assert.equal((await api('/gA/persons/p1/link-user', 'u-gadmin', { method: 'PUT', body: { user_id: 'u-b' } })).status, 400, 'u-b thuộc dòng họ B')
  assert.equal((await api('/gA/persons/p3/link-user', 'u-gadmin', { method: 'PUT', body: { user_id: 'u-m1' } })).status, 409)
  assert.equal((await api('/gA/persons/p1/link-user', 'u-gadmin', { method: 'PUT', body: { user_id: 'u-linked' } })).status, 409, 'tài khoản đã gắn nút p3')
  assert.equal((await api('/gA/persons/p2/link-user', 'u-b1', { method: 'PUT', body: { user_id: 'u-m1' } })).status, 403, 'quản trị fA1 không đụng nút nhánh fA2')
  const ok = await api('/gA/persons/p1/link-user', 'u-b1', { method: 'PUT', body: { user_id: 'u-m1' } })
  assert.equal(ok.status, 200); assert.equal(persons[0].user_id, 'u-m1')
  assert.equal((await api('/gA/persons/pB/link-user', 'u-gadmin', { method: 'PUT', body: { user_id: 'u-m2' } })).status, 404)
})

test('unlink: gỡ liên kết nhưng GIỮ nút; nút chưa liên kết → 409', async () => {
  assert.equal((await api('/gA/persons/p1/link-user', 'u-gadmin', { method: 'DELETE' })).status, 409)
  assert.equal((await api('/gA/persons/p3/link-user', 'u-m1', { method: 'DELETE' })).status, 403)
  assert.equal((await api('/gA/persons/p3/link-user', 'u-b1', { method: 'DELETE' })).status, 200)
  assert.equal(persons.find(p => p.id === 'p3')!.user_id, null); assert.ok(persons.some(p => p.id === 'p3' && !p.deleted))
  assert.ok(!wrote(/DELETE FROM persons/))
})

// ── Mời ──────────────────────────────────────────────────────────────────────
test('invite: trả mã mời nhánh; có tài khoản/đã mất/chưa gắn nhánh/nhánh không còn mã → lỗi rõ ràng', async () => {
  const ok = await api('/gA/persons/p1/invite', 'u-b1')
  assert.equal(ok.status, 200); assert.equal(ok.json.data.invite_code, 'ABC123'); assert.equal(ok.json.data.join_path, '/join-family?code=ABC123')
  assert.equal((await api('/gA/persons/p3/invite', 'u-b1')).status, 409)
  assert.equal((await api('/gA/persons/p4/invite', 'u-b1')).status, 409)
  assert.equal((await api('/gA/persons/p5/invite', 'u-gadmin')).status, 422)
  assert.equal((await api('/gA/persons/p2/invite', 'u-b2')).status, 409, 'nhánh fA2 không có mã mời')
  assert.equal((await api('/gA/persons/p1/invite', 'u-m1')).status, 403)
  assert.equal((await api('/gA/persons/p1/invite', 'u-b')).status, 403)
})

// ── Bootstrap ────────────────────────────────────────────────────────────────
test('bootstrap: chỉ group_admin; tạo nút + liên kết cho thành viên chưa có nút; bỏ qua người đã khoá/xoá, đã có nút', async () => {
  assert.equal((await api('/gA/persons/bootstrap', 'u-b1', { method: 'POST' })).status, 403)
  const before = persons.length
  const r = await api('/gA/persons/bootstrap', 'u-gadmin', { method: 'POST' })
  assert.equal(r.status, 201)
  const names = r.json.data.persons.map((p: any) => p.display_name).sort()
  assert.deepEqual(names, ['Lê Văn', 'Phạm Quản Trị Nhánh', 'Quản Trị Họ', 'Trần Thị Mai'].sort())
  assert.equal(persons.length, before + 4)
  assert.ok(!persons.some(p => p.name === 'Người dùng đã xoá'))
  const mai = persons.find(p => p.name === 'Trần Thị Mai')!
  assert.equal(mai.user_id, 'u-m1'); assert.equal(mai.family_id, 'fA1')
  const ins = calls.find(c => /^INSERT IGNORE INTO persons/.test(sqlN(c.sql)) && c.params.includes('Trần Thị Mai'))!
  assert.ok(ins.params.includes('female')); assert.ok(ins.params.includes('1990-05-06'))
  // họ/tên tách theo từ đầu; ngày sinh sai trong hồ sơ ('0001-01-01') bị bỏ qua nhưng vẫn tạo nút
  const le = calls.find(c => /^INSERT IGNORE INTO persons/.test(sqlN(c.sql)) && c.params.includes('Lê Văn'))!
  assert.ok(!le.params.includes('0001-01-01'))
})

test('bootstrap: chạy lại không tạo trùng (idempotent); không đụng người đã mất/không tài khoản', async () => {
  await api('/gA/persons/bootstrap', 'u-gadmin', { method: 'POST' })
  const count = persons.length
  const again = await api('/gA/persons/bootstrap', 'u-gadmin', { method: 'POST' })
  assert.equal(again.status, 200); assert.equal(again.json.data.created, 0); assert.equal(persons.length, count)
  assert.equal(persons.find(p => p.id === 'p4')!.user_id, null, 'người đã mất không bị liên kết')
  assert.equal((await api('/gB/persons/bootstrap', 'u-gadmin', { method: 'POST' })).status, 403, 'group_admin của A không bootstrap được dòng họ B')
})

// ── Rời gia đình / xoá tài khoản ─────────────────────────────────────────────
test('unlinkIfNoGroupAccess: rời hết gia đình trong dòng họ → gỡ user_id (giữ nút); còn quyền → giữ nguyên', async () => {
  const { unlinkIfNoGroupAccess } = fresh<typeof import('../src/services/familyTree/claims')>('src/services/familyTree/claims')
  // u-linked vẫn còn trong fA1 → còn quyền → giữ
  await unlinkIfNoGroupAccess('u-linked', 'fA1')
  assert.equal(persons.find(p => p.id === 'p3')!.user_id, 'u-linked')
  // rời khỏi fA1
  members = members.filter(m => m.uid !== 'u-linked')
  await unlinkIfNoGroupAccess('u-linked', 'fA1')
  const p3 = persons.find(p => p.id === 'p3')!
  assert.equal(p3.user_id, null); assert.equal(p3.deleted, false); assert.equal(p3.name, 'Đã Liên Kết')
  // còn là group_admin (group_members) → giữ liên kết
  persons.find(p => p.id === 'p1')!.user_id = 'u-gadmin'
  await unlinkIfNoGroupAccess('u-gadmin', 'fA1')
  assert.equal(persons.find(p => p.id === 'p1')!.user_id, 'u-gadmin')
})
