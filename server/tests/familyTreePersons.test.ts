import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import 'express-async-errors'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'
import { parsePartialDate, formatPartialDate, validatePersonInput } from '../src/services/familyTree/persons'
import { redactPerson, PersonRowDb, ViewerCtx } from '../src/services/familyTree/redact'

const SECRET = 'user-secret-user-secret-user-secret-tree-0001'
process.env.JWT_SECRET = SECRET
process.env.FAMILY_TREE_ENABLED = '1'

// ── Ngày không đầy đủ ────────────────────────────────────────────────────────
test('parsePartialDate: năm / tháng / ngày, từ chối ngày không tồn tại và ngoài khoảng', () => {
  assert.deepEqual(parsePartialDate('1950'), { date: '1950-01-01', precision: 'year' })
  assert.deepEqual(parsePartialDate('1950-03'), { date: '1950-03-01', precision: 'month' })
  assert.deepEqual(parsePartialDate('1950-03-17'), { date: '1950-03-17', precision: 'day' })
  assert.deepEqual(parsePartialDate('1952-02-29'), { date: '1952-02-29', precision: 'day' })
  for (const bad of ['1951-02-29', '1950-13', '1950-00', '1950-04-31', '0999', '3000', '50', '1950/03/01', 'abc', 1950, null, '']) {
    assert.equal(parsePartialDate(bad as unknown), null, String(bad))
  }
})

test('formatPartialDate: cắt theo độ chính xác, unknown → null', () => {
  assert.equal(formatPartialDate('1950-01-01', 'year'), '1950')
  assert.equal(formatPartialDate('1950-03-01', 'month'), '1950-03')
  assert.equal(formatPartialDate('1950-03-17', 'day'), '1950-03-17')
  assert.equal(formatPartialDate('1950-03-17', 'unknown'), null)
  assert.equal(formatPartialDate(null, 'day'), null)
})

// ── Kiểm tra đầu vào ─────────────────────────────────────────────────────────
test('validate create: tên bắt buộc; display_name tự ghép họ + tên; chuẩn hoá ngày', () => {
  assert.ok(validatePersonInput({}, 'create').errors.length)
  const v = validatePersonInput({ family_name: ' Nguyễn ', given_name: 'Văn An', gender: 'male', birth_date: '1950-03' }, 'create')
  assert.deepEqual(v.errors, [])
  assert.equal(v.columns.display_name, 'Nguyễn Văn An')
  assert.equal(v.columns.family_name, 'Nguyễn')
  assert.equal(v.columns.birth_date, '1950-03-01'); assert.equal(v.columns.birth_precision, 'month')
})

test('validate: ngày mất trước ngày sinh bị chặn (so theo độ chính xác thô hơn); cùng năm khác độ chính xác thì được', () => {
  assert.ok(validatePersonInput({ display_name: 'A', birth_date: '1950-05-01', death_date: '1949' }, 'create').errors.length)
  assert.deepEqual(validatePersonInput({ display_name: 'A', birth_date: '1950-05-01', death_date: '1950' }, 'create').errors, [])
})

test('validate: có ngày mất → tự đánh dấu đã mất; is_deceased=false kèm ngày mất → lỗi', () => {
  assert.equal(validatePersonInput({ display_name: 'A', death_date: '2000' }, 'create').columns.is_deceased, 1)
  assert.ok(validatePersonInput({ display_name: 'A', death_date: '2000', is_deceased: false }, 'create').errors.length)
})

test('validate: ngày dương đầy đủ tự quy đổi âm lịch; nhập tay âm lịch thì giữ; âm lịch sai bị chặn', () => {
  const auto = validatePersonInput({ display_name: 'A', death_date: '2024-02-10' }, 'create').columns
  assert.equal(auto.death_lunar_day, 1); assert.equal(auto.death_lunar_month, 1) // Mùng 1 Tết Giáp Thìn
  const manual = validatePersonInput({ display_name: 'A', death_date: '2024-02-10', death_lunar_day: 15, death_lunar_month: 7 }, 'create').columns
  assert.equal(manual.death_lunar_day, 15); assert.equal(manual.death_lunar_month, 7)
  for (const bad of [{ death_lunar_day: 0 }, { death_lunar_day: 31 }, { death_lunar_month: 13 }, { death_lunar_month: 'x' }, { death_lunar_is_leap: 'yes' }]) {
    assert.ok(validatePersonInput({ display_name: 'A', ...bad }, 'create').errors.length, JSON.stringify(bad))
  }
})

