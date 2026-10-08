import { test, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-ai-000001'
process.env.JWT_SECRET = SECRET

type Cfg = typeof import('../src/config/ai')
type Usage = typeof import('../src/services/ai/usage')
type Or = typeof import('../src/services/ai/openrouter')

const realFetch = globalThis.fetch
const ENV_KEYS = ['AI_ENABLED', 'OPENROUTER_API_KEY', 'AI_PHOTO_SUGGEST_ENABLED', 'AI_GREETING_DRAFT_ENABLED', 'AI_DIGEST_ENABLED', 'AI_MONTHLY_BUDGET_USD', 'AI_DAILY_LIMIT_PHOTO']
afterEach(() => { globalThis.fetch = realFetch; for (const k of ENV_KEYS) delete process.env[k] })

function enable(...features: string[]): void {
  process.env.AI_ENABLED = '1'
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  const map: Record<string, string> = { photo: 'AI_PHOTO_SUGGEST_ENABLED', greeting: 'AI_GREETING_DRAFT_ENABLED', digest: 'AI_DIGEST_ENABLED' }
  for (const f of features) process.env[map[f]] = '1'
}

// ── config ────────────────────────────────────────────────────────────────────
test('config: mặc định tắt hết; cần AI_ENABLED + khoá + cờ riêng', () => {
  const c = fresh<Cfg>('src/config/ai')
  assert.equal(c.aiFeatureEnabled('photo'), false)
  process.env.AI_PHOTO_SUGGEST_ENABLED = '1'
  assert.equal(c.aiFeatureEnabled('photo'), false, 'thiếu AI_ENABLED')
  process.env.AI_ENABLED = '1'
  assert.equal(c.aiFeatureEnabled('photo'), false, 'thiếu khoá')
  process.env.OPENROUTER_API_KEY = 'k'
  assert.equal(c.aiFeatureEnabled('photo'), true)
  assert.equal(c.aiFeatureEnabled('greeting'), false, 'cờ khác vẫn tắt')
  assert.deepEqual(c.publicAiFlags(), { photo_suggest: true, greeting_draft: false, digest: false, prescription_scan: false })
})

test('config: trần ngân sách mặc định 10 USD, đọc env, giá trị sai → 10; hạn mức ngày có mặc định', () => {
  const c = fresh<Cfg>('src/config/ai')
  assert.equal(c.monthlyBudgetUsd(), 10)
  process.env.AI_MONTHLY_BUDGET_USD = '3.5'; assert.equal(c.monthlyBudgetUsd(), 3.5)
  process.env.AI_MONTHLY_BUDGET_USD = 'abc'; assert.equal(c.monthlyBudgetUsd(), 10)
  process.env.AI_MONTHLY_BUDGET_USD = '-1'; assert.equal(c.monthlyBudgetUsd(), 10)
  assert.equal(c.dailyLimit('photo'), 20)
  process.env.AI_DAILY_LIMIT_PHOTO = '5'; assert.equal(c.dailyLimit('photo'), 5)
})

// ── usage guard ───────────────────────────────────────────────────────────────
function usage(opts: { aiEnabled?: boolean; spent?: number; used?: number } = {}): { mod: Usage; calls: { sql: string; params: unknown[] }[] } {
  const { calls } = mockDb(sql => {
    if (/FROM families WHERE id=\?/.test(sql)) return opts.aiEnabled === false ? [{ ai_enabled: 0 }] : [{ ai_enabled: 1 }]
    if (/SUM\(cost_usd\)/.test(sql)) return [{ spent: opts.spent ?? 0 }]
    if (/SUM\(units\)/.test(sql)) return [{ used: opts.used ?? 0 }]
    return []
  })
  return { mod: fresh<Usage>('src/services/ai/usage'), calls }
}

test('guard: cờ tắt → 503 và KHÔNG đụng DB', async () => {
  const { mod, calls } = usage()
  const r = await mod.checkAiAllowed('f1', 'photo')
  assert.deepEqual([r.ok, (r as { status: number }).status], [false, 503])
  assert.equal(calls.length, 0)
})

test('guard: gia đình chưa bật AI → 403', async () => {
  enable('photo')
  const { mod } = usage({ aiEnabled: false })
  const r = await mod.checkAiAllowed('f1', 'photo')
  assert.equal((r as { status: number }).status, 403)
})

test('guard: chạm trần ngân sách tháng → 429 (kể cả khi gia đình còn lượt)', async () => {
  enable('photo')
  const { mod } = usage({ spent: 10 })
  const r = await mod.checkAiAllowed('f1', 'photo')
  assert.equal((r as { status: number }).status, 429)
  assert.match((r as { error: string }).error, /tháng/)
})

test('guard: vượt hạn mức ngày → 429; còn lượt → ok; tính theo đơn vị (units)', async () => {
  enable('photo')
  process.env.AI_DAILY_LIMIT_PHOTO = '3'
  let g = usage({ used: 3 }).mod
  assert.equal((await g.checkAiAllowed('f1', 'photo') as { status: number }).status, 429)
  g = usage({ used: 2 }).mod
  assert.equal((await g.checkAiAllowed('f1', 'photo')).ok, true)
  assert.equal((await g.checkAiAllowed('f1', 'photo', 2)).ok, false, '2 đã dùng + 2 > 3')
})

test('AI chép lời đã bị gỡ: không còn cờ stt, không còn route /transcribe, bản ghi âm không bao giờ vào hàng đợi AI', async () => {
  const c = fresh<Cfg>('src/config/ai')
  assert.ok(!('stt' in c.publicAiFlags()))
  process.env.AI_ENABLED = '1'; process.env.OPENROUTER_API_KEY = 'k'; process.env.AI_STT_ENABLED = '1' // dù còn đặt biến cũ trên máy chủ
  assert.ok(!('stt' in c.publicAiFlags()), 'biến AI_STT_ENABLED cũ không còn tác dụng')
  delete process.env.AI_STT_ENABLED
  const memSrc = (await import('fs')).readFileSync(require('path').resolve(__dirname, '../src/routes/memory.ts'), 'utf8')
  assert.ok(!/transcribe|enqueueTranscription|checkAiAllowed/.test(memSrc), 'memory.ts không còn dính AI chép lời')
})

test('guard: truy vấn hạn mức dùng đồng hồ MySQL (NOW/CURDATE), không truyền Date của JS', async () => {
  enable('photo')
  const { mod, calls } = usage()
  await mod.checkAiAllowed('f1', 'photo')
  const q = calls.map(c => c.sql).join('\n')
  assert.match(q, /DATE_FORMAT\(NOW\(\), '%Y-%m-01'\)/)
  assert.match(q, /created_at >= CURDATE\(\)/)
  assert.ok(calls.every(c => c.params.every(p => !(p instanceof Date))))
})

test('recordAiUsage: ghi chi phí thực, hoặc ước lượng khi nhà cung cấp không trả; lỗi → chi phí 0; không bao giờ ném lỗi', async () => {
  const { mod, calls } = usage()
  await mod.recordAiUsage({ familyId: 'f1', userId: 'u1', feature: 'photo', model: 'm', status: 'ok', units: 1, costUsd: 0.002 })
  await mod.recordAiUsage({ familyId: 'f1', userId: 'u1', feature: 'digest', model: 'm', status: 'ok', units: 90, costUsd: null, estimateUsd: 0.009 })
  await mod.recordAiUsage({ familyId: 'f1', userId: 'u1', feature: 'ocr', model: 'm', status: 'error', units: 90, costUsd: 0.5 })
  const costs = calls.filter(c => /INSERT INTO ai_usage/.test(c.sql)).map(c => c.params[6])
  assert.deepEqual(costs, [0.002, 0.009, 0])
  mockDb(() => { throw new Error('db down') })
  const broken = fresh<Usage>('src/services/ai/usage')
  await assert.doesNotReject(broken.recordAiUsage({ familyId: null, userId: null, feature: 'digest', model: null, status: 'ok', units: 1, costUsd: 0 }))
})

// ── OpenRouter client ─────────────────────────────────────────────────────────
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

test('openrouter: thiếu khoá → lỗi, không gọi mạng', async () => {
  let called = false
  globalThis.fetch = (async () => { called = true; return json({}) }) as typeof fetch
  const or = fresh<Or>('src/services/ai/openrouter')
  await assert.rejects(or.orPost('/chat/completions', {}), /OPENROUTER_API_KEY/)
  assert.equal(called, false)
})

test('openrouter: gửi đúng URL/header, trả data + chi phí thực', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  let seen: { url: string; init: RequestInit } | null = null
  globalThis.fetch = (async (url: string, init: RequestInit) => { seen = { url, init }; return json({ choices: [{ message: { content: 'xin chào' } }], usage: { cost: 0.0012 } }) }) as typeof fetch
  const or = fresh<Or>('src/services/ai/openrouter')
  const r = await or.chatCompletion('some/model', [{ role: 'user', content: 'hi' }], { maxTokens: 50 })
  assert.deepEqual(r, { text: 'xin chào', costUsd: 0.0012 })
  assert.equal(seen!.url, 'https://openrouter.ai/api/v1/chat/completions')
  assert.equal((seen!.init.headers as Record<string, string>).Authorization, 'Bearer sk-or-test')
  const body = JSON.parse(String(seen!.init.body))
  assert.equal(body.max_tokens, 50, 'luôn giới hạn token đầu ra')
})

