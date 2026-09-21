import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import path from 'path'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-care-0001'
process.env.JWT_SECRET = SECRET
process.env.VAPID_PUBLIC_KEY = 'BPublicKeyForTestsOnly'
process.env.VAPID_PRIVATE_KEY = 'private-key-for-tests-only'
process.env.VAPID_SUBJECT = 'mailto:test@example.com'

// ── web-push giả: ghi lại lần gọi, cho phép giả lập lỗi theo endpoint ──
const sent: Array<{ endpoint: string; payload: string }> = []
let failWith: Record<string, number> = {}
const fakeWebPush = {
  setVapidDetails: () => {},
  sendNotification: async (sub: { endpoint: string }, payload: string) => {
    if (failWith[sub.endpoint]) throw Object.assign(new Error('push failed'), { statusCode: failWith[sub.endpoint] })
    sent.push({ endpoint: sub.endpoint, payload })
  },
}
const wpId = require.resolve('web-push')
require.cache[wpId] = { id: wpId, filename: wpId, loaded: true, exports: fakeWebPush } as unknown as NodeModule

// ── DB giả theo trạng thái ──
type Row = Record<string, unknown>
let dbCalls: { sql: string; params: unknown[] }[]
let person: Row | null
let familyIds: string[]
let recipients: Row[]
let subs: Row[]
let idleRows: Row[]
let dueLogs: Row[]
let stillMissedIds: string[]
let logRow: Row | null

function reset(): void {
  person = { name: 'Bà Lan', share_health: 1 }
  familyIds = ['f1']
  recipients = [{ user_id: 'u-kid' }]
  subs = []
  idleRows = []
  dueLogs = []
  stillMissedIds = []
  logRow = { user_id: 'u-elder', status: 'pending', medication_id: 'm1' }
  sent.length = 0
  failWith = {}
}

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT name, share_health FROM users WHERE id=\?/.test(sql)) return person ? [person] : []
  if (/SELECT family_id FROM family_members WHERE user_id=\?/.test(sql)) return familyIds.map(family_id => ({ family_id }))
  if (/FROM family_members fm INNER JOIN users u ON u\.id = fm\.user_id/.test(sql) && /caregiver|u\.role<>'elder'/.test(sql)) return recipients
  if (/SELECT id, endpoint, p256dh, auth, failed_count FROM push_subscriptions/.test(sql)) return subs
  if (/TIMESTAMPDIFF\(HOUR/.test(sql)) return idleRows
  if (/FROM medication_logs\s+WHERE status='pending'/.test(sql)) return dueLogs
  if (/SELECT id FROM medication_logs WHERE status='missed'/.test(sql)) return stillMissedIds.map(id => ({ id }))
  return []
}

// pool giả cho PUT /health/medications/logs/:id (dùng transaction)
function installFakePool(): void {
  const id = require.resolve(path.join(__dirname, '../src/config/db'))
  const conn = {
    beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {},
    execute: async (sql: string) => [/FOR UPDATE/.test(sql) ? (logRow ? [logRow] : []) : []],
  }
  ;(require.cache[id]!.exports as { pool: unknown }).pool = { getConnection: async () => conn }
}

let server: Server
let base = ''