test('validate: giới hạn độ dài/kiểu; trường lạ (user_id, created_by, deleted_at, id) bị bỏ qua', () => {
  for (const bad of [{ display_name: 'x'.repeat(161) }, { family_name: 'x'.repeat(61) }, { bio: 'x'.repeat(5001) }, { gender: 'other' }, { visibility: 'all' },
    { alias_names: 'a' }, { alias_names: Array(11).fill('a') }, { alias_names: [''] }, { display_name: 5 }]) {
    assert.ok(validatePersonInput({ display_name: 'A', ...bad }, 'create').errors.length, JSON.stringify(bad).slice(0, 40))
  }
  const v = validatePersonInput({ display_name: 'A', user_id: 'hacker', created_by: 'x', deleted_at: '2020-01-01', id: 'zzz' }, 'create')
  assert.deepEqual(Object.keys(v.columns), ['display_name'])
})

test('validate update: chỉ trả đúng các trường gửi lên; xoá ngày sinh xoá luôn âm lịch', () => {
  const v = validatePersonInput({ birth_date: null }, 'update')
  assert.deepEqual(v.errors, [])
  assert.equal(v.columns.birth_date, null); assert.equal(v.columns.birth_precision, 'unknown'); assert.equal(v.columns.birth_lunar_day, null)
  assert.ok(validatePersonInput({ display_name: '  ' }, 'update').errors.length)
})

// ── Che dữ liệu người đang sống ──────────────────────────────────────────────
const row = (o: Partial<PersonRowDb> = {}): PersonRowDb => ({
  id: 'p1', family_group_id: 'g1', family_id: 'fA', user_id: null, family_name: 'Nguyễn', given_name: 'An', display_name: 'Nguyễn An', alias_names: ['Cu An'],
  gender: 'male', avatar_url: null, birth_date: '1980-04-05', birth_precision: 'day', birth_lunar_day: 21, birth_lunar_month: 2, birth_lunar_is_leap: 0,
  is_deceased: 0, death_date: null, death_precision: 'unknown', death_lunar_day: null, death_lunar_month: null, death_lunar_is_leap: 0,
  burial_place: null, bio: 'Tiểu sử riêng', visibility: 'group', ...o,
})
const viewer = (o: Partial<ViewerCtx> = {}): ViewerCtx => ({ userId: 'u-me', isGroupAdmin: false, branchIds: new Set<string>(), ...o })

test('redact: người sống — người ngoài nhánh chỉ thấy năm sinh, không âm lịch/tiểu sử/tên gọi khác', () => {
  const v = redactPerson(row(), viewer())
  assert.equal(v.birth_date, '1980'); assert.equal(v.birth_lunar_day, null); assert.equal(v.bio, null); assert.deepEqual(v.alias_names, []); assert.equal(v.redacted, true)
  assert.equal(v.display_name, 'Nguyễn An')
})

test('redact: người sống — cùng nhánh / quản trị dòng họ / chính chủ thấy đầy đủ', () => {
  for (const [name, p, vw] of [
    ['cùng nhánh', row(), viewer({ branchIds: new Set(['fA']) })],
    ['group_admin', row(), viewer({ isGroupAdmin: true })],
    ['chính chủ', row({ user_id: 'u-me', family_id: null }), viewer()],
  ] as const) {
    const v = redactPerson(p, vw)
    assert.equal(v.birth_date, '1980-04-05', name); assert.equal(v.bio, 'Tiểu sử riêng', name); assert.equal(v.redacted, false, name)
  }
})

test('redact: người đã mất hiện đầy đủ cho cả dòng họ, trừ khi visibility hạn chế', () => {
  const dead = row({ is_deceased: 1, death_date: '2001-08-20', death_precision: 'day', death_lunar_day: 1, death_lunar_month: 7, burial_place: 'Nghĩa trang X' })
  const v = redactPerson(dead, viewer())
  assert.equal(v.birth_date, '1980-04-05'); assert.equal(v.burial_place, 'Nghĩa trang X'); assert.equal(v.redacted, false)
  const hidden = redactPerson({ ...dead, visibility: 'private_details' }, viewer())
  assert.equal(hidden.birth_date, '1980'); assert.equal(hidden.bio, null); assert.equal(hidden.burial_place, null)
  assert.equal(hidden.death_date, '2001-08-20') // ngày mất (để lập lịch giỗ) vẫn hiện
})

