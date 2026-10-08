import 'express-async-errors'
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

// access.ts nạp config/db — phải nạp SAU mockDb (xem before()), nên dùng require lười
const resetTreeLimits = (): void => (require('../src/services/familyTree/access') as typeof import('../src/services/familyTree/access')).resetTreeLimits()
const SECRET = 'user-secret-user-secret-user-secret-imp-0001'
process.env.JWT_SECRET = SECRET
process.env.FAMILY_TREE_ENABLED = '1'

interface SP { id: string; gid: string; name: string; gender: string; born: number | null }
let P: SP[]; let E: Array<{ child: string; parent: string }>; let U: Array<{ a: string; b: string }>
let groupRoles: Record<string, string>
let members: Array<{ gid: string; fid: string; uid: string; role: string }>
let branchesOfGroup: Array<{ fid: string; gid: string }>
let calls: Array<{ sql: string; params: unknown[] }>
let rollbacks = 0; let failInsertAt = -1; let inserts = 0
let server: Server; let base = ''
const sqlN = (s: string): string => s.replace(/\s+/g, ' ').trim()

function handler(rawSql: string, params: unknown[]): unknown[] {
  const sql = sqlN(rawSql)
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM group_members WHERE group_id=\? AND user_id=\?/.test(sql)) { const r = groupRoles[`${params[0]}:${params[1]}`]; return r ? [{ role: r }] : [] }
  if (/FROM families f INNER JOIN family_members fm ON fm\.family_id = f\.id WHERE f\.family_group_id = \? AND fm\.user_id = \? LIMIT 1/.test(sql)) return members.some(m => m.gid === params[0] && m.uid === params[1]) ? [{ id: 'f' }] : []
  if (/^SELECT fm\.family_id, fm\.role FROM family_members fm/.test(sql)) return members.filter(m => m.gid === params[0] && m.uid === params[1]).map(m => ({ family_id: m.fid, role: m.role }))
  if (/^SELECT id FROM families WHERE id=\? AND family_group_id=\?/.test(sql)) return branchesOfGroup.some(b => b.fid === params[0] && b.gid === params[1]) ? [{ id: params[0] }] : []
  if (/FOR UPDATE$/.test(sql)) return [{ id: params[0] }]
  if (/^SELECT id, display_name, gender, IF\(birth_precision='unknown'/.test(sql)) return P.filter(p => p.gid === params[0]).map(p => ({ id: p.id, display_name: p.name, gender: p.gender, birth_year: p.born }))
  if (/^SELECT id, display_name, IF\(birth_precision='unknown'/.test(sql)) return P.filter(p => p.gid === params[0]).map(p => ({ id: p.id, display_name: p.name, by: p.born }))
  if (/FROM persons WHERE family_group_id=\? AND deleted_at IS NULL/.test(sql) && /birth_year/.test(sql)) return P.filter(p => p.gid === params[0]).map(p => ({ id: p.id, gender: p.gender, family_id: null, birth_year: p.born, death_year: null, birth_date: p.born ? `${p.born}-01-01` : null, birth_precision: p.born ? 'year' : 'unknown' }))
  if (/FROM person_parents pp/.test(sql)) return E.map(e => ({ child_id: e.child, parent_id: e.parent, kind: 'biological' }))
  if (/FROM person_unions u/.test(sql)) return U.map((u, i) => ({ id: `u${i}`, person_a_id: u.a, person_b_id: u.b, kind: 'marriage', started_at: null, ended_at: null, end_reason: null }))
  if (/^SELECT name FROM family_groups WHERE id=\?/.test(sql)) return [{ name: 'Họ Nguyễn' }]
  if (/FROM persons p WHERE p\.family_group_id=\? AND p\.deleted_at IS NULL ORDER BY p\.id/.test(sql)) return P.filter(p => p.gid === params[0]).map(p => ({
    id: p.id, family_group_id: p.gid, family_id: 'fA1', user_id: null, family_name: p.name.split(' ')[0], given_name: p.name.split(' ').slice(1).join(' '), display_name: p.name, alias_names: null, gender: p.gender, avatar_url: null,
    birth_date: p.born ? `${p.born}-04-05` : null, birth_precision: p.born ? 'day' : 'unknown', birth_lunar_day: 1, birth_lunar_month: 1, birth_lunar_is_leap: 0, is_deceased: p.name.startsWith('Cụ') ? 1 : 0,
    death_date: null, death_precision: 'unknown', death_lunar_day: null, death_lunar_month: null, death_lunar_is_leap: 0, burial_place: null, bio: 'riêng tư', visibility: 'group', deleted_at: null }))
  if (/^SELECT id, display_name FROM persons WHERE family_group_id=\? AND id IN/.test(sql)) return P.filter(p => p.gid === params[0] && params.slice(1).includes(p.id)).map(p => ({ id: p.id, display_name: p.name }))
  if (/^INSERT INTO persons/.test(sql)) {
    if (failInsertAt >= 0 && inserts++ === failInsertAt) throw new Error('boom')
    const cols = /\(id, family_group_id, created_by, ([^)]*)\)/.exec(sql)![1].split(', ')
    const w = 3 + cols.length
    for (let i = 0; i < params.length; i += w) {
      const o = Object.fromEntries(cols.map((c, k) => [c, params[i + 3 + k]]))
      P.push({ id: String(params[i]), gid: String(params[i + 1]), name: String(o.display_name), gender: String(o.gender ?? 'unknown'), born: o.birth_date ? Number(String(o.birth_date).slice(0, 4)) : null })
    }
    return []
  }
  if (/^INSERT INTO person_parents/.test(sql)) { for (let i = 0; i < params.length; i += 4) E.push({ child: String(params[i]), parent: String(params[i + 1]) }); return [] }
  if (/^INSERT INTO person_unions/.test(sql)) { for (let i = 0; i < params.length; i += 8) U.push({ a: String(params[i + 1]), b: String(params[i + 2]) }); return [] }
  return []
}