async function api(p: string, opts: { method?: string; body?: unknown; id?: string; anon?: boolean } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: opts.id ?? 'u-elder', phone: null, role: 'elder' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + p, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(opts.anon ? {} : { Authorization: `Bearer ${token}` }), 'X-Forwarded-For': `10.2.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

const inserts = (): { sql: string; params: unknown[] }[] => dbCalls.filter(c => /INSERT INTO notifications/.test(c.sql))
async function waitFor(pred: () => boolean, ms = 500): Promise<void> {
  const end = Date.now() + ms
  while (!pred() && Date.now() < end) await new Promise(r => setTimeout(r, 10))
}

before(async () => {
  reset()
  dbCalls = mockDb(handler).calls
  installFakePool()
  const health = fresh<{ default: express.Router }>('src/routes/health').default
  const push = fresh<{ default: express.Router }>('src/routes/push').default
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/health', health)
  app.use('/v1/push', push)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => { reset(); dbCalls.length = 0 })
after(() => { server.close() })

// ── Thông báo uống thuốc ──────────────────────────────────────────────────────
test('ông bà bấm "đã uống": báo con cháu 1 lần, chỉ tới người chăm sóc, KHÔNG có tên thuốc', async () => {
  const r = await api('/health/medications/logs/log-1', { method: 'PUT', body: { status: 'taken' } })
  assert.equal(r.status, 200)
  await waitFor(() => inserts().length > 0)
  assert.equal(inserts().length, 1)
  const ins = inserts()[0]
  assert.ok(ins.params.includes('medication_taken'))
  assert.ok(ins.params.includes('Bà Lan đã uống thuốc'))
  assert.ok(ins.params.includes('u-kid'))
  assert.ok(!JSON.stringify(ins.params).includes('Amlodipin'))
  const q = dbCalls.find(c => /u\.role<>'elder'/.test(c.sql))
  assert.ok(q && /fm\.role IN \('admin','member'\)/.test(q.sql), 'phải chỉ lấy con cháu, không lấy ông bà')
})

test('bấm lặp khi đã "taken" → KHÔNG báo lại', async () => {
  logRow = { user_id: 'u-elder', status: 'taken', medication_id: 'm1' }
  assert.equal((await api('/health/medications/logs/log-1', { method: 'PUT', body: { status: 'taken' } })).status, 200)
  await new Promise(r => setTimeout(r, 60))
  assert.equal(inserts().length, 0)
})

test('đổi sang skipped/pending không báo; ông bà đã tắt chia sẻ → không báo', async () => {
  await api('/health/medications/logs/log-1', { method: 'PUT', body: { status: 'skipped' } })
  await new Promise(r => setTimeout(r, 60))
  assert.equal(inserts().length, 0)
  person = { name: 'Bà Lan', share_health: 0 }
  await api('/health/medications/logs/log-1', { method: 'PUT', body: { status: 'taken' } })
  await new Promise(r => setTimeout(r, 60))
  assert.equal(inserts().length, 0)
})

// ── Liều bỏ lỡ ────────────────────────────────────────────────────────────────
test('markOverdueAsMissedWithDetails: chỉ trả liều THẬT SỰ thành missed (ông bà kịp bấm giữa chừng thì không tính)', async () => {
  dueLogs = [
    { id: 'a', user_id: 'u-elder', scheduled_time: '08:00', log_date: '2026-09-22' },
    { id: 'b', user_id: 'u-elder', scheduled_time: '12:00', log_date: '2026-09-22' },
  ]
  stillMissedIds = ['a'] // 'b' đã được ông bà bấm "đã uống" trước khi UPDATE
  const { markOverdueAsMissedWithDetails } = fresh<typeof import('../src/services/medicationLogs')>('src/services/medicationLogs')
  const out = await markOverdueAsMissedWithDetails(2)
  assert.deepEqual(out.map(o => o.id), ['a'])
  assert.match(dbCalls.find(c => /UPDATE medication_logs SET status='missed'/.test(c.sql))!.sql, /status='pending'/)
})

test('notifyMissedDoses: gộp mỗi người 1 thông báo, bỏ liều quá cũ, tôn trọng tắt chia sẻ', async () => {
  const { notifyMissedDoses } = fresh<typeof import('../src/services/careAlerts')>('src/services/careAlerts')
  const missed = [
    { id: '1', user_id: 'u-elder', scheduled_time: '08:00', log_date: '2026-09-22' },
    { id: '2', user_id: 'u-elder', scheduled_time: '12:00', log_date: '2026-09-22' },
    { id: '3', user_id: 'u-old', scheduled_time: '08:00', log_date: '2026-09-10' }, // quá cũ
  ]
  assert.equal(await notifyMissedDoses(missed, '2026-09-22', '2026-09-21'), 1)
  assert.equal(inserts().length, 1)
  assert.ok(inserts()[0].params.includes('medication_missed'))
  assert.ok(inserts()[0].params.includes('Bà Lan chưa uống thuốc'))
  dbCalls.length = 0
  person = { name: 'Bà Lan', share_health: 0 }
  assert.equal(await notifyMissedDoses(missed, '2026-09-22', '2026-09-21'), 0)
  assert.equal(inserts().length, 0)
})

// ── Lâu không hoạt động ───────────────────────────────────────────────────────
test('runInactivityAlerts: báo + ghi last_inactive_alert_at; điều kiện SQL đủ (elder, share_health, 24h, có gia đình)', async () => {
  idleRows = [{ id: 'u-elder', ever_active: 1, idle_hours: 40 }, { id: 'u-new', ever_active: 0, idle_hours: 50 }]
  const { runInactivityAlerts } = fresh<typeof import('../src/services/careAlerts')>('src/services/careAlerts')
  assert.equal(await runInactivityAlerts(36), 2)
  const sel = dbCalls.find(c => /TIMESTAMPDIFF\(HOUR/.test(c.sql))!
  assert.match(sel.sql, /u\.role='elder'/)
  assert.match(sel.sql, /u\.share_health=1/)
  assert.match(sel.sql, /INTERVAL 24 HOUR/)
  assert.match(sel.sql, /EXISTS \(SELECT 1 FROM family_members/)
  assert.deepEqual(sel.params, [36])
  assert.equal(dbCalls.filter(c => /UPDATE users SET last_inactive_alert_at=NOW\(\) WHERE id=\?/.test(c.sql)).length, 2)
  const bodies = inserts().map(i => String(i.params[5]))
  assert.ok(bodies.some(b => /40 giờ/.test(b)))
  assert.ok(bodies.some(b => /quét lại mã QR/.test(b)))
})

test('runInactivityAlerts: ngưỡng 0/âm/NaN → tắt, không truy vấn gì', async () => {
  const { runInactivityAlerts } = fresh<typeof import('../src/services/careAlerts')>('src/services/careAlerts')
  for (const t of [0, -5, NaN]) assert.equal(await runInactivityAlerts(t), 0)
  assert.equal(dbCalls.length, 0)
})

// ── Web Push ──────────────────────────────────────────────────────────────────
test('endpoint push: chỉ https tới dịch vụ push của trình duyệt (chống SSRF)', () => {
  const { isAllowedPushEndpoint } = fresh<typeof import('../src/services/webPush')>('src/services/webPush')
  for (const ok of ['https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/Qx', 'https://wns2-par02p.notify.windows.com/w/?token=1']) {
    assert.equal(isAllowedPushEndpoint(ok), true, ok)
  }
  for (const bad of ['http://fcm.googleapis.com/x', 'https://mysql:3306/', 'https://localhost/x', 'https://127.0.0.1/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x',
    'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'ftp://fcm.googleapis.com/x', 'not a url', '', 42, null, `https://fcm.googleapis.com/${'a'.repeat(2100)}`]) {
    assert.equal(isAllowedPushEndpoint(bad as string), false, String(bad).slice(0, 60))
  }
})

