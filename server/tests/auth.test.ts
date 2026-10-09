/**
 * Integration tests cho auth flow: token refresh, OTP bypass, locked user.
 * Dùng Express local + fetch, mock DB bằng require.cache — không cần MySQL thật.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import path from 'node:path'
import type { Server } from 'http'
import type { AddressInfo } from 'net'

// ── Cấu hình env phải đặt TRƯỚC khi require bất kỳ module nào của server ─────
const JWT_SECRET = 'user-secret-user-secret-user-secret-0004'
const REFRESH_SECRET = 'refresh-secret-refresh-secret-refresh-00002'
process.env.JWT_SECRET = JWT_SECRET
process.env.REFRESH_TOKEN_SECRET = REFRESH_SECRET
process.env.NODE_ENV = 'test'
delete process.env.ALLOW_DEV_OTP
delete process.env.GOOGLE_CLIENT_ID

// ── DB mock helpers ────────────────────────────────────────────────────────────

interface DbRow { [k: string]: unknown }
type Handler = (sql: string, params: unknown[]) => DbRow[]

function mockDbWithHandler(handler: Handler): { calls: { sql: string; params: unknown[] }[] } {
  const calls: { sql: string; params: unknown[] }[] = []
  const query = async (sql: string, params: unknown[] = []) => { calls.push({ sql, params }); return handler(sql, params) }
  const queryOne = async (sql: string, params: unknown[] = []) => (await query(sql, params))[0] ?? null
  // Kết nối giả cho transaction (refresh token xoay vòng): execute đi qua cùng handler, ghi vào calls.
  const conn = {
    beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {},
    execute: async (sql: string, params: unknown[] = []) => {
      calls.push({ sql, params }); handler(sql, params)
      return [{ affectedRows: 1 }, []]
    },
  }
  const pool = { getConnection: async () => conn }
  const id = require.resolve(path.join(__dirname, '../src/config/db'))
  require.cache[id] = { id, filename: id, loaded: true, exports: { query, queryOne, pool } } as unknown as NodeModule
  return { calls }
}

function mockRateLimit() {
  const id = require.resolve(path.join(__dirname, '../src/middleware/rateLimit'))
  // Pass-through rate limiter — không chặn bất kỳ request nào trong test
  require.cache[id] = {
    id, filename: id, loaded: true,
    exports: { rateLimit: () => (_req: unknown, _res: unknown, next: () => void) => next() },
  } as unknown as NodeModule
}

function mockEmailService(enabled = false) {
  const id = require.resolve(path.join(__dirname, '../src/services/emailService'))
  require.cache[id] = {
    id, filename: id, loaded: true,
    exports: { isEmailEnabled: () => enabled, sendOtpEmail: async () => {} },
  } as unknown as NodeModule
}

function mockOtpService(returnId: string | null) {
  const id = require.resolve(path.join(__dirname, '../src/services/otpService'))
  require.cache[id] = {
    id, filename: id, loaded: true,
    exports: { checkOtpCode: async () => returnId, isOtpGlobalLocked: async () => false },
  } as unknown as NodeModule
}

function mockPairing() {
  const id = require.resolve(path.join(__dirname, '../src/services/pairing'))
  require.cache[id] = { id, filename: id, loaded: true, exports: { PAIRED_SESSION_DAYS: 365 } } as unknown as NodeModule
}

function mockFeatures() {
  const id = require.resolve(path.join(__dirname, '../src/config/features'))
  require.cache[id] = { id, filename: id, loaded: true, exports: { PAYMENTS_ENABLED: false, familyTreeEnabled: () => true, familyTreeMode: () => 'all' } } as unknown as NodeModule
}

function loadAuthRouter() {
  const id = require.resolve(path.join(__dirname, '../src/routes/auth'))
  delete require.cache[id]
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require(id) as { default: express.Router }).default
}

async function makeServer(dbHandler: Handler): Promise<{ server: Server; base: string; dbCalls: { sql: string; params: unknown[] }[] }> {
  mockRateLimit()
  mockEmailService(true)
  mockPairing()
  mockFeatures()
  const { calls } = mockDbWithHandler(dbHandler)
  const router = loadAuthRouter()
  const app = express()
  app.use(express.json())
  app.use('/v1/auth', router)
  return new Promise(resolve => {
    const srv = app.listen(0, '127.0.0.1', () => {
      const port = (srv.address() as AddressInfo).port
      resolve({ server: srv, base: `http://127.0.0.1:${port}/v1/auth`, dbCalls: calls })
    })
  })
}

async function api(base: string, path: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(base + path, {
    method: opts.method ?? 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json() as Record<string, unknown> }
}

// ── Helper: tạo refresh token hợp lệ ─────────────────────────────────────────

function makeRefreshToken(userId: string, secret = REFRESH_SECRET): string {
  return jwt.sign({ sub: userId, jti: 'test-jti' }, secret, { expiresIn: '30d' })
}

import { createHash } from 'node:crypto'
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

// ── REFRESH TOKEN TESTS ───────────────────────────────────────────────────────

test('refresh hợp lệ → 200, trả access_token + refresh_token mới, xoay vòng token', async () => {
  const userId = 'u-refresh-001'
  const oldToken = makeRefreshToken(userId)
  const oldHash = hashToken(oldToken)

  const { server, base, dbCalls } = await makeServer(sql => {
    // Tra DB: token tồn tại và chưa hết hạn
    if (sql.includes('FROM refresh_tokens WHERE token=?')) return [{ user_id: userId }]
    // Lấy user
    if (sql.includes('FROM users WHERE id=?')) return [{ id: userId, phone: null, name: 'Test', role: 'grandchild', avatar_url: null, font_size: 'normal', birth_date: null, google_id: null, email: 'test@test.vn', is_locked: 0, is_managed: 0, share_health: 1, health_consent_at: null, health_share_scope: 'family' }]
    return []
  })

  try {
    const r = await api(base, '/token/refresh', { body: { refresh_token: oldToken } })
    assert.equal(r.status, 200, 'phải trả 200')
    const data = r.json.data as { access_token: string; refresh_token: string }
    assert.ok(data.access_token, 'phải có access_token mới')
    assert.ok(data.refresh_token, 'phải có refresh_token mới')
    assert.notEqual(data.refresh_token, oldToken, 'refresh token mới phải khác cũ')

    // Kiểm tra xoay vòng: DELETE old + INSERT new
    const deleteCall = dbCalls.find(c => c.sql.includes('DELETE FROM refresh_tokens WHERE token=?'))
    assert.ok(deleteCall, 'phải DELETE refresh token cũ')
    assert.equal(deleteCall!.params[0], oldHash, 'DELETE theo đúng hash token cũ')

    const insertCall = dbCalls.find(c => c.sql.includes('INSERT INTO refresh_tokens'))
    assert.ok(insertCall, 'phải INSERT refresh token mới')
    assert.equal(insertCall!.params[0], userId, 'INSERT đúng user_id')
  } finally {
    server.close()
  }
})

test('refresh_token ký bằng secret sai → 401', async () => {
  const userId = 'u-refresh-002'
  const badToken = makeRefreshToken(userId, 'wrong-secret-wrong-secret-wrong-secret-001')
  const { server, base } = await makeServer(() => [])
  try {
    const r = await api(base, '/token/refresh', { body: { refresh_token: badToken } })
    assert.equal(r.status, 401)
  } finally {
    server.close()
  }
})

test('refresh_token không có trong DB (đã dùng/thu hồi) → 401', async () => {
  const userId = 'u-refresh-003'
  const token = makeRefreshToken(userId)
  const { server, base } = await makeServer(sql => {
    if (sql.includes('FROM refresh_tokens WHERE token=?')) return []
    return []
  })
  try {
    const r = await api(base, '/token/refresh', { body: { refresh_token: token } })
    assert.equal(r.status, 401)
  } finally {
    server.close()
  }
})

test('refresh_token hợp lệ nhưng user bị khoá → 403', async () => {
  const userId = 'u-refresh-004'
  const token = makeRefreshToken(userId)
  const { server, base } = await makeServer(sql => {
    if (sql.includes('FROM refresh_tokens WHERE token=?')) return [{ user_id: userId }]
    if (sql.includes('FROM users WHERE id=?')) return [{ id: userId, phone: null, name: 'Locked', role: 'grandchild', avatar_url: null, font_size: 'normal', birth_date: null, google_id: null, email: 'locked@test.vn', is_locked: 1, is_managed: 0, share_health: 1, health_consent_at: null, health_share_scope: 'family' }]
    return []
  })
  try {
    const r = await api(base, '/token/refresh', { body: { refresh_token: token } })
    assert.equal(r.status, 403, 'user bị khoá phải nhận 403')
    assert.ok((r.json.error as string).includes('khóa'), 'thông báo phải đề cập đến bị khoá')
  } finally {
    server.close()
  }
})

test('refresh_token hợp lệ nhưng user không còn trong DB → 401', async () => {
  const userId = 'u-refresh-005'
  const token = makeRefreshToken(userId)
  const { server, base } = await makeServer(sql => {
    if (sql.includes('FROM refresh_tokens WHERE token=?')) return [{ user_id: userId }]
    if (sql.includes('FROM users WHERE id=?')) return []
    return []
  })
  try {
    const r = await api(base, '/token/refresh', { body: { refresh_token: token } })
    assert.equal(r.status, 401)
  } finally {
    server.close()
  }
})

test('refresh không có body refresh_token → 400', async () => {
  const { server, base } = await makeServer(() => [])
  try {
    const r = await api(base, '/token/refresh', { body: {} })
    assert.equal(r.status, 400)
  } finally {
    server.close()
  }
})

// ── OTP VERIFY TESTS ─────────────────────────────────────────────────────────

test('OTP 111111 bị từ chối khi ALLOW_DEV_OTP không đặt (production-safe)', async () => {
  delete process.env.ALLOW_DEV_OTP
  mockOtpService(null) // checkOtpCode trả null = OTP sai
  const { server, base } = await makeServer(sql => {
    if (sql.includes('FROM users WHERE phone=?')) return [{ id: 'u-otp-001', phone: '0901234567', name: 'Test', role: 'grandchild', avatar_url: null, font_size: 'normal', birth_date: null, google_id: null, email: null, is_locked: 0, is_managed: 0, share_health: 1, health_consent_at: null, health_share_scope: 'family' }]
    return []
  })
  try {
    const r = await api(base, '/otp/verify', { body: { phone: '0901234567', otp_code: '111111' } })
    // SMS login không bật → 501, hoặc OTP sai → 400. Không được 200.
    assert.ok(r.status !== 200, `OTP 111111 không được trả 200 khi ALLOW_DEV_OTP chưa đặt, got ${r.status}`)
  } finally {
    server.close()
  }
})

test('OTP email verify: user bị khoá → 403', async () => {
  mockOtpService('otp-id-001') // OTP hợp lệ
  const { server, base } = await makeServer(sql => {
    if (sql.includes('FROM users WHERE email=?')) return [{ id: 'u-email-001', phone: null, name: 'Locked Email', role: 'grandchild', avatar_url: null, font_size: 'normal', birth_date: null, google_id: null, email: 'locked@test.vn', is_locked: 1, is_managed: 0, share_health: 1, health_consent_at: null, health_share_scope: 'family' }]
    return []
  })
  try {
    const r = await api(base, '/email/verify', { body: { email: 'locked@test.vn', otp_code: '123456' } })
    assert.equal(r.status, 403, 'user khoá phải nhận 403')
    assert.ok((r.json.error as string).includes('khóa'))
  } finally {
    server.close()
  }
})

test('email/request: vừa gửi trong 60 giây → 429 kèm retry_after_seconds, không gửi thư mới', async () => {
  const { server, base, dbCalls } = await makeServer(sql => {
    if (sql.includes('FROM email_otp_codes WHERE email=? AND created_at >')) return [{ wait: 42 }]
    return []
  })
  try {
    const r = await api(base, '/email/request', { body: { email: 'a@test.vn' } })
    assert.equal(r.status, 429)
    assert.equal(r.json.retry_after_seconds, 42)
    assert.ok(!dbCalls.some(c => c.sql.includes('INSERT INTO email_otp_codes')), 'không được tạo mã mới')
  } finally {
    server.close()
  }
})

test('email/request: chưa gửi gần đây → 200, tạo mã mới', async () => {
  const { server, base, dbCalls } = await makeServer(() => [])
  try {
    const r = await api(base, '/email/request', { body: { email: 'b@test.vn' } })
    assert.equal(r.status, 200)
    const insert = dbCalls.find(c => c.sql.includes('INSERT INTO email_otp_codes'))
    assert.ok(insert, 'phải tạo mã mới')
    // F-011: hạn phải do MySQL tính (cùng đồng hồ với `expires_at > NOW()`), không truyền Date của JS.
    assert.match(insert!.sql, /expires_at\)\s*VALUES \(\?, \?, \?, NOW\(\) \+ INTERVAL 10 MINUTE\)/)
    assert.ok(!insert!.params.some(p => p instanceof Date), 'không được truyền Date vào expires_at')
  } finally {
    server.close()
  }
})

// ── PUT /profile — vai trò Bố mẹ (parent) ─────────────────────────────────────

function profileDb(userId: string, currentRole: string, inFamily: boolean): Handler {
  return sql => {
    if (sql.includes('SELECT is_locked FROM users')) return [{ is_locked: 0 }]
    if (sql.includes('FROM family_members WHERE user_id=?')) return inFamily ? [{ id: 'fm-1' }] : []
    if (sql.includes('SELECT role FROM users WHERE id=?')) return [{ role: currentRole }]
    if (sql.includes('FROM users WHERE id=?')) return [{ id: userId, phone: null, name: 'T', role: currentRole, avatar_url: null, font_size: 'large', birth_date: null, google_id: null, email: 't@test.vn', is_locked: 0, is_managed: 0, share_health: 1, health_consent_at: null, health_share_scope: 'family' }]
    return []
  }
}

async function putProfile(base: string, userId: string, body: object): Promise<{ status: number; json: Record<string, unknown> }> {
  const token = jwt.sign({ id: userId, phone: null, role: 'grandchild' }, JWT_SECRET, { expiresIn: 60 })
  const res = await fetch(base + '/profile', {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
  })
  return { status: res.status, json: await res.json() as Record<string, unknown> }
}

test('profile: con cháu đã vào gia đình → đổi sang Bố mẹ được (quyền như nhau)', async () => {
  const { server, base, dbCalls } = await makeServer(profileDb('u-role-1', 'grandchild', true))
  try {
    const r = await putProfile(base, 'u-role-1', { role: 'parent' })
    assert.equal(r.status, 200)
    const update = dbCalls.find(c => c.sql.startsWith('UPDATE users SET name='))
    assert.ok(update?.params.includes('parent'), 'phải ghi role=parent')
  } finally {
    server.close()
  }
})

test('profile: Bố mẹ đã vào gia đình → tự đổi sang Ông bà bị chặn', async () => {
  const { server, base } = await makeServer(profileDb('u-role-2', 'parent', true))
  try {
    assert.equal((await putProfile(base, 'u-role-2', { role: 'elder' })).status, 400)
  } finally {
    server.close()
  }
})

test('profile: Ông bà đã vào gia đình → tự đổi sang Bố mẹ bị chặn (không mở khoá thanh toán)', async () => {
  const { server, base } = await makeServer(profileDb('u-role-3', 'elder', true))
  try {
    assert.equal((await putProfile(base, 'u-role-3', { role: 'parent' })).status, 400)
  } finally {
    server.close()
  }
})

test('profile: chưa vào gia đình → chọn Bố mẹ được; vai trò lạ → 400', async () => {
  const { server, base } = await makeServer(profileDb('u-role-4', 'grandchild', false))
  try {
    assert.equal((await putProfile(base, 'u-role-4', { role: 'parent' })).status, 200)
    assert.equal((await putProfile(base, 'u-role-4', { role: 'boss' })).status, 400)
  } finally {
    server.close()
  }
})

test('GET /auth/config trả đúng cờ tính năng', async () => {
  const { server, base } = await makeServer(() => [])
  try {
    const res = await fetch(base + '/config')
    const json = await res.json() as { data: { sms_login_enabled: boolean; email_login_enabled: boolean; google_login_enabled: boolean } }
    assert.equal(res.status, 200)
    assert.equal(json.data.sms_login_enabled, false, 'SMS phải tắt khi ALLOW_DEV_OTP chưa đặt')
    assert.equal(json.data.google_login_enabled, false, 'Google phải tắt khi GOOGLE_CLIENT_ID chưa đặt')
    assert.equal((json.data as unknown as Record<string, unknown>).family_tree, true, 'cờ cây dòng họ phải có trong config')
  } finally {
    server.close()
  }
})

// ── PUT /profile — ảnh header (ảnh bìa) ───────────────────────────────────────

test('profile: ảnh header — chế độ lạ / ảnh ngoài hệ thống / custom thiếu ảnh → 400, không ghi DB', async () => {
  process.env.PUBLIC_BASE_URL = 'https://api.test'
  const { server, base, dbCalls } = await makeServer(profileDb('u-hdr-1', 'grandchild', true))
  try {
    assert.equal((await putProfile(base, 'u-hdr-1', { header_mode: 'neon' })).status, 400)
    assert.equal((await putProfile(base, 'u-hdr-1', { header_mode: 'custom', header_photo_url: 'https://evil.example/static/x.jpg' })).status, 400)
    assert.equal((await putProfile(base, 'u-hdr-1', { header_mode: 'custom', header_photo_url: 'https://api.test/uploads/x.jpg' })).status, 400)
    assert.equal((await putProfile(base, 'u-hdr-1', { header_mode: 'custom' })).status, 400)
    assert.equal((await putProfile(base, 'u-hdr-1', { header_preset: 'Bad Slug!' })).status, 400)
    assert.ok(!dbCalls.some(c => c.sql.startsWith('UPDATE users SET')), 'yêu cầu sai không được chạm DB')
  } finally {
    server.close()
  }
})

test('profile: ảnh header hợp lệ → ghi đủ 3 cột; chỉ gửi header_mode thì không đụng ảnh đã chọn', async () => {
  process.env.PUBLIC_BASE_URL = 'https://api.test'
  const { server, base, dbCalls } = await makeServer(profileDb('u-hdr-2', 'grandchild', true))
  try {
    const url = 'https://api.test/static/abc.jpg'
    assert.equal((await putProfile(base, 'u-hdr-2', { header_mode: 'custom', header_photo_url: url, header_preset: 'binh-minh' })).status, 200)
    const full = dbCalls.find(c => c.sql.startsWith('UPDATE users SET'))!
    assert.match(full.sql, /header_mode=\?/); assert.match(full.sql, /header_photo_url=\?/); assert.match(full.sql, /header_preset=\?/)
    assert.ok(full.params.includes('custom') && full.params.includes(url) && full.params.includes('binh-minh'))

    dbCalls.length = 0
    assert.equal((await putProfile(base, 'u-hdr-2', { header_mode: 'memories' })).status, 200)
    const only = dbCalls.find(c => c.sql.startsWith('UPDATE users SET'))!
    assert.match(only.sql, /header_mode=\?/); assert.doesNotMatch(only.sql, /header_photo_url=\?/)
  } finally {
    server.close()
  }
})
