import { test, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-digest-001'
process.env.JWT_SECRET = SECRET

type Dg = typeof import('../src/services/weeklyDigest')
type Routes = typeof import('../src/routes/digest')

const realFetch = globalThis.fetch
let orCalls: Array<{ body: Record<string, any> }> = []
function stubChat(handler: () => Response): void {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (typeof url === 'string' && url.startsWith('https://openrouter.ai/')) { orCalls.push({ body: JSON.parse(String(init?.body ?? '{}')) }); return handler() }
    return realFetch(url, init)
  }) as typeof fetch
}
const chatOk = (content: string, cost = 0.0005) => () =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { cost } }), { status: 200, headers: { 'content-type': 'application/json' } })
function enableDigest(): void { process.env.AI_ENABLED = '1'; process.env.OPENROUTER_API_KEY = 'sk-or-test'; process.env.AI_DIGEST_ENABLED = '1' }
afterEach(() => {
  globalThis.fetch = realFetch; orCalls = []
  for (const k of ['AI_ENABLED', 'OPENROUTER_API_KEY', 'AI_DIGEST_ENABLED', 'WEEKLY_DIGEST_DISABLED', 'AI_MONTHLY_BUDGET_USD']) delete process.env[k]
})

// ── DB giả cho dịch vụ ───────────────────────────────────────────────────────
let elders: Array<{ id: string; name: string | null }>
let meds: Record<string, Array<{ status: string; c: number }>>
let checkins: Record<string, Array<{ status: string; c: number }>>
let activeDays: Record<string, number>
let memCount: number; let greetCount: number
let families: Array<{ family_id: string }>
let existing: Record<string, boolean>
let insertAffected: number
let recipients: Array<{ user_id: string }>
let familyAi: boolean; let spent: number
let calls: { sql: string; params: unknown[] }[]

function handler(sql: string, p: unknown[]): unknown[] {
  if (/SELECT u\.id, u\.name FROM family_members fm INNER JOIN users u/.test(sql)) return elders
  if (/FROM medication_logs WHERE user_id/.test(sql)) return meds[String(p[0])] ?? []
  if (/FROM elder_checkins WHERE user_id/.test(sql)) return checkins[String(p[0])] ?? []
  if (/FROM visit_logs/.test(sql)) return [{ d: activeDays[String(p[0])] ?? 0 }]
  if (/COUNT\(\*\) AS n FROM memories/.test(sql)) return [{ n: memCount }]
  if (/COUNT\(\*\) AS n FROM greetings/.test(sql)) return [{ n: greetCount }]
  if (/SELECT DISTINCT fm\.family_id/.test(sql)) return families
  if (/SELECT id FROM weekly_digests WHERE family_id=\?/.test(sql)) return existing[String(p[0])] ? [{ id: 'old' }] : []
  if (/INSERT IGNORE INTO weekly_digests/.test(sql)) return Object.assign([], { affectedRows: insertAffected })
  if (/SELECT fm\.user_id FROM family_members fm INNER JOIN users u ON u\.id = fm\.user_id\s+WHERE fm\.family_id=\? AND fm\.status='active' AND fm\.role IN/.test(sql)) return recipients
  if (/SELECT ai_enabled FROM families/.test(sql)) return [{ ai_enabled: familyAi ? 1 : 0 }]
  if (/SUM\(cost_usd\)/.test(sql)) return [{ spent }]
  if (/SUM\(units\)/.test(sql)) return [{ used: 0 }]
  return []
}

function load(): Dg {
  calls = mockDb(handler).calls
  for (const m of ['src/services/ai/usage', 'src/utils/notify', 'src/routes/calendar']) fresh(m)
  return fresh<Dg>('src/services/weeklyDigest')
}

beforeEach(() => {
  elders = [{ id: 'e1', name: 'Bà Lan' }]
  meds = { e1: [{ status: 'taken', c: 12 }, { status: 'missed', c: 2 }, { status: 'skipped', c: 1 }] }
  checkins = { e1: [{ status: 'healthy', c: 4 }, { status: 'tired', c: 1 }] }
  activeDays = { e1: 6 }
  memCount = 3; greetCount = 2
  families = [{ family_id: 'f1' }]; existing = {}; insertAffected = 1
  recipients = [{ user_id: 'c1' }, { user_id: 'c2' }]
  familyAi = true; spent = 0
})

