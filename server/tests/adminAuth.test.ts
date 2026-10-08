import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import { mockDb, fresh } from './helpers'

// Đặt env TRƯỚC khi nạp các module (config/jwt ném lỗi nếu thiếu JWT_SECRET).
const USER_SECRET = 'user-secret-user-secret-user-secret-0001'
const ADMIN_SECRET = 'admin-secret-admin-secret-admin-secret-9999'
process.env.JWT_SECRET = USER_SECRET
process.env.ADMIN_JWT_SECRET = ADMIN_SECRET
process.env.ADMIN_LOGIN_EMAIL = 'Admin@Example.vn'

type AdminAuth = typeof import('../src/config/adminAuth')
const adminAuth = require('../src/config/adminAuth') as AdminAuth

const PASSWORD = 'correct horse battery staple'
let stored = ''

before(async () => {
  stored = await adminAuth.hashAdminPassword(PASSWORD)
  process.env.ADMIN_PASSWORD_HASH = stored
})

function fakeRes() {
  const r = { statusCode: 200, body: undefined as unknown, status(c: number) { this.statusCode = c; return this }, json(b: unknown) { this.body = b; return this } }
  return r
}

test('hash có định dạng scrypt:N:r:p:salt:hash và KHÔNG chứa ký tự $ (an toàn với .env của Docker Compose)', () => {
  assert.match(stored, /^scrypt:\d+:\d+:\d+:[0-9a-f]+:[0-9a-f]+$/)
  assert.ok(!stored.includes('$'))
})

test('cùng mật khẩu băm 2 lần cho 2 chuỗi khác nhau (salt ngẫu nhiên) nhưng cùng xác minh được', async () => {
  const other = await adminAuth.hashAdminPassword(PASSWORD)
  assert.notEqual(other, stored)
  assert.equal(await adminAuth.verifyPasswordHash(PASSWORD, other), true)
})

test('verifyPasswordHash: sai mật khẩu / chuỗi hỏng → false', async () => {
  assert.equal(await adminAuth.verifyPasswordHash('sai-mat-khau', stored), false)
  assert.equal(await adminAuth.verifyPasswordHash(PASSWORD, 'khong-phai-hash'), false)
  assert.equal(await adminAuth.verifyPasswordHash(PASSWORD, ''), false)
})

test('verifyAdminCredentials: đúng (email không phân biệt hoa thường), sai mật khẩu, sai email', async () => {
  assert.equal(await adminAuth.verifyAdminCredentials('admin@example.vn', PASSWORD), true)
  assert.equal(await adminAuth.verifyAdminCredentials('ADMIN@EXAMPLE.VN', PASSWORD), true)
  assert.equal(await adminAuth.verifyAdminCredentials('admin@example.vn', 'sai'), false)
  assert.equal(await adminAuth.verifyAdminCredentials('nguoi-la@example.vn', PASSWORD), false)
})

test('chưa cấu hình admin (thiếu hash/secret ngắn) → getAdminConfig null và đăng nhập luôn thất bại', async () => {
  const saved = process.env.ADMIN_JWT_SECRET
  process.env.ADMIN_JWT_SECRET = 'ngan'
  assert.equal(adminAuth.getAdminConfig(), null)
  assert.equal(await adminAuth.verifyAdminCredentials('admin@example.vn', PASSWORD), false)
  assert.equal(adminAuth.signAdminToken(), null)
  process.env.ADMIN_JWT_SECRET = saved
})

test('token admin: ký rồi xác minh được, mang aud=admin và hạn theo cấu hình', () => {
  const signed = adminAuth.signAdminToken()!
  assert.equal(signed.expiresInSec, 3600)
  const payload = adminAuth.verifyAdminToken(signed.token)!
  assert.equal(payload.aud, 'admin')
  assert.equal(payload.iss, 'goldenmemories-admin')
  assert.equal(payload.email, 'admin@example.vn')
})

