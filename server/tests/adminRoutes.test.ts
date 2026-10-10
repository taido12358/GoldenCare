import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const USER_SECRET = 'user-secret-user-secret-user-secret-0002'
const ADMIN_SECRET = 'admin-secret-admin-secret-admin-secret-8888'
process.env.JWT_SECRET = USER_SECRET
process.env.ADMIN_JWT_SECRET = ADMIN_SECRET
process.env.ADMIN_LOGIN_EMAIL = 'admin@example.vn'

const PASSWORD = 'mat-khau-admin-rat-dai-12345'
let server: Server
let base = ''
let dbCalls: { sql: string; params: unknown[] }[] = []

async function api(path: string, opts: { method?: string; body?: unknown; token?: string } = {}): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(base + path, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json() as Record<string, unknown> }
}

before(async () => {
  const { hashAdminPassword } = require('../src/config/adminAuth') as typeof import('../src/config/adminAuth')
  process.env.ADMIN_PASSWORD_HASH = await hashAdminPassword(PASSWORD)
  // Mọi truy vấn DB trả mảng rỗng, RIÊNG kiểm tra tồn tại user trả 1 dòng để PATCH chạy được.
  const db = mockDb((sql: string) => (/SELECT id FROM users WHERE id=\?/.test(sql) ? [{ id: 'u-target' }] : []))
  dbCalls = db.calls
  const router = fresh<{ default: express.Router }>('src/routes/admin').default
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/admin', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/admin`
})

after(() => { server.close() })

test('đăng nhập sai (mật khẩu / email / thiếu trường / sai kiểu) → 401, không lộ thông tin', async () => {
  for (const body of [
    { email: 'admin@example.vn', password: 'sai' },
    { email: 'nguoi-la@example.vn', password: PASSWORD },
    { email: 'admin@example.vn' },
    { email: 123, password: PASSWORD },
    {},
  ]) {
    const r = await api('/auth/login', { method: 'POST', body })
    assert.equal(r.status, 401)
    assert.equal(r.json.error, 'Email hoặc mật khẩu không đúng')
  }
})

test('đăng nhập đúng → 200 kèm access_token aud=admin; token gọi được /auth/me', async () => {
  // Dùng IP khác (X-Forwarded-For) để không dính bộ đếm sai của test trước
  const res = await fetch(base + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '9.9.9.9' },
    body: JSON.stringify({ email: 'ADMIN@example.vn', password: PASSWORD }),
  })
  assert.equal(res.status, 200)
  const json = await res.json() as { data: { access_token: string; expires_in: number; admin: { email: string } } }
  assert.equal(json.data.expires_in, 3600)
  const decoded = jwt.decode(json.data.access_token) as { aud: string }
  assert.equal(decoded.aud, 'admin')

  const me = await api('/auth/me', { token: json.data.access_token })
  assert.equal(me.status, 200)
  assert.deepEqual((me.json.data as { admin: { email: string; role: string } }).admin, { email: 'admin@example.vn', role: 'admin' })
})

test('mọi route quản trị (trừ login) từ chối khi không có token / token người dùng', async () => {
  const userToken = jwt.sign({ id: 'u1', phone: null, role: 'grandchild' }, USER_SECRET, { expiresIn: 60 })
  for (const [method, path] of [['GET', '/overview'], ['GET', '/timeseries'], ['GET', '/users'], ['GET', '/families'], ['PATCH', '/users/u-target'], ['GET', '/auth/me']]) {
    assert.equal((await api(path, { method })).status, 401, `${method} ${path} không token`)
    assert.equal((await api(path, { method, token: userToken })).status, 401, `${method} ${path} token người dùng`)
  }
})

test('token admin: xem được danh sách; PATCH chỉ nhận is_locked (boolean) và không còn cấp quyền admin', async () => {
  const { signAdminToken } = require('../src/config/adminAuth') as typeof import('../src/config/adminAuth')
  const token = signAdminToken()!.token

  assert.equal((await api('/families', { token })).status, 200)

  const bad = await api('/users/u-target', { method: 'PATCH', token, body: { is_admin: true } })
  assert.equal(bad.status, 400)
  assert.ok(!dbCalls.some(c => /is_admin\s*=\s*\?/.test(c.sql) && c.sql.startsWith('UPDATE')), 'không được có câu UPDATE is_admin')

  const lock = await api('/users/u-target', { method: 'PATCH', token, body: { is_locked: true } })
  assert.equal(lock.status, 200)
  assert.ok(dbCalls.some(c => c.sql.startsWith('UPDATE users SET is_locked')))
  assert.ok(dbCalls.some(c => c.sql.includes('INSERT INTO admin_audit_log') && c.params[0] === 'user_lock'), 'phải ghi audit log')
})