const STATS = (over: Partial<import('../src/services/weeklyDigest').DigestStats> = {}): import('../src/services/weeklyDigest').DigestStats => ({
  week_start: '2026-10-05', week_end: '2026-10-11',
  elders: [{ alias: 'ELDER_1', name: 'Bà Lan', meds: { taken: 12, missed: 2, skipped: 1, pct: 80 }, checkins: { healthy: 4, tired: 1, call_me: 0, total: 5 }, active_days: 6 }],
  memories_added: 3, greetings_sent: 2, upcoming: [{ title: 'Giỗ ông', date: '2026-10-14' }], ...over,
})

// ── hàm thuần ────────────────────────────────────────────────────────────────
test('weekRange: 7 ngày kết thúc ở ngày chạy (Chủ Nhật → Thứ Hai..Chủ Nhật)', () => {
  const d = load()
  assert.deepEqual(d.weekRange('2026-10-11'), { start: '2026-10-05', end: '2026-10-11' })
  assert.deepEqual(d.weekRange('2026-03-01'), { start: '2026-02-23', end: '2026-03-01' }, 'qua ranh giới tháng')
})

test('templateText: câu tất định từ số liệu; nhắc gọi hỏi thăm khi có "muốn được gọi" hoặc bỏ lỡ ≥ 3 liều; liệt kê sự kiện sắp tới', () => {
  const d = load()
  const t = d.templateText(STATS())
  assert.match(t, /Tuần qua \(05\/10–11\/10\)/)
  assert.match(t, /Bà Lan: uống thuốc đủ 12\/15 liều \(80%\), bỏ lỡ 2 liều; báo trạng thái 5 lần \(4 lần khỏe, 1 lần hơi mệt, 0 lần muốn được gọi lại\); mở ứng dụng 6\/7 ngày\./)
  assert.match(t, /3 kỷ niệm mới, 2 lời chúc đã gửi/)
  assert.match(t, /Sắp tới: Giỗ ông \(14\/10\)/)
  assert.ok(!t.includes('Nên gọi hỏi thăm'))
  const e = STATS().elders[0]
  assert.match(d.templateText(STATS({ elders: [{ ...e, checkins: { ...e.checkins, call_me: 1, total: 6 } }] })), /Nên gọi hỏi thăm Bà Lan nhé\./)
  assert.match(d.templateText(STATS({ elders: [{ ...e, meds: { taken: 4, missed: 3, skipped: 0, pct: 57 } }] })), /Nên gọi hỏi thăm/)
  const empty = d.templateText(STATS({ elders: [{ ...e, meds: { taken: 0, missed: 0, skipped: 0, pct: null }, checkins: { healthy: 0, tired: 0, call_me: 0, total: 0 }, active_days: 0 }], upcoming: [] }))
  assert.match(empty, /chưa có lịch thuốc nào trong tuần; chưa báo trạng thái lần nào; mở ứng dụng 0\/7 ngày/)
})

test('buildAiPayload: KHÔNG chứa tên, tên thuốc hay tiêu đề sự kiện — chỉ ký hiệu ELDER_n và con số', () => {
  const d = load()
  const json = JSON.stringify(d.buildAiPayload(STATS()))
  assert.ok(!json.includes('Lan') && !json.includes('Giỗ'), json)
  assert.match(json, /"id":"ELDER_1"/)
  assert.match(json, /"su_kien_sap_toi":1/)
})

test('validateAiText: chấp nhận văn bản dùng đúng số liệu + thay ký hiệu bằng tên; từ chối số lạ, từ y khoa, link, ký hiệu lạ, quá ngắn/dài', () => {
  const d = load()
  const s = STATS(); const payload = d.buildAiPayload(s)
  const good = 'Tuần này ELDER_1 uống thuốc khá đều, đạt 80 phần trăm với 12 liều đã uống, và báo 4 lần khỏe. Cả nhà thêm 3 kỷ niệm mới, thật vui!'
  assert.equal(d.validateAiText(good, payload, s.elders), good.replace('ELDER_1', 'Bà Lan'))
  const reject = (t: string): void => assert.equal(d.validateAiText(t, payload, s.elders), null, t.slice(0, 50))
  reject('Tuần này ELDER_1 uống thuốc đạt 95 phần trăm, rất tốt cho sức khỏe của ông bà mình nhé.') // 95 không có trong số liệu
  reject('Tuần này ELDER_1 uống thuốc đều, nhưng có thể bà bị bệnh nên cần theo dõi thêm một chút nhé.')
  reject('Tuần này ELDER_1 nên uống thêm một viên thuốc mỗi ngày để khoẻ hơn, đạt 80 phần trăm rồi.')
  reject('Xem thêm tại https://evil.example/ELDER_1 để biết chi tiết về tình hình tuần qua của ông bà.')
  reject('Tuần này ELDER_2 uống thuốc đạt 80 phần trăm và báo 4 lần khỏe, cả nhà vui lắm đó nhé.') // ký hiệu không tồn tại
  reject('Ngắn quá.')
  reject('Bà khỏe. '.repeat(120))
})