before(async () => {
  calls = mockDb(handler).calls
  const dbm = require('../src/config/db') as { pool: { getConnection: () => Promise<{ rollback: () => Promise<void> }> } }
  const orig = dbm.pool.getConnection; let wrapped = false
  dbm.pool.getConnection = async () => { const c = await orig(); if (!wrapped) { wrapped = true; const rb = c.rollback; c.rollback = async () => { rollbacks++; return rb() } } return c }
  const router = fresh<{ default: express.Router }>('src/routes/familyTreeImport').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json({ limit: '1mb' })); app.use('/v1/family-groups', router)
  app.use((err: Error, _req: express.Request, res: express.Response, _n: express.NextFunction) => { res.status(500).json({ success: false, error: err.message }) })
  await new Promise<void>(r => { server = app.listen(0, '127.0.0.1', r) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/family-groups`
})
after(() => { server.close() })
beforeEach(() => {
  resetTreeLimits(); calls.length = 0; rollbacks = 0; failInsertAt = -1; inserts = 0
  P = [{ id: 'e-to', gid: 'gA', name: 'Nguyễn Văn Tổ', gender: 'male', born: 1920 }, { id: 'pB', gid: 'gB', name: 'Người họ B', gender: 'male', born: 1950 }]
  E = []; U = []
  groupRoles = { 'gA:u-gadmin': 'group_admin', 'gB:u-b': 'group_admin' }
  members = [{ gid: 'gA', fid: 'fA1', uid: 'u-b1', role: 'admin' }, { gid: 'gA', fid: 'fA1', uid: 'u-m', role: 'member' }, { gid: 'gA', fid: 'fA2', uid: 'u-x', role: 'member' }, { gid: 'gB', fid: 'fB1', uid: 'u-b', role: 'admin' }]
  branchesOfGroup = [{ fid: 'fA1', gid: 'gA' }, { fid: 'fB1', gid: 'gB' }]
})

function api(pth: string, uid: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, { method: opts.method ?? 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.2.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` }, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
    .then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const row = (name: string, gender = '', birth = '', father = '', mother = '', spouse = '', death = ''): string => [name, gender, birth, death, father, mother, spouse].join('\t')
const TEXT = [row('Nguyễn Văn Cả', 'Nam', '1950', 'Nguyễn Văn Tổ'), row('Lê Thị Lan', 'Nữ', '1952', '', '', 'Nguyễn Văn Cả'), row('Nguyễn Văn Đức', 'Nam', '1975', 'Nguyễn Văn Cả', 'Lê Thị Lan')].join('\n')
const wrote = (re: RegExp): boolean => calls.some(c => re.test(sqlN(c.sql)))

test('quyền: chỉ group_admin; thành viên/quản trị nhánh 403; người dòng họ khác 403; thiếu text 400; nhánh lạ 400', async () => {
  for (const u of ['u-m', 'u-b1']) assert.equal((await api('/gA/persons/import', u, { method: 'POST', body: { text: TEXT } })).status, 403, u)
  assert.equal((await api('/gA/persons/import', 'u-b', { method: 'POST', body: { text: TEXT } })).status, 403)
  assert.equal((await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: {} })).status, 400)
  assert.equal((await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: TEXT, family_id: 'fB1' } })).status, 400)
  assert.ok(!wrote(/^INSERT INTO (persons|person_)/))
})