test('redact: không lộ user_id (chỉ has_account/is_me)', () => {
  const v = redactPerson(row({ user_id: 'u-other' }), viewer()) as unknown as Record<string, unknown>
  assert.equal(v.user_id, undefined); assert.equal(v.has_account, true); assert.equal(v.is_me, false)
})

// ── Route (mock DB) ──────────────────────────────────────────────────────────
interface P { id: string; gid: string; family_id: string | null; user_id: string | null; display_name: string; deleted: boolean }
let server: Server; let base = ''
let persons: P[]
let groupRoles: Record<string, string>              // `${gid}:${uid}` → role cấp dòng họ
let branches: Array<{ gid: string; fid: string; uid: string; role: string }> // thành viên nhánh
let calls: Array<{ sql: string; params: unknown[] }>

function dbRow(p: P): PersonRowDb {
  return row({ id: p.id, family_group_id: p.gid, family_id: p.family_id, user_id: p.user_id, display_name: p.display_name, deleted_at: p.deleted ? 'x' : null } as Partial<PersonRowDb>)
}
function handler(sql: string, params: unknown[]): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM group_members WHERE group_id=\? AND user_id=\?/.test(sql)) { const r = groupRoles[`${params[0]}:${params[1]}`]; return r ? [{ role: r }] : [] }
  if (/FROM families f\s+INNER JOIN family_members fm/.test(sql)) { const b = branches.find(x => x.gid === params[0] && x.uid === params[1]); return b ? [{ id: b.fid }] : [] }
  if (/SELECT fm\.family_id, fm\.role FROM family_members fm/.test(sql)) return branches.filter(x => x.gid === params[0] && x.uid === params[1]).map(x => ({ family_id: x.fid, role: x.role }))
  if (/SELECT id FROM families WHERE id=\? AND family_group_id=\?/.test(sql)) return branches.some(x => x.fid === params[0] && x.gid === params[1]) ? [{ id: params[0] }] : []
  if (/SELECT COUNT\(\*\) AS n FROM persons/.test(sql)) return [{ n: persons.filter(p => p.gid === params[0] && !p.deleted).length }]
  if (/FROM persons p WHERE p\.id=\? AND p\.family_group_id=\?/.test(sql)) {
    const incl = !/deleted_at IS NULL/.test(sql)
    const p = persons.find(x => x.id === params[0] && x.gid === params[1] && (incl || !x.deleted))
    return p ? [dbRow(p)] : []
  }
  if (/FROM persons p WHERE p\.family_group_id/.test(sql)) return persons.filter(p => p.gid === params[0] && !p.deleted).map(dbRow)
  if (/^UPDATE persons SET deleted_at=NULL/.test(sql)) { const p = persons.find(x => x.id === params[0]); if (p) p.deleted = false; return [] }
  if (/^UPDATE persons SET deleted_at=NOW/.test(sql)) { const p = persons.find(x => x.id === params[0]); if (p) p.deleted = true; return [] }
  if (/^INSERT INTO persons/.test(sql)) { persons.push({ id: String(params[0]), gid: String(params[1]), family_id: null, user_id: null, display_name: 'Mới', deleted: false }); return [] }
  return []
}