test('validateAiText: chặn các lỗi AI thật đã gặp — sai người đọc, tự gán giới tính, "loại thuốc", bỏ sót người cao tuổi', () => {
  const d = load()
  const s = STATS(); const payload = d.buildAiPayload(s)
  const reject = (t: string): void => assert.equal(d.validateAiText(t, payload, s.elders), null, t.slice(0, 60))
  reject('Cháu chào ông bà ạ! Tuần qua ELDER_1 uống thuốc đạt 80 phần trăm với 12 liều đã uống, báo 4 lần khỏe, cả nhà thêm 3 kỷ niệm.') // nói với ông bà
  reject('Tuần qua bà ELDER_1 uống thuốc đạt 80 phần trăm với 12 liều đã uống và báo 4 lần khỏe, cả nhà thêm 3 kỷ niệm mới thật vui.') // tự thêm "bà"
  reject('Tuần qua ELDER_1 đã uống 12 loại thuốc, đạt 80 phần trăm, báo 4 lần khỏe, cả nhà thêm 3 kỷ niệm mới thật vui nhé các bạn.') // "loại thuốc"
  reject('Tuần qua ELDER_1 uống 12 liều thuốc, tỷ lệ phần trăm là null, báo 4 lần khỏe, cả nhà thêm 3 kỷ niệm mới thật vui nhé các bạn.') // lộ "null"
  reject('Tuần qua ELDER_1 uống 12 liều thuốc, báo 4 lần khỏe. Bạn ấy rất chăm chỉ, cả nhà thêm 3 kỷ niệm mới thật vui nhé các bạn.') // "bạn ấy"
  reject('Cả nhà thêm 3 kỷ niệm mới và gửi 2 lời chúc trong tuần, mọi người đều rất vui và gắn kết với nhau hơn mỗi ngày trôi qua.') // không nhắc ai
})

// ── generateDigestText ───────────────────────────────────────────────────────
test('AI tắt → bản mẫu, không gọi mạng; không có ông bà đủ điều kiện → bản mẫu', async () => {
  const d = load(); stubChat(chatOk('x'))
  const r = await d.generateDigestText('f1', STATS())
  assert.deepEqual([r.source, r.model], ['template', null])
  enableDigest()
  assert.equal((await d.generateDigestText('f1', STATS({ elders: [] }))).source, 'template')
  assert.equal(orCalls.length, 0)
})

test('AI bật + hợp lệ → source ai, tên đã thay lại, prompt KHÔNG chứa tên; ghi chi phí thật', async () => {
  const d = load(); enableDigest()
  stubChat(chatOk('Tuần này ELDER_1 uống thuốc khá đều, đạt 80 phần trăm với 12 liều đã uống, và báo 4 lần khỏe. Cả nhà thêm 3 kỷ niệm mới, thật vui!', 0.0007))
  const r = await d.generateDigestText('f1', STATS())
  assert.equal(r.source, 'ai')
  assert.match(r.text, /^Tuần này Bà Lan uống thuốc/)
  const sent = JSON.stringify(orCalls[0].body.messages)
  assert.ok(!sent.includes('Bà Lan') && !sent.includes('Giỗ ông'), 'không gửi tên/tiêu đề ra ngoài')
  assert.equal(orCalls[0].body.max_tokens, 400)
  const u = calls.find(c => /INSERT INTO ai_usage/.test(c.sql))!
  assert.deepEqual([u.params[2], u.params[4], u.params[6]], ['digest', 'ok', 0.0007])
})