test('openrouter: 500 thử lại 1 lần rồi thành công; 400 không thử lại', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  let n = 0
  globalThis.fetch = (async () => (++n === 1 ? json({ error: 'x' }, 500) : json({ choices: [{ message: { content: 'ok' } }] }))) as typeof fetch
  const or = fresh<Or>('src/services/ai/openrouter')
  assert.equal((await or.chatCompletion('m', [{ role: 'user', content: 'a' }], { maxTokens: 10 })).text, 'ok')
  assert.equal(n, 2)
  n = 0
  globalThis.fetch = (async () => { n++; return json({ error: 'bad' }, 400) }) as typeof fetch
  await assert.rejects(or.orPost('/x', {}), (e: Error & { retryable?: boolean }) => e.name === 'OpenRouterError' && e.retryable === false)
  assert.equal(n, 1)
})

test('openrouter: lỗi mạng liên tục → ném lỗi sau khi hết lượt thử; phản hồi rỗng/không phải JSON → lỗi; lỗi không chứa khoá', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-secret-123'
  let n = 0
  globalThis.fetch = (async () => { n++; throw new Error('ECONNRESET') }) as typeof fetch
  const or = fresh<Or>('src/services/ai/openrouter')
  await assert.rejects(or.orPost('/x', {}, { retries: 1 }), (e: Error) => !e.message.includes('sk-or-secret-123'))
  assert.equal(n, 2)
  globalThis.fetch = (async () => new Response('not json', { status: 200 })) as typeof fetch
  await assert.rejects(or.orPost('/x', {}), /không phải JSON/)
  globalThis.fetch = (async () => json({ choices: [{ message: { content: '  ' } }] })) as typeof fetch
  await assert.rejects(or.chatCompletion('m', [{ role: 'user', content: 'a' }], { maxTokens: 10 }), /rỗng/)
})

