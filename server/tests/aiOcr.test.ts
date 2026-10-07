import { test, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import fs from 'fs'
import os from 'os'
import path from 'path'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-ocr-00001'
const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-ocr-'))
process.env.JWT_SECRET = SECRET
process.env.PUBLIC_BASE_URL = 'https://api.test'
process.env.UPLOADS_DIR = UPLOADS
const IMG_NAME = 'rx-1.jpg'
const IMG_URL = `https://api.test/static/${IMG_NAME}`
const FAM = 'fam-1'

const realFetch = globalThis.fetch
let orCalls: Array<{ body: Record<string, any> }> = []
function stubChat(handler: () => Response): void {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (typeof url === 'string' && url.startsWith('https://openrouter.ai/')) { orCalls.push({ body: JSON.parse(String(init?.body ?? '{}')) }); return handler() }
    return realFetch(url, init)
  }) as typeof fetch
}
const chatOk = (content: string, cost = 0.0004) => () =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { cost } }), { status: 200, headers: { 'content-type': 'application/json' } })
const RX_JSON = JSON.stringify({ raw_text: 'Amoxicillin 500mg', medications: [{ medication_name: 'Amoxicillin', dosage: '500mg', reminder_times: ['07:00', '19:00'], duration_days: 7, confidence: 'high' }] })

function enableOcr(): void { process.env.AI_ENABLED = '1'; process.env.OPENROUTER_API_KEY = 'sk-or-test'; process.env.AI_OCR_ENABLED = '1' }
afterEach(() => {
  globalThis.fetch = realFetch; orCalls = []
  for (const k of ['AI_ENABLED', 'OPENROUTER_API_KEY', 'AI_OCR_ENABLED', 'AI_DAILY_LIMIT_OCR', 'OPENROUTER_VISION_MODEL']) delete process.env[k]
})

let sharedFamilies: Array<{ family_id: string; ai_enabled: number }>
let spent: number; let usedUnits: number
let dbCalls: { sql: string; params: unknown[] }[]
let server: Server
let base = ''

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/FROM upload_tokens WHERE file_name=\?/.test(sql)) return [{ created_by: 'u-me' }]
  const flat = sql.replace(/\s+/g, ' ')
  if (/INNER JOIN families f ON f\.id = a\.family_id/.test(flat)) return sharedFamilies
  if (/INNER JOIN users u ON u\.id = b\.user_id/.test(flat)) return [{ 1: 1 }]
  if (/SUM\(cost_usd\)/.test(sql)) return [{ spent }]
  if (/SUM\(units\)/.test(sql)) return [{ used: usedUnits }]
  if (/SELECT ai_enabled FROM families/.test(sql)) return [{ ai_enabled: (sharedFamilies.find(f => f.family_id === FAM) ?? sharedFamilies[0])?.ai_enabled ?? 0 }]
  return []
}

before(async () => {
  dbCalls = mockDb(handler).calls
  fresh('src/services/ai/usage'); fresh('src/utils/uploadedFile'); fresh('src/services/visionOcr')
  const router = fresh<{ default: express.Router }>('src/routes/prescription').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json()); app.use('/v1/health', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => {
  sharedFamilies = [{ family_id: FAM, ai_enabled: 1 }]; spent = 0; usedUnits = 0; dbCalls.length = 0
  fs.writeFileSync(path.join(UPLOADS, IMG_NAME), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]))
})
after(() => { server.close(); fs.rmSync(UPLOADS, { recursive: true, force: true }) })

function scan(body: Record<string, unknown> = { user_id: 'u-me', image_url: IMG_URL }): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + '/health/prescriptions/scan-image', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(body),
  }).then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const usageRows = (): Array<{ sql: string; params: unknown[] }> => dbCalls.filter(c => /INSERT INTO ai_usage/.test(c.sql))

test('cờ AI_OCR_ENABLED tắt → 503, KHÔNG gọi model, ảnh còn nguyên (dù đã có khoá OpenRouter)', async () => {
  process.env.AI_ENABLED = '1'; process.env.OPENROUTER_API_KEY = 'sk-or-test' // có khoá nhưng chưa bật tính năng quét
  stubChat(chatOk(RX_JSON))
  const r = await scan()
  assert.equal(r.status, 503); assert.equal(orCalls.length, 0)
  assert.ok(fs.existsSync(path.join(UPLOADS, IMG_NAME)))
})

test('gia đình chưa đồng ý bật AI → 403, không gọi model', async () => {
  enableOcr(); sharedFamilies = [{ family_id: FAM, ai_enabled: 0 }]; stubChat(chatOk(RX_JSON))
  const r = await scan()
  assert.equal(r.status, 403); assert.equal(orCalls.length, 0)
})

test('hết hạn mức ngày hoặc trần tháng → 429, không gọi model', async () => {
  enableOcr(); stubChat(chatOk(RX_JSON))
  usedUnits = 10; assert.equal((await scan()).status, 429)
  usedUnits = 0; spent = 10; assert.equal((await scan()).status, 429)
  assert.equal(orCalls.length, 0)
})

test('thành công: trả thuốc, ghi ai_usage (feature ocr, chi phí thật), xoá ảnh sau khi quét, đặt max_tokens', async () => {
  enableOcr(); stubChat(chatOk(RX_JSON, 0.0004))
  const r = await scan({ user_id: 'u-me', image_url: IMG_URL, family_id: FAM })
  assert.equal(r.status, 201); assert.equal(r.json.data.medications[0].medication_name, 'Amoxicillin')
  assert.equal(orCalls.length, 1); assert.equal(orCalls[0].body.max_tokens, 1500)
  const u = usageRows(); assert.equal(u.length, 1)
  assert.deepEqual([u[0].params[2], u[0].params[4], u[0].params[6]], ['ocr', 'ok', 0.0004])
  assert.ok(!fs.existsSync(path.join(UPLOADS, IMG_NAME)), 'ảnh đơn thuốc bị xoá sau khi trích xong')
})

test('model trả rác → 422, vẫn tính 1 lượt (đã gọi model), giữ ảnh để thử lại', async () => {
  enableOcr(); stubChat(chatOk('xin lỗi tôi không đọc được'))
  const r = await scan()
  assert.equal(r.status, 422)
  const u = usageRows(); assert.equal(u.length, 1); assert.equal(u[0].params[4], 'error')
  assert.ok(fs.existsSync(path.join(UPLOADS, IMG_NAME)))
})

test('lỗi mạng/5xx từ OpenRouter → 422 thân thiện (không lộ chi tiết), có ghi lượt lỗi', async () => {
  enableOcr(); stubChat(() => new Response('boom', { status: 500 }))
  const r = await scan()
  assert.equal(r.status, 422); assert.ok(!/boom|sk-or/.test(JSON.stringify(r.json)))
  assert.equal(usageRows()[0]?.params[4], 'error')
})