test('AI trả số lạ / lỗi dịch vụ / hết hạn mức / gia đình chưa đồng ý → dùng bản mẫu (và ghi usage error khi đã gọi)', async () => {
  const d = load(); enableDigest()
  stubChat(chatOk('Tuần này ELDER_1 uống thuốc đạt 99 phần trăm, cả nhà thêm 3 kỷ niệm mới, thật là một tuần vui vẻ.'))
  assert.equal((await d.generateDigestText('f1', STATS())).source, 'template')
  assert.equal(calls.filter(c => /INSERT INTO ai_usage/.test(c.sql))[0].params[4], 'error')
  stubChat(() => new Response('{"e":1}', { status: 500 }))
  assert.equal((await d.generateDigestText('f1', STATS())).source, 'template')
  orCalls = []; spent = 10; stubChat(chatOk('x'))
  assert.equal((await d.generateDigestText('f1', STATS())).source, 'template')
  spent = 0; familyAi = false
  assert.equal((await d.generateDigestText('f1', STATS())).source, 'template')
  assert.equal(orCalls.length, 0, 'hết hạn mức/chưa đồng ý → không gọi AI')
})

// ── computeFamilyStats ───────────────────────────────────────────────────────
test('computeFamilyStats: chỉ ông bà đã đồng ý chia sẻ; tính tỷ lệ; mốc thời gian là chuỗi UTC từ giờ VN, không phải Date', async () => {
  const d = load()
  const s = await d.computeFamilyStats('f1', '2026-10-05', '2026-10-11')
  assert.equal(s.elders.length, 1)
  assert.deepEqual(s.elders[0].meds, { taken: 12, missed: 2, skipped: 1, pct: 80 })
  assert.deepEqual(s.elders[0].checkins, { healthy: 4, tired: 1, call_me: 0, total: 5 })
  assert.equal(s.elders[0].active_days, 6)
  assert.deepEqual([s.memories_added, s.greetings_sent], [3, 2])
  const eq = calls.find(c => /SELECT u\.id, u\.name FROM family_members/.test(c.sql))!
  assert.match(eq.sql, /u\.share_health=1 AND u\.health_consent_at IS NOT NULL/)
  const ck = calls.find(c => /FROM elder_checkins/.test(c.sql))!
  assert.deepEqual(ck.params, ['e1', 'f1', '2026-10-04 17:00:00', '2026-10-11 17:00:00'], 'nửa đêm VN = 17:00 UTC hôm trước')
  const act = calls.find(c => /FROM visit_logs/.test(c.sql))!
  assert.match(act.sql, /CONVERT_TZ\(created_at, '\+00:00', '\+07:00'\)/)
  assert.ok(calls.every(c => c.params.every(p => !(p instanceof Date))))
})

test('computeFamilyStats: tuần không có lịch thuốc → pct null, không chia cho 0', async () => {
  const d = load(); meds = {}
  const s = await d.computeFamilyStats('f1', '2026-10-05', '2026-10-11')
  assert.equal(s.elders[0].meds.pct, null)
})

// ── runWeeklyDigest ──────────────────────────────────────────────────────────
test('run: tạo bản tin, lưu theo (gia đình, tuần), chỉ báo con cháu đã bật nhận; không dùng NOW()/CURDATE() cho mốc tuần', async () => {
  const d = load()
  const r = await d.runWeeklyDigest('2026-10-11')
  assert.deepEqual(r, { families: 1, created: 1, notified: 2 })
  const ins = calls.find(c => /INSERT IGNORE INTO weekly_digests/.test(c.sql))!
  assert.equal(ins.params[2], '2026-10-05'); assert.equal(ins.params[5], 'template')
  const rq = calls.find(c => /SELECT fm\.user_id FROM family_members/.test(c.sql))!
  assert.match(rq.sql, /u\.digest_opt_in=1/); assert.match(rq.sql, /u\.role<>'elder'/); assert.match(rq.sql, /fm\.role IN \('admin','member'\)/)
  const notes = calls.filter(c => /INSERT INTO notifications/.test(c.sql))
  assert.equal(notes.length, 2)
  assert.deepEqual(notes.map(n => n.params[1]).sort(), ['c1', 'c2'])
  assert.equal(notes[0].params[3], 'weekly_digest')
})