test('dry_run: báo tổng + lỗi/cảnh báo từng dòng, KHÔNG ghi gì', async () => {
  const r = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: TEXT, dry_run: true } })
  assert.equal(r.status, 200); assert.equal(r.json.data.ok, true); assert.equal(r.json.data.applied, false)
  assert.deepEqual(r.json.data.summary, { people: 3, parents: 3, unions: 1 })
  assert.ok(!wrote(/^INSERT INTO persons/) && !wrote(/^INSERT INTO person_parents/))
  const bad = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: row('X', 'Nam', '19x0') + '\n' + row('Y', '', '2000', 'Không Có'), dry_run: true } })
  assert.equal(bad.status, 200); assert.equal(bad.json.data.ok, false)
  assert.deepEqual(bad.json.data.issues.map((i: any) => i.line), [1, 2])
})

test('áp dụng thật: một giao dịch, người + cạnh cha mẹ + vợ chồng được tạo; tham chiếu người đã có trong cây', async () => {
  const r = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: TEXT, family_id: 'fA1' } })
  assert.equal(r.status, 201, JSON.stringify(r.json).slice(0, 200)); assert.equal(r.json.data.applied, true)
  assert.equal(P.filter(p => p.gid === 'gA').length, 4); assert.equal(E.length, 3); assert.equal(U.length, 1)
  const ca = P.find(p => p.name === 'Nguyễn Văn Cả')!
  assert.ok(E.some(e => e.child === ca.id && e.parent === 'e-to'), 'cha là người đã có trong cây')
  assert.ok(wrote(/^INSERT INTO person_audit_log/)); assert.equal(rollbacks, 0)
  const ins = calls.find(c => /^INSERT INTO persons/.test(sqlN(c.sql)))!
  assert.ok(ins.params.includes('fA1'), 'nhánh được gắn')
})

test('có dòng lỗi → 422, KHÔNG lưu gì; lỗi giữa chừng khi ghi → rollback toàn bộ', async () => {
  const bad = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: TEXT + '\n' + row('Con', '', '2000', 'Không Có') } })
  assert.equal(bad.status, 422); assert.equal(P.length, 2); assert.ok(!wrote(/^INSERT INTO persons/))
  failInsertAt = 0
  const boom = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: TEXT } })
  assert.equal(boom.status, 500); assert.equal(rollbacks, 1)
})