before(async () => {
  calls = mockDb(handler).calls
  fresh('src/utils/uploadedFile')
  const router = fresh<{ default: express.Router }>('src/routes/familyTree').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json())
  app.use('/v1/family-groups', router)
  await new Promise<void>(r => { server = app.listen(0, '127.0.0.1', r) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
after(() => { server.close() })
beforeEach(() => {
  calls.length = 0
  persons = [
    { id: 'pA1', gid: 'gA', family_id: 'fA1', user_id: null, display_name: 'A một', deleted: false },
    { id: 'pA2', gid: 'gA', family_id: 'fA2', user_id: 'u-self', display_name: 'A hai', deleted: false },
    { id: 'pB1', gid: 'gB', family_id: 'fB1', user_id: null, display_name: 'B một', deleted: false },
  ]
  groupRoles = {}
  branches = [
    { gid: 'gA', fid: 'fA1', uid: 'u-branch1-admin', role: 'admin' },
    { gid: 'gA', fid: 'fA1', uid: 'u-member', role: 'member' },
    { gid: 'gA', fid: 'fA2', uid: 'u-self', role: 'member' },
    { gid: 'gB', fid: 'fB1', uid: 'u-b', role: 'admin' },
  ]
  groupRoles['gA:u-gadmin'] = 'group_admin'; groupRoles['gB:u-b'] = 'group_admin'
})

function api(pth: string, uid: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }).then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
// requireAuth tự ghi visit_logs/last_active_at — chỉ quan tâm ghi vào bảng cây
const wrote = (re: RegExp): boolean => calls.some(c => re.test(c.sql))
const TREE_WRITE = /^(INSERT INTO|UPDATE) (persons|person_)/

test('route: cờ tắt → 404 (kể cả khi đã đăng nhập)', async () => {
  process.env.FAMILY_TREE_ENABLED = '0'
  try { assert.equal((await api('/family-groups/gA/persons', 'u-member')).status, 404) } finally { process.env.FAMILY_TREE_ENABLED = '1' }
})

test('route A-vs-B: người dòng họ B không đọc/sửa/xoá/khôi phục được người dòng họ A', async () => {
  for (const [m, p, body] of [['GET', '/family-groups/gA/persons', undefined], ['GET', '/family-groups/gA/persons/pA1', undefined],
    ['POST', '/family-groups/gA/persons', { display_name: 'X' }], ['PATCH', '/family-groups/gA/persons/pA1', { bio: 'x' }],
    ['DELETE', '/family-groups/gA/persons/pA1', undefined], ['POST', '/family-groups/gA/persons/pA1/restore', undefined]] as const) {
    assert.equal((await api(p, 'u-b', { method: m, body })).status, 403, `${m} ${p}`)
  }
  assert.ok(!wrote(TREE_WRITE))
})

test('route: id người của dòng họ khác truy cập qua :gid của mình → 404 (không lộ tồn tại)', async () => {
  assert.equal((await api('/family-groups/gA/persons/pB1', 'u-member')).status, 404)
  assert.equal((await api('/family-groups/gA/persons/pB1', 'u-gadmin', { method: 'PATCH', body: { display_name: 'hack' } })).status, 404)
  assert.equal((await api('/family-groups/gA/persons/pB1', 'u-gadmin', { method: 'DELETE' })).status, 404)
  assert.ok(!wrote(/^UPDATE persons/))
})

test('route: thành viên thường xem được danh sách nhưng không tạo/sửa/xoá được', async () => {
  const list = await api('/family-groups/gA/persons', 'u-member')
  assert.equal(list.status, 200); assert.equal(list.json.data.persons.length, 2); assert.equal(list.json.data.total, 2)
  assert.equal((await api('/family-groups/gA/persons', 'u-member', { method: 'POST', body: { display_name: 'X', family_id: 'fA1' } })).status, 403)
  assert.equal((await api('/family-groups/gA/persons/pA1', 'u-member', { method: 'PATCH', body: { display_name: 'X' } })).status, 403)
  assert.equal((await api('/family-groups/gA/persons/pA1', 'u-member', { method: 'DELETE' })).status, 403)
  assert.ok(!wrote(TREE_WRITE))
})

test('route: quản trị nhánh X sửa được người nhánh X nhưng không sửa được người nhánh Y', async () => {
  assert.equal((await api('/family-groups/gA/persons/pA1', 'u-branch1-admin', { method: 'PATCH', body: { display_name: 'Đã sửa' } })).status, 200)
  assert.ok(wrote(/^UPDATE persons SET display_name=\?/))
  calls.length = 0
  assert.equal((await api('/family-groups/gA/persons/pA2', 'u-branch1-admin', { method: 'PATCH', body: { display_name: 'Đã sửa' } })).status, 403)
  assert.ok(!wrote(/^UPDATE persons/))
  // chuyển người sang nhánh khác cũng cần quyền ở nhánh đích
  assert.equal((await api('/family-groups/gA/persons/pA1', 'u-branch1-admin', { method: 'PATCH', body: { family_id: 'fA2' } })).status, 403)
})

test('route: tạo người — quản trị nhánh chỉ tạo trong nhánh mình; không nhánh/nhánh khác → cần group_admin; nhánh lạ dòng họ → 400', async () => {
  assert.equal((await api('/family-groups/gA/persons', 'u-branch1-admin', { method: 'POST', body: { display_name: 'Con', family_id: 'fA1' } })).status, 201)
  assert.ok(wrote(/^INSERT INTO persons/)); assert.ok(wrote(/^INSERT INTO person_audit_log/))
  assert.equal((await api('/family-groups/gA/persons', 'u-branch1-admin', { method: 'POST', body: { display_name: 'Con', family_id: 'fA2' } })).status, 403)
  assert.equal((await api('/family-groups/gA/persons', 'u-branch1-admin', { method: 'POST', body: { display_name: 'Con' } })).status, 403)
  assert.equal((await api('/family-groups/gA/persons', 'u-gadmin', { method: 'POST', body: { display_name: 'Tổ tiên' } })).status, 201)
  assert.equal((await api('/family-groups/gA/persons', 'u-gadmin', { method: 'POST', body: { display_name: 'Lạ', family_id: 'fB1' } })).status, 400)
  assert.equal((await api('/family-groups/gA/persons', 'u-gadmin', { method: 'POST', body: {} })).status, 400)
})

test('route: chính chủ sửa được tiểu sử của mình nhưng không sửa được tên/ngày; không sửa được người khác', async () => {
  assert.equal((await api('/family-groups/gA/persons/pA2', 'u-self', { method: 'PATCH', body: { bio: 'Tôi là…' } })).status, 200)
  assert.ok(wrote(/^UPDATE persons SET bio=\?/))
  calls.length = 0
  assert.equal((await api('/family-groups/gA/persons/pA2', 'u-self', { method: 'PATCH', body: { bio: 'x', display_name: 'Đổi tên' } })).status, 403)
  assert.equal((await api('/family-groups/gA/persons/pA1', 'u-self', { method: 'PATCH', body: { bio: 'x' } })).status, 403)
  assert.ok(!wrote(/^UPDATE persons/))
})

test('route: avatar_url phải là ảnh do chính người gọi tải lên (URL ngoài bị từ chối)', async () => {
  const r = await api('/family-groups/gA/persons/pA1', 'u-gadmin', { method: 'PATCH', body: { avatar_url: 'http://169.254.169.254/x.jpg' } })
  assert.equal(r.status, 400)
  assert.ok(!wrote(/^UPDATE persons/))
})

test('route: xoá mềm không xoá cạnh/người dùng; khôi phục trả lại; xoá 2 lần → 404; restore người chưa xoá → 409', async () => {
  assert.equal((await api('/family-groups/gA/persons/pA2', 'u-gadmin', { method: 'DELETE' })).status, 200)
  assert.ok(wrote(/^UPDATE persons SET deleted_at=NOW\(\)/))
  assert.ok(!wrote(/DELETE FROM (person_parents|person_unions|users|family_members)/))
  persons.find(p => p.id === 'pA2')!.deleted = true
  assert.equal((await api('/family-groups/gA/persons/pA2', 'u-gadmin', { method: 'DELETE' })).status, 404)
  assert.equal((await api('/family-groups/gA/persons/pA2', 'u-gadmin')).status, 404)
  assert.equal((await api('/family-groups/gA/persons/pA2/restore', 'u-gadmin', { method: 'POST' })).status, 200)
  assert.equal((await api('/family-groups/gA/persons/pA1/restore', 'u-gadmin', { method: 'POST' })).status, 409)
})

test('route: phân trang bị chặn ở 100; tìm kiếm thoát ký tự % và _', async () => {
  await api('/family-groups/gA/persons?limit=100000&page=0&search=' + encodeURIComponent('50%_off'), 'u-member')
  const sel = calls.find(c => /ORDER BY p\.display_name/.test(c.sql))!
  assert.match(sel.sql, /LIMIT 100 OFFSET 0/)
  assert.ok(sel.params.includes('%50\\%\\_off%'))
})

test('route: người sống bị che với thành viên nhánh khác (ngày sinh chỉ còn năm), thấy đủ với chính nhánh', async () => {
  const other = await api('/family-groups/gA/persons/pA2', 'u-branch1-admin')
  assert.equal(other.json.data.birth_date, '1980'); assert.equal(other.json.data.redacted, true)
  const same = await api('/family-groups/gA/persons/pA1', 'u-member')
  assert.equal(same.json.data.birth_date, '1980-04-05'); assert.equal(same.json.data.can_edit, false)
})

test('foldVietnameseD: đ/Đ → d/D, giữ nguyên phần còn lại', () => {
  const { foldVietnameseD } = require('../src/services/familyTree/persons') as typeof import('../src/services/familyTree/persons')
  assert.equal(foldVietnameseD('Đào Đức đồng'), 'Dào Dức dồng'); assert.equal(foldVietnameseD('Nguyễn'), 'Nguyễn')
})