test('run: idempotent (đã có bản tin tuần → bỏ qua); không có gì để kể → bỏ qua; công tắc tắt khẩn cấp; lỗi 1 gia đình không dừng cả lượt', async () => {
  const d = load()
  existing = { f1: true } // đã có bản tin tuần này của gia đình f1
  assert.equal((await d.runWeeklyDigest('2026-10-11')).created, 0)
  assert.ok(!calls.some(c => /INSERT IGNORE INTO weekly_digests/.test(c.sql)))
  existing = {}; elders = []; memCount = 0; greetCount = 0
  assert.equal((await d.runWeeklyDigest('2026-10-11')).created, 0, 'không ông bà đủ điều kiện, không kỷ niệm/lời chúc → không gửi bản tin rỗng')
  process.env.WEEKLY_DIGEST_DISABLED = '1'
  assert.deepEqual(await d.runWeeklyDigest('2026-10-11'), { families: 0, created: 0, notified: 0 })
  delete process.env.WEEKLY_DIGEST_DISABLED
})

test('run: một gia đình lỗi không làm dừng cả lượt (gia đình sau vẫn được tạo bản tin)', async () => {
  elders = [{ id: 'e1', name: 'Bà Lan' }]; memCount = 1; greetCount = 0
  families = [{ family_id: 'f-bad' }, { family_id: 'f-ok' }]
  calls = mockDb((sql, p) => {
    if (/SELECT id FROM weekly_digests WHERE family_id=\?/.test(sql) && p[0] === 'f-bad') throw new Error('boom')
    return handler(sql, p)
  }).calls
  for (const m of ['src/services/ai/usage', 'src/utils/notify', 'src/routes/calendar']) fresh(m)
  const d = fresh<Dg>('src/services/weeklyDigest')
  const r = await d.runWeeklyDigest('2026-10-11')
  assert.equal(r.created, 1)
  const ins = calls.filter(c => /INSERT IGNORE INTO weekly_digests/.test(c.sql))
  assert.equal(ins.length, 1); assert.equal(ins[0].params[1], 'f-ok')
})

test('run: insert trùng (đua giữa 2 tiến trình, affectedRows=0) → không thông báo lặp', async () => {
  const d = load(); insertAffected = 0
  const r = await d.runWeeklyDigest('2026-10-11')
  assert.deepEqual([r.created, r.notified], [0, 0])
})

// ── routes ───────────────────────────────────────────────────────────────────
let callerRole: 'admin' | 'member' | 'elder' | null
let optIn: number
let digestRows: Array<Record<string, unknown>>
let server: Server
let base = ''
let rCalls: { sql: string; params: unknown[] }[]

before(async () => {
  rCalls = mockDb((sql) => {
    if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
    if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
    if (/FROM weekly_digests WHERE family_id=\?/.test(sql)) return digestRows
    if (/SELECT digest_opt_in FROM users/.test(sql)) return [{ digest_opt_in: optIn }]
    return []
  }).calls
  const mod = fresh<Routes>('src/routes/digest')
  const app = express()
  app.use(express.json())
  app.use('/v1/families', mod.familyDigestRouter)
  app.use('/v1/digest', mod.digestSettingsRouter)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
after(() => server.close())

function api(pth: string, method = 'GET', body?: unknown): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}

test('GET digests: con cháu xem được (stats được parse JSON); ông bà 403; người ngoài gia đình bị chặn', async () => {
  callerRole = 'member'; digestRows = [{ id: 'd1', week_start: '2026-10-05', stats: '{"memories_added":3}', text: 'Tuần qua…', source: 'template', created_at: 'x' }]
  const ok = await api('/families/f1/digests')
  assert.equal(ok.status, 200); assert.deepEqual(ok.json.data.digests[0].stats, { memories_added: 3 })
  callerRole = 'elder'
  assert.equal((await api('/families/f1/digests')).status, 403)
  callerRole = null
  assert.equal((await api('/families/f1/digests')).status, 403)
})

test('settings: mặc định BẬT; đặt true/false; kiểu sai → 400 (không động DB)', async () => {
  optIn = 1
  assert.equal((await api('/digest/settings')).json.data.digest_opt_in, true)
  rCalls.length = 0
  assert.equal((await api('/digest/settings', 'PUT', { digest_opt_in: false })).status, 200)
  const up = rCalls.find(c => /UPDATE users SET digest_opt_in=\?/.test(c.sql))!
  assert.deepEqual(up.params, [0, 'u-me'])
  rCalls.length = 0
  for (const bad of [{}, { digest_opt_in: 'no' }, { digest_opt_in: 1 }]) assert.equal((await api('/digest/settings', 'PUT', bad)).status, 400)
  assert.ok(!rCalls.some(c => /UPDATE users/.test(c.sql)))
})