test('ràng buộc: vòng lặp bị chặn (422); cha nhỏ tuổi hơn con → 409 cần xác nhận, force=true mới lưu', async () => {
  const loop = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: [row('A', 'Nam', '1950', 'B'), row('B', 'Nam', '1975', 'A')].join('\n') } })
  assert.equal(loop.status, 422); assert.ok(loop.json.data.issues.some((i: any) => /vòng lặp/.test(i.message)))
  const age = [row('Cha', 'Nam', '1990'), row('Con', '', '1995', 'Cha')].join('\n')
  const first = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: age } })
  assert.equal(first.status, 409); assert.equal(first.json.data.needs_confirmation, true); assert.equal(P.length, 2)
  const forced = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: age, force: true } })
  assert.equal(forced.status, 201); assert.equal(P.length, 4)
})

test('tên cha trùng nhiều người trong cây → lỗi bắt chỉ rõ (không đoán); kèm năm sinh thì qua', async () => {
  P.push({ id: 'e-to2', gid: 'gA', name: 'Nguyễn Văn Tổ', gender: 'male', born: 1930 })
  const amb = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: row('Cả', 'Nam', '1950', 'Nguyễn Văn Tổ'), dry_run: true } })
  assert.match(amb.json.data.issues[0].message, /trùng tên với 2 người/)
  const ok = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: row('Cả', 'Nam', '1950', 'Nguyễn Văn Tổ (1920)'), dry_run: true } })
  assert.equal(ok.json.data.ok, true)
})

test('giới hạn: quá 500 dòng bị chặn; hạn mức số lần nhập', async () => {
  const many = Array.from({ length: 501 }, (_, i) => `Người ${i}`).join('\n')
  const r = await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: many, dry_run: true } })
  assert.equal(r.json.data.ok, false)
  resetTreeLimits()
  let last = 0
  for (let i = 0; i < 21; i++) last = (await api('/gA/persons/import', 'u-gadmin', { method: 'POST', body: { text: row('Ai đó') } })).status
  assert.equal(last, 429)
})

test('GET tree/health: chỉ quản trị; liệt kê người chưa nối, cha mẹ nhỏ tuổi hơn con, nghi trùng tên', async () => {
  P.push({ id: 'iso', gid: 'gA', name: 'Chưa nối', gender: 'male', born: 1990 }, { id: 'kid', gid: 'gA', name: 'Con trẻ', gender: 'male', born: 1925 }, { id: 'dup', gid: 'gA', name: 'Nguyen Van To', gender: 'male', born: 1920 })
  E.push({ child: 'kid', parent: 'e-to' })
  assert.equal((await api('/gA/tree/health', 'u-m')).status, 403)
  assert.equal((await api('/gA/tree/health', 'u-b')).status, 403)
  const r = await api('/gA/tree/health', 'u-b1')
  assert.equal(r.status, 200)
  assert.ok(r.json.data.isolated.some((x: any) => x.id === 'iso')); assert.equal(r.json.data.age_warnings[0].child_name, 'Con trẻ')
  assert.equal(r.json.data.possible_duplicates.length, 1)
  assert.equal((await api('/gA/tree/health', 'u-gadmin')).status, 200)
})

