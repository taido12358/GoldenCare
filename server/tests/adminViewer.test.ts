import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const USER_SECRET = 'user-secret-user-secret-user-secret-0009'
const ADMIN_SECRET = 'admin-secret-admin-secret-admin-secret-9999'
process.env.JWT_SECRET = USER_SECRET
process.env.ADMIN_JWT_SECRET = ADMIN_SECRET
process.env.ADMIN_LOGIN_EMAIL = 'admin@example.vn'

const ADMIN_PW = 'mat-khau-admin-rat-dai-12345'
const VIEWER_PW = 'mat-khau-chi-xem-rat-dai-67890'
let VIEWER_HASH = ''
let server: Server
let base = ''
let calls: { sql: string; params: unknown[] }[] = []

type Json = { status: number; json: Record<string, any> }
async function api(path: string, opts: { method?: string; body?: unknown; token?: string; ip?: string } = {}): Promise<Json> {
  const res = await fetch(base + path, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': opts.ip ?? '8.8.8.8', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json().catch(() => ({})) as Record<string, any> }
}
const login = (email: string, password: string, ip: string): Promise<Json> => api('/auth/login', { method: 'POST', body: { email, password }, ip })

before(async () => {
  const { hashAdminPassword } = require('../src/config/adminAuth') as typeof import('../src/config/adminAuth')
  process.env.ADMIN_PASSWORD_HASH = await hashAdminPassword(ADMIN_PW)
  VIEWER_HASH = await hashAdminPassword(VIEWER_PW)
  process.env.ADMIN_VIEWER_EMAIL = 'Analysis@Example.vn'
  process.env.ADMIN_VIEWER_PASSWORD_HASH = VIEWER_HASH
  calls = mockDb((sql: string) => (/SELECT id FROM users WHERE id=\?/.test(sql) ? [{ id: 'u-target' }] : [])).calls
  const router = fresh<{ default: express.Router }>('src/routes/admin').default
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/admin', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/admin`
})
beforeEach(() => { calls.length = 0; process.env.ADMIN_VIEWER_EMAIL = 'Analysis@Example.vn'; process.env.ADMIN_VIEWER_PASSWORD_HASH = VIEWER_HASH })
after(() => server.close())

test('đăng nhập: tài khoản chính → role admin; tài khoản chỉ xem → role viewer (email không phân biệt hoa thường); mật khẩu chéo → 401', async () => {
  const a = await login('admin@example.vn', ADMIN_PW, '1.1.1.1')
  assert.equal(a.status, 200); assert.deepEqual(a.json.data.admin, { email: 'admin@example.vn', role: 'admin' })
  const v = await login('ANALYSIS@example.vn', VIEWER_PW, '1.1.1.2')
  assert.equal(v.status, 200); assert.deepEqual(v.json.data.admin, { email: 'analysis@example.vn', role: 'viewer' })
  assert.equal((await login('admin@example.vn', VIEWER_PW, '1.1.1.3')).status, 401, 'mật khẩu của viewer không mở được tài khoản chính')
  assert.equal((await login('analysis@example.vn', ADMIN_PW, '1.1.1.4')).status, 401, 'mật khẩu của admin không mở được tài khoản viewer')
})

test('viewer: XEM được mọi thứ (GET) và /auth/me trả role viewer', async () => {
  const token = (await login('analysis@example.vn', VIEWER_PW, '2.2.2.1')).json.data.access_token as string
  for (const p of ['/overview', '/users', '/families', '/timeseries']) assert.equal((await api(p, { token })).status, 200, p)
  const me = await api('/auth/me', { token })
  assert.deepEqual(me.json.data.admin, { email: 'analysis@example.vn', role: 'viewer' })
})

test('viewer: KHÔNG khoá/mở khoá được (PATCH → 403), không có câu UPDATE nào, có ghi audit write_denied', async () => {
  const token = (await login('analysis@example.vn', VIEWER_PW, '3.3.3.1')).json.data.access_token as string
  calls.length = 0
  for (const is_locked of [true, false]) {
    const r = await api('/users/u-target', { method: 'PATCH', token, body: { is_locked } })
    assert.equal(r.status, 403); assert.match(String(r.json.error), /chỉ có quyền xem/)
  }
  assert.ok(!calls.some(c => /UPDATE users|DELETE FROM refresh_tokens/.test(c.sql)), 'không được đụng dữ liệu người dùng')
  assert.ok(calls.some(c => /INSERT INTO admin_audit_log/.test(c.sql) && c.params[0] === 'write_denied'))
})

test('viewer: mặc định từ chối MỌI phương thức ghi (POST/PUT/PATCH/DELETE), kể cả route chưa tồn tại — route ghi thêm sau này tự được bảo vệ', async () => {
  const token = (await login('analysis@example.vn', VIEWER_PW, '4.4.4.1')).json.data.access_token as string
  for (const [method, path] of [['POST', '/users'], ['PUT', '/users/u-target'], ['DELETE', '/users/u-target'], ['POST', '/bat-ky-route-moi'], ['PATCH', '/families/f1']]) {
    assert.equal((await api(path, { method, token, body: {} })).status, 403, `${method} ${path}`)
  }
})

test('viewer đăng xuất được; sau đó token bị thu hồi (401)', async () => {
  const token = (await login('analysis@example.vn', VIEWER_PW, '5.5.5.1')).json.data.access_token as string
  assert.equal((await api('/auth/logout', { method: 'POST', token })).status, 200)
  assert.equal((await api('/auth/me', { token })).status, 401)
})

test('tài khoản chính vẫn khoá được (PATCH → 200, có UPDATE + thu hồi refresh token)', async () => {
  const token = (await login('admin@example.vn', ADMIN_PW, '6.6.6.1')).json.data.access_token as string
  calls.length = 0
  const r = await api('/users/u-target', { method: 'PATCH', token, body: { is_locked: true } })
  assert.equal(r.status, 200)
  assert.ok(calls.some(c => /UPDATE users SET is_locked=\?/.test(c.sql) && c.params[0] === 1))
  assert.ok(calls.some(c => /DELETE FROM refresh_tokens WHERE user_id=\?/.test(c.sql)))
})

test('vai trò lấy từ CẤU HÌNH, không tin token: token viewer gắn thêm claim role=admin vẫn là viewer; bỏ cấu hình viewer → token viewer cũ bị từ chối', async () => {
  const signed = jwt.sign({ email: 'analysis@example.vn', role: 'admin' }, ADMIN_SECRET, { algorithm: 'HS256', audience: 'admin', issuer: 'goldenmemories-admin', subject: 'admin', expiresIn: 600 })
  assert.equal((await api('/users/u-target', { method: 'PATCH', token: signed, body: { is_locked: true } })).status, 403)
  const me = await api('/auth/me', { token: signed })
  assert.equal(me.json.data.admin.role, 'viewer')
  delete process.env.ADMIN_VIEWER_EMAIL; delete process.env.ADMIN_VIEWER_PASSWORD_HASH
  assert.equal((await api('/auth/me', { token: signed })).status, 401, 'tài khoản không còn trong cấu hình')
})

test('cấu hình viewer trùng email tài khoản chính hoặc hash sai → bỏ qua viewer (không thể "đè" quyền admin)', async () => {
  process.env.ADMIN_VIEWER_EMAIL = 'admin@example.vn'
  const r = await login('admin@example.vn', VIEWER_PW, '7.7.7.1')
  assert.equal(r.status, 401, 'mật khẩu viewer không được mở tài khoản chính')
  assert.equal((await login('admin@example.vn', ADMIN_PW, '7.7.7.2')).json.data.admin.role, 'admin')
  process.env.ADMIN_VIEWER_EMAIL = 'analysis@example.vn'; process.env.ADMIN_VIEWER_PASSWORD_HASH = 'khong-hop-le'
  assert.equal((await login('analysis@example.vn', VIEWER_PW, '7.7.7.3')).status, 401)
})