test('GET /users: mặc định 7/trang, lọc + sắp xếp theo danh sách trắng, tách tài khoản demo', async () => {
  const { signAdminToken } = require('../src/config/adminAuth') as typeof import('../src/config/adminAuth')
  const token = signAdminToken()!.token
  const lastUsersSql = () => [...dbCalls].reverse().find(c => /FROM users u\b/.test(c.sql) && /LIMIT/.test(c.sql))!

  // Mặc định: 7 người, sắp xếp mới nhất trước, có cờ is_demo
  assert.equal((await api('/users', { token })).status, 200)
  let c = lastUsersSql()
  assert.match(c.sql, /LIMIT 7 OFFSET 0/)
  assert.match(c.sql, /ORDER BY u\.created_at DESC, u\.id DESC/)
  assert.match(c.sql, /AS is_demo/)

  // Lọc: demo + vai trò + khoá + gói + hoạt động 7 ngày, tìm kiếm có ngoặc để không lệch ưu tiên AND/OR
  assert.equal((await api('/users?kind=demo&role=elder&locked=1&plan=free&active=7d&search=an&limit=20&offset=40&sort=name&order=asc', { token })).status, 200)
  c = lastUsersSql()
  assert.match(c.sql, /LIMIT 20 OFFSET 40/)
  assert.match(c.sql, /\(u\.name LIKE \? OR u\.phone LIKE \? OR u\.email LIKE \?\)/)
  assert.match(c.sql, /u\.id LIKE 'dd000000-%'/)
  assert.match(c.sql, /u\.role = \?/)
  assert.match(c.sql, /u\.is_locked = \?/)
  assert.match(c.sql, /sp\.plan = \?/)
  assert.match(c.sql, /ORDER BY u\.name ASC, u\.id DESC/)
  assert.deepEqual(c.params.slice(-3), ['elder', 1, 'free'])

  // Giá trị lạ không được lọt vào SQL (sort/order/role/plan/kind)
  assert.equal((await api("/users?sort=name;DROP TABLE users&order=sideways&role=admin&plan=x'--&kind=real", { token })).status, 200)
  c = lastUsersSql()
  assert.doesNotMatch(c.sql, /DROP|sideways|--/)
  assert.match(c.sql, /ORDER BY u\.created_at DESC/)
  assert.match(c.sql, /u\.id NOT LIKE 'dd000000-%'/)
  assert.doesNotMatch(c.sql, /u\.role = \?/)
})

test('GET /overview: mặc định tính TOÀN BỘ tài khoản, kèm số demo/thật; ?demo=exclude chỉ tính người dùng thật', async () => {
  const { signAdminToken } = require('../src/config/adminAuth') as typeof import('../src/config/adminAuth')
  const token = signAdminToken()!.token

  dbCalls.length = 0
  const all = await api('/overview', { token })
  assert.equal(all.status, 200)
  let sqls = dbCalls.map(c => c.sql)
  assert.ok(sqls.some(s => /FROM users WHERE 1=1$/.test(s)), 'tổng người dùng không lọc demo')
  assert.ok(sqls.some(s => /FROM subscriptions WHERE 1=1 GROUP BY plan/.test(s)))
  assert.ok(!sqls.some(s => /FROM users WHERE 1=1.*NOT LIKE/.test(s)))
  assert.deepEqual((all.json.data as { demo: unknown }).demo, { users: 0, real_users: 0, included: true })

  dbCalls.length = 0
  const real = await api('/overview?demo=exclude', { token })
  assert.equal(real.status, 200)
  sqls = dbCalls.map(c => c.sql)
  assert.ok(sqls.some(s => /FROM users WHERE id NOT LIKE 'dd000000-%'$/.test(s)))
  assert.ok(sqls.some(s => /FROM visit_logs WHERE .*user_id NOT LIKE 'dd000000-%'/.test(s)))
  assert.ok(sqls.some(s => /FROM subscriptions WHERE id NOT LIKE 'dd000000-%' GROUP BY plan/.test(s)))
  assert.deepEqual((real.json.data as { demo: unknown }).demo, { users: 0, real_users: 0, included: false })
})

test('sai quá số lần cho phép từ 1 IP → 429 kèm Retry-After, kể cả khi lần sau nhập ĐÚNG mật khẩu', async () => {
  const send = (password: string) => fetch(base + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '7.7.7.7' },
    body: JSON.stringify({ email: 'admin@example.vn', password }),
  })
  for (let i = 0; i < 5; i++) assert.equal((await send('sai-' + i)).status, 401)
  const blocked = await send(PASSWORD)
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('retry-after')) > 0)
  assert.ok(dbCalls.some(c => c.sql.includes('INSERT INTO admin_audit_log') && c.params[0] === 'login_blocked'))
})

test('chưa cấu hình admin → 503, không đăng nhập được', async () => {
  const saved = process.env.ADMIN_PASSWORD_HASH
  delete process.env.ADMIN_PASSWORD_HASH
  const r = await api('/auth/login', { method: 'POST', body: { email: 'admin@example.vn', password: PASSWORD } })
  assert.equal(r.status, 503)
  process.env.ADMIN_PASSWORD_HASH = saved
})