test('token ký bằng JWT_SECRET của người dùng thường KHÔNG được coi là token admin', () => {
  const userToken = jwt.sign({ id: 'u1', phone: null, role: 'grandchild' }, USER_SECRET, { expiresIn: 60 })
  assert.equal(adminAuth.verifyAdminToken(userToken), null)
  // Kể cả kẻ tấn công tự ghi aud=admin nhưng ký bằng secret của người dùng
  const forged = jwt.sign({ email: 'admin@example.vn' }, USER_SECRET, { audience: 'admin', issuer: 'goldenmemories-admin', expiresIn: 60 })
  assert.equal(adminAuth.verifyAdminToken(forged), null)
})

test('token ký đúng secret admin nhưng sai aud / sai iss / hết hạn / alg none → bị từ chối', () => {
  const base = { email: 'admin@example.vn' }
  const wrongAud = jwt.sign(base, ADMIN_SECRET, { audience: 'user', issuer: 'goldenmemories-admin', expiresIn: 60 })
  const wrongIss = jwt.sign(base, ADMIN_SECRET, { audience: 'admin', issuer: 'ai-do', expiresIn: 60 })
  const expired = jwt.sign(base, ADMIN_SECRET, { audience: 'admin', issuer: 'goldenmemories-admin', expiresIn: -10 })
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' +
    Buffer.from(JSON.stringify({ email: 'admin@example.vn', aud: 'admin', iss: 'goldenmemories-admin' })).toString('base64url') + '.'
  for (const t of [wrongAud, wrongIss, expired, none]) assert.equal(adminAuth.verifyAdminToken(t), null)
})

test('requireAdminToken: thiếu header / token người dùng → 401; token admin → next() và gán req.admin', () => {
  const { requireAdminToken } = require('../src/middleware/adminAuth') as typeof import('../src/middleware/adminAuth')
  let nextCalled = false
  const next = () => { nextCalled = true }

  const r1 = fakeRes()
  requireAdminToken({ headers: {} } as never, r1 as never, next)
  assert.equal(r1.statusCode, 401); assert.equal(nextCalled, false)

  const userToken = jwt.sign({ id: 'u1', role: 'grandchild' }, USER_SECRET, { expiresIn: 60 })
  const r2 = fakeRes()
  requireAdminToken({ headers: { authorization: `Bearer ${userToken}` } } as never, r2 as never, next)
  assert.equal(r2.statusCode, 401); assert.equal(nextCalled, false)

  const req = { headers: { authorization: `Bearer ${adminAuth.signAdminToken()!.token}` } } as { headers: { authorization: string }; admin?: { email: string } }
  const r3 = fakeRes()
  requireAdminToken(req as never, r3 as never, next)
  assert.equal(nextCalled, true)
  assert.equal(req.admin?.email, 'admin@example.vn')
})

test('requireAuth (người dùng) từ chối token admin — cả khi ký bằng secret admin lẫn khi giả aud=admin bằng secret người dùng', async () => {
  mockDb(() => [])
  const { requireAuth } = fresh<typeof import('../src/middleware/auth')>('src/middleware/auth')
  const tokens = [
    adminAuth.signAdminToken()!.token,
    jwt.sign({ id: 'u1', phone: null, role: 'grandchild' }, USER_SECRET, { audience: 'admin', expiresIn: 60 }),
  ]
  for (const t of tokens) {
    let nextCalled = false
    const res = fakeRes()
    await requireAuth({ headers: { authorization: `Bearer ${t}` } } as never, res as never, () => { nextCalled = true })
    assert.equal(res.statusCode, 401)
    assert.equal(nextCalled, false)
  }
})

test('requireAuth vẫn chấp nhận token người dùng hợp lệ (không hồi quy)', async () => {
  mockDb(() => [{ is_locked: 0 }])
  const { requireAuth } = fresh<typeof import('../src/middleware/auth')>('src/middleware/auth')
  const userToken = jwt.sign({ id: 'u-ok', phone: '0900000000', role: 'grandchild' }, USER_SECRET, { expiresIn: 60 })
  const req = { headers: { authorization: `Bearer ${userToken}` }, originalUrl: '/v1/x' } as { headers: { authorization: string }; originalUrl: string; user?: { id: string } }
  let nextCalled = false
  await requireAuth(req as never, fakeRes() as never, () => { nextCalled = true })
  assert.equal(nextCalled, true)
  assert.equal(req.user?.id, 'u-ok')
})