test('pushToUsers: gửi tới mọi thiết bị; 410 → xoá subscription; lỗi khác → tăng failed_count; đủ 5 lần → xoá', async () => {
  subs = [
    { id: 's1', endpoint: 'https://fcm.googleapis.com/ok', p256dh: 'k', auth: 'a', failed_count: 0 },
    { id: 's2', endpoint: 'https://fcm.googleapis.com/gone', p256dh: 'k', auth: 'a', failed_count: 0 },
    { id: 's3', endpoint: 'https://fcm.googleapis.com/flaky', p256dh: 'k', auth: 'a', failed_count: 1 },
    { id: 's4', endpoint: 'https://fcm.googleapis.com/dying', p256dh: 'k', auth: 'a', failed_count: 4 },
  ]
  failWith = { 'https://fcm.googleapis.com/gone': 410, 'https://fcm.googleapis.com/flaky': 500, 'https://fcm.googleapis.com/dying': 500 }
  const { pushToUsers } = fresh<typeof import('../src/services/webPush')>('src/services/webPush')
  await pushToUsers(['u-kid'], { title: 'Bà Lan đã uống thuốc', body: 'Lúc 08:05' })
  assert.deepEqual(sent.map(s => s.endpoint), ['https://fcm.googleapis.com/ok'])
  assert.deepEqual(JSON.parse(sent[0].payload), { title: 'Bà Lan đã uống thuốc', body: 'Lúc 08:05', url: '/notifications' })
  const deleted = dbCalls.filter(c => /DELETE FROM push_subscriptions WHERE id=\?/.test(c.sql)).map(c => c.params[0]).sort()
  assert.deepEqual(deleted, ['s2', 's4'])
  assert.equal(dbCalls.filter(c => /SET failed_count=failed_count\+1/.test(c.sql)).length, 1)
})

