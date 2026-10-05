import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import { createHash } from 'crypto'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-pairing-01'
process.env.JWT_SECRET = SECRET
process.env.WEB_BASE_URL = 'https://goldenmemories.vn'

const FAMILY = 'fam-1'
const ADMIN_ID = 'u-admin'
const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex')

// ── DB giả trong bộ nhớ: đủ để chạy route thật (middleware auth + pairing + refresh) ──
interface TokenRow { elder_user_id: string; token_hash: string; expires_at: Date; used_at: Date | null }
interface UserRow { id: string; name: string; role: string; is_managed: number; is_locked: number; contact_phone: string | null }
let callerRole: 'admin' | 'member' | 'elder' | null
let plan: 'free' | 'premium'
let memberCount: number
let tokens: TokenRow[]
let users: Map<string, UserRow>
let refreshRows: { user_id: string; token: string }[]
let dbCalls: { sql: string; params: unknown[] }[]

function reset(): void {
  callerRole = 'admin'; plan = 'premium'; memberCount = 1
  tokens = []; users = new Map(); refreshRows = []
}

function handler(sql: string, p: unknown[]): unknown[] {
  if (/SELECT is_locked FROM users WHERE id=\?/.test(sql)) return [{ is_locked: users.get(String(p[0]))?.is_locked ?? 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
  if (/SELECT plan FROM subscriptions/.test(sql)) return [{ plan }]
  if (/SELECT COUNT\(\*\) AS n FROM family_members/.test(sql)) return [{ n: memberCount }]
  if (/^\s*INSERT INTO users/.test(sql)) {
    users.set(String(p[0]), { id: String(p[0]), name: String(p[1]), role: 'elder', is_managed: 1, is_locked: 0, contact_phone: (p[2] as string | null) })
    return []
  }
  if (/^\s*INSERT INTO family_members/.test(sql)) { memberCount++; return [] }
  if (/DELETE FROM pairing_tokens WHERE elder_user_id=\? AND used_at IS NULL/.test(sql)) {
    tokens = tokens.filter(t => !(t.elder_user_id === p[0] && t.used_at === null)); return []
  }
  if (/^\s*INSERT INTO pairing_tokens/.test(sql)) {
    tokens.push({ elder_user_id: String(p[2]), token_hash: String(p[4]), expires_at: p[5] as Date, used_at: null }); return []
  }
  if (/UPDATE pairing_tokens SET used_at=\?/.test(sql)) {
    const [now, hash, now2] = p as [Date, string, Date]
    const t = tokens.find(x => x.token_hash === hash && x.used_at === null && x.expires_at > now2)
    if (t) t.used_at = now
    return Object.assign([], { affectedRows: t ? 1 : 0 })
  }
  if (/SELECT elder_user_id FROM pairing_tokens WHERE token_hash=\?/.test(sql)) {
    const t = tokens.find(x => x.token_hash === p[0]); return t ? [{ elder_user_id: t.elder_user_id }] : []
  }
  if (/FROM family_members fm INNER JOIN users u ON u\.id = fm\.user_id\s+WHERE fm\.family_id=\? AND fm\.user_id=\? AND u\.is_managed=1/.test(sql)) {
    const u = users.get(String(p[1])); return u?.is_managed ? [{ id: u.id }] : []
  }
  if (/FROM users WHERE id=\?/.test(sql) && /is_managed/.test(sql)) {
    const u = users.get(String(p[0])); return u ? [{ ...u, phone: null, avatar_url: null, font_size: 'large', birth_date: null, google_id: null, email: null }] : []
  }
  if (/^\s*INSERT INTO refresh_tokens/.test(sql)) { refreshRows.push({ user_id: String(p[0]), token: String(p[1]) }); return [] }
  if (/SELECT user_id FROM refresh_tokens WHERE token=\?/.test(sql)) {
    const r = refreshRows.find(x => x.token === p[0]); return r ? [{ user_id: r.user_id }] : []
  }
  if (/DELETE FROM refresh_tokens WHERE token=\?/.test(sql)) {
    const before = refreshRows.length
    refreshRows = refreshRows.filter(x => x.token !== p[0])
    return Object.assign([], { affectedRows: before - refreshRows.length })
  }
  if (/DELETE FROM refresh_tokens WHERE user_id=\?/.test(sql)) { refreshRows = refreshRows.filter(x => x.user_id !== p[0]); return [] }
  return []
}

let server: Server
let base = ''
let ipCounter = 0

async function api(path: string, opts: { method?: string; body?: unknown; token?: string; ip?: string } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const res = await fetch(base + path, {
    method: opts.method ?? 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': opts.ip ?? `10.0.0.${++ipCounter}`, // mỗi request 1 IP riêng để không dính rate limit của test khác
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

const adminToken = (): string => jwt.sign({ id: ADMIN_ID, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
const tokenOf = (url: string): string => url.split('#t=')[1]

before(async () => {
  reset()
  const db = mockDb(handler)
  dbCalls = db.calls
  const pairing = fresh<{ familyRouter: express.Router; authRouter: express.Router }>('src/routes/pairing')
  const auth = require('../src/routes/auth') as { default: express.Router }
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/auth', pairing.authRouter)
  app.use('/v1/auth', auth.default)
  app.use('/v1/families', pairing.familyRouter)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => { reset(); dbCalls.length = 0 })
after(() => { server.close() })

async function createElder(body: Record<string, unknown> = { name: 'Bà Lan' }): Promise<{ status: number; json: Record<string, any> }> {
  return api(`/families/${FAMILY}/elders`, { body, token: adminToken() })
}

test('con cháu (admin) tạo ông bà → 201, link dạng /pair#t=…, token CHỈ lưu dạng băm', async () => {
  const r = await createElder({ name: '  Bà Lan ', contact_phone: '0901 234 567' })
  assert.equal(r.status, 201)
  assert.equal(r.json.data.elder.name, 'Bà Lan')
  assert.equal(r.json.data.elder.contact_phone, '0901234567')
  const url = r.json.data.pairing.url as string
  assert.match(url, /^https:\/\/goldenmemories\.vn\/pair#t=[A-Za-z0-9_-]{40,}$/)
  const token = tokenOf(url)
  assert.equal(tokens.length, 1)
  assert.equal(tokens[0].token_hash, sha256(token))
  // token gốc không xuất hiện trong bất kỳ tham số SQL nào
  assert.ok(!dbCalls.some(c => c.params.includes(token)), 'token gốc bị ghi vào DB')
  assert.ok(new Date(r.json.data.pairing.expires_at).getTime() > Date.now() + 23 * 3600_000)
  const insertUser = dbCalls.find(c => /INSERT INTO users/.test(c.sql))!
  assert.match(insertUser.sql, /'elder'/)
  assert.match(insertUser.sql, /is_managed/)
})

test('ông bà mở link → 200 kèm access/refresh token, vai elder, refresh sống 365 ngày', async () => {
  const token = tokenOf((await createElder()).json.data.pairing.url)
  const r = await api('/auth/pair/redeem', { body: { token } })
  assert.equal(r.status, 200)
  assert.equal(r.json.data.user.role, 'elder')
  assert.ok(r.json.data.access_token && r.json.data.refresh_token)
  const decoded = jwt.decode(r.json.data.refresh_token) as { exp: number; iat: number }
  assert.equal(Math.round((decoded.exp - decoded.iat) / 86400), 365)
})

test('link chỉ dùng MỘT lần: lần 2 → 401', async () => {
  const token = tokenOf((await createElder()).json.data.pairing.url)
  assert.equal((await api('/auth/pair/redeem', { body: { token } })).status, 200)
  assert.equal((await api('/auth/pair/redeem', { body: { token } })).status, 401)
})

test('2 request đồng thời với cùng 1 link → đúng 1 request thành công', async () => {
  const token = tokenOf((await createElder()).json.data.pairing.url)
  const [a, b] = await Promise.all([api('/auth/pair/redeem', { body: { token } }), api('/auth/pair/redeem', { body: { token } })])
  assert.deepEqual([a.status, b.status].sort(), [200, 401])
})

test('link hết hạn / sai / thiếu / sai kiểu → 401 (không lộ lý do)', async () => {
  const token = tokenOf((await createElder()).json.data.pairing.url)
  tokens[0].expires_at = new Date(Date.now() - 1000)
  assert.equal((await api('/auth/pair/redeem', { body: { token } })).status, 401)
  for (const body of [{ token: 'x'.repeat(43) }, { token: 'ngan' }, {}, { token: 12345 }, { token: 'a'.repeat(500) }]) {
    const r = await api('/auth/pair/redeem', { body })
    assert.equal(r.status, 401)
    assert.match(r.json.error, /không hợp lệ hoặc đã hết hạn/)
  }
})

test('phiên của ông bà giữ hạn 365 ngày sau khi refresh xoay vòng', async () => {
  const token = tokenOf((await createElder()).json.data.pairing.url)
  const login = await api('/auth/pair/redeem', { body: { token } })
  const r = await api('/auth/token/refresh', { body: { refresh_token: login.json.data.refresh_token } })
  assert.equal(r.status, 200)
  const d = jwt.decode(r.json.data.refresh_token) as { exp: number; iat: number }
  assert.equal(Math.round((d.exp - d.iat) / 86400), 365)
})

test('tài khoản bị khóa không ghép được → 403', async () => {
  const created = await createElder()
  const token = tokenOf(created.json.data.pairing.url)
  users.get(created.json.data.elder.id)!.is_locked = 1
  const r = await api('/auth/pair/redeem', { body: { token } })
  assert.equal(r.status, 403)
})

test('chỉ admin gia đình tạo được: member/elder → 403, người ngoài gia đình → 403, chưa đăng nhập → 401', async () => {
  for (const role of ['member', 'elder', null] as const) {
    callerRole = role
    assert.equal((await createElder()).status, 403, `role=${String(role)}`)
  }
  callerRole = 'admin'
  assert.equal((await api(`/families/${FAMILY}/elders`, { body: { name: 'A' } })).status, 401)
  assert.equal(users.size, 0)
})

test('gia đình đủ thành viên theo gói → 400, không tạo tài khoản', async () => {
  plan = 'free'; memberCount = 3
  const r = await createElder()
  assert.equal(r.status, 400)
  assert.equal(users.size, 0)
})

test('dữ liệu sai → 400', async () => {
  for (const body of [{}, { name: '' }, { name: '   ' }, { name: 'a'.repeat(101) }, { name: 5 }, { name: 'Bà', contact_phone: 'abc' }, { name: 'Bà', contact_phone: '123' }]) {
    assert.equal((await createElder(body)).status, 400, JSON.stringify(body))
  }
  assert.equal(users.size, 0)
})

test('cấp lại link thu hồi link cũ chưa dùng; link mới dùng được', async () => {
  const created = await createElder()
  const oldToken = tokenOf(created.json.data.pairing.url)
  const elderId = created.json.data.elder.id as string
  const again = await api(`/families/${FAMILY}/elders/${elderId}/pairing`, { body: {}, token: adminToken() })
  assert.equal(again.status, 200)
  const newToken = tokenOf(again.json.data.pairing.url)
  assert.notEqual(newToken, oldToken)
  assert.equal(tokens.length, 1)
  assert.equal((await api('/auth/pair/redeem', { body: { token: oldToken } })).status, 401)
  assert.equal((await api('/auth/pair/redeem', { body: { token: newToken } })).status, 200)
})

test('cấp lại link với revoke_sessions=true đăng xuất ông bà khỏi mọi máy', async () => {
  const created = await createElder()
  const elderId = created.json.data.elder.id as string
  await api('/auth/pair/redeem', { body: { token: tokenOf(created.json.data.pairing.url) } })
  assert.equal(refreshRows.filter(r => r.user_id === elderId).length, 1)
  const again = await api(`/families/${FAMILY}/elders/${elderId}/pairing`, { body: { revoke_sessions: true }, token: adminToken() })
  assert.equal(again.status, 200)
  assert.equal(refreshRows.filter(r => r.user_id === elderId).length, 0)
})

test('cấp lại link cho người không phải ông bà do mình quản lý → 404', async () => {
  const r = await api(`/families/${FAMILY}/elders/khong-ton-tai/pairing`, { body: {}, token: adminToken() })
  assert.equal(r.status, 404)
  assert.equal(tokens.length, 0)
})

test('rate limit endpoint công khai: quá 10 lần/10 phút từ cùng 1 IP → 429', async () => {
  let last = 0
  for (let i = 0; i < 11; i++) last = (await api('/auth/pair/redeem', { body: { token: 'x'.repeat(43) }, ip: '203.0.113.9' })).status
  assert.equal(last, 429)
})