// ── GEDCOM + xuất ───────────────────────────────────────────────────────────
test('GEDCOM: quyền group_admin; dry_run báo tổng; áp dụng thật giữ ngày đầy đủ, loại con nuôi và ly hôn; tệp lỗi → 422', async () => {
  const ged = ['0 HEAD', '1 CHAR UTF-8', '0 @I1@ INDI', '1 NAME Văn Cả /Nguyễn/', '1 SEX M', '1 BIRT', '2 DATE 5 MAY 1950', '0 @I2@ INDI', '1 NAME Thị Lan /Lê/', '1 SEX F', '1 BIRT', '2 DATE 1952',
    '0 @I3@ INDI', '1 NAME Văn Đức /Nguyễn/', '1 FAMC @F1@', '2 PEDI adopted', '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I3@', '1 MARR', '2 DATE 1 JAN 1972', '1 DIV Y', '0 TRLR'].join('\n')
  assert.equal((await api('/gA/import/gedcom', 'u-b1', { method: 'POST', body: { text: ged } })).status, 403)
  const dry = await api('/gA/import/gedcom', 'u-gadmin', { method: 'POST', body: { text: ged, dry_run: true } })
  assert.equal(dry.status, 200); assert.equal(dry.json.data.ok, true); assert.deepEqual(dry.json.data.summary, { people: 3, parents: 2, unions: 1 })
  assert.ok(!wrote(/^INSERT INTO persons/))
  const r = await api('/gA/import/gedcom', 'u-gadmin', { method: 'POST', body: { text: ged, family_id: 'fA1' } })
  assert.equal(r.status, 201, JSON.stringify(r.json).slice(0, 200))
  assert.equal(P.filter(p => p.gid === 'gA').length, 4); assert.equal(E.length, 2); assert.equal(U.length, 1)
  const kinds = calls.find(c => /^INSERT INTO person_parents/.test(sqlN(c.sql)))!.params.filter((_, i) => i % 4 === 2)
  assert.deepEqual(kinds, ['adopted', 'adopted'])
  const un = calls.find(c => /^INSERT INTO person_unions/.test(sqlN(c.sql)))!
  assert.ok(un.params.includes('1972-01-01') && un.params.includes('divorce'))
  const ins = calls.find(c => /^INSERT INTO persons/.test(sqlN(c.sql)))!
  assert.ok(ins.params.includes('1950-05-05'), 'ngày sinh đầy đủ được giữ')
  const bad = await api('/gA/import/gedcom', 'u-gadmin', { method: 'POST', body: { text: 'không phải gedcom' } })
  assert.equal(bad.status, 422)
})

test('xuất GEDCOM: chỉ group_admin; nội dung UTF-8 có HEAD/INDI/TRLR; xuất rồi nhập lại vào cây đã có → không tạo trùng', async () => {
  P.push({ id: 'e2', gid: 'gA', name: 'Cụ Nguyễn Văn Tổ', gender: 'male', born: 1900 })
  assert.equal((await api('/gA/export/gedcom', 'u-m')).status, 403)
  assert.equal((await api('/gA/export/gedcom', 'u-b1')).status, 403)
  const token = jwt.sign({ id: 'u-gadmin', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(`${base}/gA/export/gedcom`, { headers: { Authorization: `Bearer ${token}` } })
  assert.equal(res.status, 200); assert.match(res.headers.get('content-type') ?? '', /text\/plain; charset=utf-8/); assert.match(res.headers.get('content-disposition') ?? '', /attachment; filename=/)
  const text = await res.text()
  assert.ok(text.startsWith('0 HEAD') && text.includes('Nguyễn Văn Tổ') && text.trimEnd().endsWith('0 TRLR'))
  assert.equal((text.match(/ INDI\r\n/g) ?? []).length, 2, 'chỉ người của dòng họ A')
  assert.ok(!text.includes('Người họ B'))
  const before = P.length
  const again = await api('/gA/import/gedcom', 'u-gadmin', { method: 'POST', body: { text } })
  assert.equal(again.status, 201); assert.equal(again.json.data.summary.people, 0, 'gộp hết'); assert.equal(P.length, before)
})

test('xuất dữ liệu để in: mọi thành viên; người sống bị che (chỉ năm sinh, không tiểu sử), người đã mất đầy đủ; không lộ user_id', async () => {
  P.push({ id: 'e3', gid: 'gA', name: 'Cụ Nguyễn Văn Tổ', gender: 'male', born: 1900 })
  const r = await api('/gA/export/tree', 'u-x')
  assert.equal(r.status, 200); assert.equal(r.json.data.group_name, 'Họ Nguyễn')
  const living = r.json.data.persons.find((p: any) => p.id === 'e-to'); const dead = r.json.data.persons.find((p: any) => p.id === 'e3')
  assert.equal(living.birth_date, '1920'); assert.equal(living.bio, null); assert.equal(living.redacted, true)
  assert.equal(dead.birth_date, '1900-04-05'); assert.equal(dead.bio, 'riêng tư')
  assert.ok(!JSON.stringify(r.json).includes('"user_id"'))
  assert.equal((await api('/gA/export/tree', 'u-b')).status, 403)
})