test('không cấu hình VAPID → mọi thứ là no-op, không truy vấn DB', async () => {
  const saved = { ...process.env }
  delete process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PRIVATE_KEY; delete process.env.VAPID_SUBJECT
  try {
    const wp = fresh<typeof import('../src/services/webPush')>('src/services/webPush')
    assert.equal(wp.isPushEnabled(), false)
    await wp.pushToUsers(['u-kid'], { title: 'x' })
    assert.equal(dbCalls.length, 0)
    assert.equal(sent.length, 0)
  } finally { Object.assign(process.env, saved) }
})

test('GET /push/public-key công khai; POST /push/subscribe: xác thực, kiểm tra endpoint/khoá, lưu của chính người gọi', async () => {
  const pk = await api('/push/public-key', { anon: true })
  assert.equal(pk.status, 200)
  assert.deepEqual(pk.json.data, { enabled: true, public_key: 'BPublicKeyForTestsOnly' })

  const good = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'BKey', auth: 'authsecret' } }
  assert.equal((await api('/push/subscribe', { method: 'POST', body: good, anon: true })).status, 401)
  for (const bad of [{ ...good, endpoint: 'https://mysql:3306/' }, { ...good, endpoint: 'http://fcm.googleapis.com/x' }, { endpoint: good.endpoint }, { endpoint: good.endpoint, keys: { p256dh: '', auth: 'a' } }, {}]) {
    assert.equal((await api('/push/subscribe', { method: 'POST', body: bad, id: 'u-kid' })).status, 400, JSON.stringify(bad).slice(0, 60))
  }
  assert.equal(dbCalls.filter(c => /INSERT INTO push_subscriptions/.test(c.sql)).length, 0)

  const ok = await api('/push/subscribe', { method: 'POST', body: good, id: 'u-kid' })
  assert.equal(ok.status, 201)
  const ins = dbCalls.find(c => /INSERT INTO push_subscriptions/.test(c.sql))!
  assert.equal(ins.params[1], 'u-kid')
  assert.match(ins.sql, /ON DUPLICATE KEY UPDATE user_id=VALUES\(user_id\)/) // cùng trình duyệt đổi tài khoản → chuyển sang tài khoản mới

  dbCalls.length = 0
  assert.equal((await api('/push/subscribe', { method: 'DELETE', body: { endpoint: good.endpoint }, id: 'u-kid' })).status, 200)
  const del = dbCalls.find(c => /DELETE FROM push_subscriptions WHERE user_id=\? AND endpoint_hash=\?/.test(c.sql))!
  assert.equal(del.params[0], 'u-kid') // chỉ xoá của chính mình
})