test('openrouter: extractCost chỉ nhận số hợp lệ', () => {
  const or = fresh<Or>('src/services/ai/openrouter')
  assert.equal(or.extractCost({ usage: { cost: 0.5 } }), 0.5)
  for (const bad of [null, {}, { usage: {} }, { usage: { cost: '1' } }, { usage: { cost: -1 } }, { usage: { cost: NaN } }]) assert.equal(or.extractCost(bad), null)
})

// ── route /:fid/ai-settings ───────────────────────────────────────────────────
let callerRole: 'admin' | 'member' | 'elder' | null = 'admin'
let aiEnabled = 0
let server: Server
let base = ''
let dbCalls: { sql: string; params: unknown[] }[]

before(async () => {
  dbCalls = mockDb(sql => {
    if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
    if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
    if (/SELECT ai_enabled, ai_enabled_at FROM families/.test(sql)) return [{ ai_enabled: aiEnabled, ai_enabled_at: null }]
    return []
  }).calls
  const router = fresh<{ default: express.Router }>('src/routes/aiSettings').default
  const app = express()
  app.use(express.json())
  app.use('/v1/families', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/families`
})
beforeEach(() => { callerRole = 'admin'; aiEnabled = 0; dbCalls.length = 0 })
after(() => server.close())

function call(method: string, body?: unknown): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(`${base}/f1/ai-settings`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .then(async r => ({ status: r.status, json: await r.json() as Record<string, any> }))
}

test('ai-settings: admin bật/tắt được; ghi đúng cột; giá trị không phải boolean → 400', async () => {
  const on = await call('PUT', { ai_enabled: true })
  assert.equal(on.status, 200)
  assert.ok(dbCalls.some(c => /UPDATE families SET ai_enabled=\?/.test(c.sql) && c.params[0] === 1 && c.params[2] === 'f1'))
  assert.equal((await call('PUT', { ai_enabled: 'yes' })).status, 400)
  assert.equal((await call('PUT', {})).status, 400)
})

test('ai-settings: member không bật được (403), ông bà không xem được (403), người ngoài gia đình bị chặn', async () => {
  callerRole = 'member'
  assert.equal((await call('PUT', { ai_enabled: true })).status, 403)
  assert.ok(!dbCalls.some(c => /UPDATE families/.test(c.sql)))
  assert.equal((await call('GET')).status, 200, 'con cháu xem được')
  callerRole = 'elder'
  assert.equal((await call('GET')).status, 403)
  callerRole = null
  assert.equal((await call('GET')).status, 403)
})

test('ai-settings: GET trả trạng thái gia đình + cờ hệ thống', async () => {
  aiEnabled = 1
  enable('photo')
  const r = await call('GET')
  assert.equal(r.status, 200)
  assert.equal(r.json.data.ai_enabled, true)
  assert.equal(r.json.data.available, true)
  assert.equal(r.json.data.features.photo_suggest, true)
  assert.equal(r.json.data.features.greeting_draft, false)
})
