import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-consent-01'
process.env.JWT_SECRET = SECRET

// Đồng ý chia sẻ sức khỏe (ADR-0010): người khác chỉ truy cập được khi users.share_health=1;
// "lần hoạt động cuối" bị che theo vai trò người xem và theo cờ chia sẻ.
let sharing: boolean
let viewerRole: 'admin' | 'member' | 'elder'
let dbCalls: { sql: string; params: unknown[] }[]

const MEMBERS = () => [
  { id: 'fm1', family_id: 'f1', user_id: 'u-me', role: 'member', name: 'Cháu', share_health: 1, last_active_at: '2026-09-22 08:00:00', contact_phone: null, is_managed: 0 },
  { id: 'fm2', family_id: 'f1', user_id: 'u-elder1', role: 'elder', name: 'Bà Lan', share_health: 1, last_active_at: '2026-09-22 07:30:00', contact_phone: '0901111222', is_managed: 1 },
  { id: 'fm3', family_id: 'f1', user_id: 'u-elder2', role: 'elder', name: 'Ông Tư', share_health: 0, last_active_at: '2026-09-22 06:00:00', contact_phone: null, is_managed: 1 },
]

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/INNER JOIN users u ON u\.id = b\.user_id/.test(sql)) return sharing ? [{ 1: 1 }] : []
  if (/SELECT id, role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return [{ id: 'fm1', role: viewerRole }]
  if (/u\.contact_phone, u\.last_active_at, u\.share_health/.test(sql)) return MEMBERS()
  return []
}

let server: Server
let base = ''

async function api(path: string, opts: { method?: string; body?: unknown; id?: string } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: opts.id ?? 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + path, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Forwarded-For': `10.1.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

before(async () => {
  dbCalls = mockDb(handler).calls
  const health = fresh<{ default: express.Router }>('src/routes/health').default
  const auth = fresh<{ default: express.Router }>('src/routes/auth').default
  const family = fresh<{ default: express.Router }>('src/routes/family').default
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/health', health)
  app.use('/v1/auth', auth)
  app.use('/v1/families', family)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => { sharing = true; viewerRole = 'member'; dbCalls.length = 0 })
after(() => { server.close() })

test('xem sức khỏe của người khác: còn chia sẻ → 200; đã tắt → 403; truy vấn có điều kiện share_health=1', async () => {
  sharing = true
  assert.equal((await api('/health/records/2026-09-22?user_id=u-elder1')).status, 200)
  assert.match(dbCalls.find(c => /INNER JOIN users u ON u\.id = b\.user_id/.test(c.sql))!.sql, /share_health=1/)
  sharing = false
  const r = await api('/health/records/2026-09-22?user_id=u-elder1')
  assert.equal(r.status, 403)
  assert.match(r.json.error, /tắt chia sẻ/)
})

test('xem CỦA CHÍNH MÌNH luôn được, kể cả khi đã tắt chia sẻ', async () => {
  sharing = false
  assert.equal((await api('/health/records/2026-09-22')).status, 200)
  assert.equal((await api('/health/records/2026-09-22?user_id=u-me')).status, 200)
})

test('PUT /auth/me/health-sharing: true/false → 200 và ghi đúng; giá trị sai → 400', async () => {
  for (const share of [true, false]) {
    dbCalls.length = 0
    const r = await api('/auth/me/health-sharing', { method: 'PUT', body: { share } })
    assert.equal(r.status, 200)
    assert.equal(r.json.data.share_health, share)
    const upd = dbCalls.find(c => /UPDATE users SET share_health=\?, health_consent_at=\?/.test(c.sql))!
    assert.equal(upd.params[0], share ? 1 : 0)
    assert.ok(upd.params[1] instanceof Date)
    assert.equal(upd.params[2], 'u-me') // chỉ ghi cho CHÍNH người gọi
  }
  for (const body of [{ share: 'yes' }, { share: 1 }, { share: null }, {}]) {
    assert.equal((await api('/auth/me/health-sharing', { method: 'PUT', body })).status, 400, JSON.stringify(body))
  }
})

test('danh sách thành viên: con cháu thấy lần hoạt động cuối của ông bà đang chia sẻ, KHÔNG thấy người đã tắt', async () => {
  const r = await api('/families/f1/members')
  assert.equal(r.status, 200)
  const byId = Object.fromEntries((r.json.data.members as Array<Record<string, any>>).map(m => [m.user_id, m]))
  assert.equal(byId['u-elder1'].last_active_at, '2026-09-22 07:30:00')
  assert.equal(byId['u-elder1'].contact_phone, '0901111222')
  assert.equal(byId['u-elder2'].last_active_at, null)      // đã tắt chia sẻ
  assert.equal(byId['u-elder2'].share_health, false)
  assert.equal(byId['u-me'].last_active_at, '2026-09-22 08:00:00') // của chính mình
})

test('ông bà xem danh sách thành viên: không thấy lần hoạt động cuối của ai khác, vẫn thấy của mình', async () => {
  viewerRole = 'elder'
  const r = await api('/families/f1/members')
  const byId = Object.fromEntries((r.json.data.members as Array<Record<string, any>>).map(m => [m.user_id, m]))
  assert.equal(byId['u-elder1'].last_active_at, null)
  assert.equal(byId['u-me'].last_active_at, '2026-09-22 08:00:00')
})
