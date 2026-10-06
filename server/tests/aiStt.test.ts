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

const SECRET = 'user-secret-user-secret-user-secret-stt-00001'
const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-stt-'))
process.env.JWT_SECRET = SECRET
process.env.PUBLIC_BASE_URL = 'https://api.test'
process.env.UPLOADS_DIR = UPLOADS
const STATIC = 'https://api.test/static'
const FAM = 'f1'
const MID = 'mem-1'

type Tr = typeof import('../src/services/ai/transcribe')
type Job = typeof import('../src/services/ai/transcribeJob')

const realFetch = globalThis.fetch
let fetchCalls: Array<{ url: string; body: Record<string, any> }> = []
function stubOpenRouter(handler: () => Response): void {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (typeof url === 'string' && url.startsWith('https://openrouter.ai/')) {
      fetchCalls.push({ url, body: JSON.parse(String(init?.body ?? '{}')) })
      return handler()
    }
    return realFetch(url, init)
  }) as typeof fetch
}
const ok = (text: string, extra: Record<string, unknown> = {}) => () =>
  new Response(JSON.stringify({ text, usage: { seconds: 60, cost: 0.0004, ...extra } }), { status: 200, headers: { 'content-type': 'application/json' } })

function enableStt(): void {
  process.env.AI_ENABLED = '1'; process.env.OPENROUTER_API_KEY = 'sk-or-test'; process.env.AI_STT_ENABLED = '1'
}
afterEach(() => {
  globalThis.fetch = realFetch; fetchCalls = []
  for (const k of ['AI_ENABLED', 'OPENROUTER_API_KEY', 'AI_STT_ENABLED', 'AI_DAILY_LIMIT_STT', 'OPENROUTER_STT_MODEL', 'AI_MONTHLY_BUDGET_USD']) delete process.env[k]
})

// ── service thuần ────────────────────────────────────────────────────────────
test('needsAiTranscript: chỉ khi đủ dài VÀ trình duyệt không tạo được chữ đáng kể', () => {
  mockDb(() => [])
  const t = fresh<Tr>('src/services/ai/transcribe')
  assert.equal(t.needsAiTranscript('', 60), true)
  assert.equal(t.needsAiTranscript(null, 60), true)
  assert.equal(t.needsAiTranscript('xin chào', 60), true, 'quá ngắn so với bản ghi')
  assert.equal(t.needsAiTranscript('Ngày xưa bà ở quê rất vui', 60), false, 'đã có chữ từ trình duyệt → không tốn tiền')
  assert.equal(t.needsAiTranscript('', 9), false, 'bản ghi < 10 giây bỏ qua')
  assert.equal(t.needsAiTranscript('   ', 10), true)
})

test('transcribeLocalFile: gửi đúng model/format/base64/language, đọc usage; mặc định model rẻ tính theo giây', async () => {
  mockDb(() => [])
  const t = fresh<Tr>('src/services/ai/transcribe')
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  const file = path.join(UPLOADS, 'a.webm'); fs.writeFileSync(file, Buffer.from('FAKEAUDIO'))
  stubOpenRouter(ok('  Ngày xưa, bà ở quê…  '))
  const r = await t.transcribeLocalFile({ fullPath: file, ext: '.webm' })
  assert.deepEqual([r.text, r.costUsd, r.seconds, r.model], ['Ngày xưa, bà ở quê…', 0.0004, 60, 'openai/whisper-large-v3-turbo'])
  assert.equal(fetchCalls[0].url, 'https://openrouter.ai/api/v1/audio/transcriptions')
  assert.deepEqual(fetchCalls[0].body, { model: 'openai/whisper-large-v3-turbo', input_audio: { data: Buffer.from('FAKEAUDIO').toString('base64'), format: 'webm' }, language: 'vi' })
})

test('transcribeLocalFile: model đổi bằng env; định dạng lạ/rỗng/quá lớn/kết quả rỗng → lỗi, KHÔNG gọi mạng khi đầu vào sai', async () => {
  mockDb(() => [])
  process.env.OPENROUTER_API_KEY = 'sk-or-test'; process.env.OPENROUTER_STT_MODEL = 'qwen/qwen3-asr-0.6b'
  const t = fresh<Tr>('src/services/ai/transcribe')
  const good = path.join(UPLOADS, 'g.m4a'); fs.writeFileSync(good, 'x')
  stubOpenRouter(ok('xin chào'))
  assert.equal((await t.transcribeLocalFile({ fullPath: good, ext: '.m4a' })).model, 'qwen/qwen3-asr-0.6b')
  assert.equal(fetchCalls[0].body.input_audio.format, 'm4a')
  fetchCalls = []
  await assert.rejects(t.transcribeLocalFile({ fullPath: good, ext: '.mp3' }), /không được hỗ trợ/)
  const empty = path.join(UPLOADS, 'e.webm'); fs.writeFileSync(empty, '')
  await assert.rejects(t.transcribeLocalFile({ fullPath: empty, ext: '.webm' }), /Kích thước/)
  const big = path.join(UPLOADS, 'b.webm'); fs.writeFileSync(big, Buffer.alloc(15 * 1024 * 1024 + 1))
  await assert.rejects(t.transcribeLocalFile({ fullPath: big, ext: '.webm' }), /Kích thước/)
  assert.equal(fetchCalls.length, 0)
  stubOpenRouter(ok('   '))
  await assert.rejects(t.transcribeLocalFile({ fullPath: good, ext: '.m4a' }), /Không nhận dạng/)
})

// ── hàng đợi nền ─────────────────────────────────────────────────────────────
function jobHarness(row: { audio_url: string; duration_sec: number } | null, affected = 1) {
  const { calls } = mockDb((sql) => {
    if (/SELECT audio_url, duration_sec FROM memory_audio/.test(sql)) return row ? [row] : []
    if (/^\s*UPDATE memory_audio SET transcript=\?/.test(sql)) return Object.assign([], { affectedRows: affected })
    return []
  })
  // Các module phụ thuộc db phải nạp lại để dùng mock DB MỚI (require.cache giữ bản cũ từ test trước).
  fresh('src/services/ai/usage'); fresh('src/utils/uploadedFile')
  return { calls, job: fresh<Job>('src/services/ai/transcribeJob') }
}

test('job: thành công → ghi chữ nguồn ai/status done, ghi chi phí thực; câu UPDATE không ghi đè chữ manual', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  fs.writeFileSync(path.join(UPLOADS, 'ok.webm'), 'x')
  stubOpenRouter(ok('Chuyện ngày xưa'))
  const { calls, job } = jobHarness({ audio_url: `${STATIC}/ok.webm`, duration_sec: 60 })
  job.enqueueTranscription({ audioId: 'a1', familyId: FAM, userId: 'u1', force: false })
  await job.drainTranscriptionQueue()
  const up = calls.find(c => /^\s*UPDATE memory_audio SET transcript=\?/.test(c.sql))!
  assert.match(up.sql, /transcript_source <> 'manual'/)
  assert.match(up.sql, /\? = 1 OR transcript IS NULL OR transcript = ''/)
  assert.deepEqual([up.params[0], up.params[1], up.params[2], up.params[3], up.params[4]], ['Chuyện ngày xưa', 'openai/whisper-large-v3-turbo', 'a1', FAM, 0])
  const usage = calls.find(c => /INSERT INTO ai_usage/.test(c.sql))!
  assert.deepEqual([usage.params[2], usage.params[4], usage.params[5], usage.params[6]], ['stt', 'ok', 60, 0.0004])
})

test('job: force=true truyền cờ ghi đè (vẫn không đụng manual); người dùng đã sửa tay trong lúc chờ → giữ chữ của họ', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  fs.writeFileSync(path.join(UPLOADS, 'f.webm'), 'x')
  stubOpenRouter(ok('AI text'))
  const { calls, job } = jobHarness({ audio_url: `${STATIC}/f.webm`, duration_sec: 30 }, 0)
  job.enqueueTranscription({ audioId: 'a2', familyId: FAM, userId: 'u1', force: true })
  await job.drainTranscriptionQueue()
  const up = calls.find(c => /^\s*UPDATE memory_audio SET transcript=\?/.test(c.sql))!
  assert.equal(up.params[4], 1)
  assert.ok(calls.some(c => /SET transcript_status='none' WHERE id=\? AND transcript_status='pending'/.test(c.sql)), 'không ghi đè → trả trạng thái none')
})

test('job: lỗi dịch vụ → failed + thông báo thân thiện + ghi usage error (0 chi phí); thiếu file → failed không gọi mạng', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-test'
  fs.writeFileSync(path.join(UPLOADS, 'bad.webm'), 'x')
  stubOpenRouter(() => new Response('{"error":"busy"}', { status: 429 }))
  const h1 = jobHarness({ audio_url: `${STATIC}/bad.webm`, duration_sec: 40 })
  h1.job.enqueueTranscription({ audioId: 'a3', familyId: FAM, userId: 'u1', force: false })
  await h1.job.drainTranscriptionQueue()
  const failed = h1.calls.find(c => /SET transcript_status='failed', transcript_error=\?/.test(c.sql))!
  assert.match(String(failed.params[0]), /bận/)
  const u = h1.calls.find(c => /INSERT INTO ai_usage/.test(c.sql))!
  assert.deepEqual([u.params[4], u.params[6]], ['error', 0])

  fetchCalls = []
  const h2 = jobHarness({ audio_url: `${STATIC}/missing.webm`, duration_sec: 40 })
  h2.job.enqueueTranscription({ audioId: 'a4', familyId: FAM, userId: 'u1', force: false })
  await h2.job.drainTranscriptionQueue()
  assert.ok(h2.calls.some(c => /transcript_status='failed'/.test(c.sql)))
  assert.equal(fetchCalls.length, 0)
})

test('job: bản ghi không thuộc gia đình/không tồn tại → bỏ qua; recoverPending đánh dấu failed', async () => {
  const { calls, job } = jobHarness(null)
  job.enqueueTranscription({ audioId: 'zz', familyId: FAM, userId: 'u1', force: false })
  await job.drainTranscriptionQueue()
  assert.equal(calls.filter(c => /UPDATE memory_audio/.test(c.sql)).length, 0)
  await job.recoverPendingTranscriptions()
  assert.ok(calls.some(c => /SET transcript_status='failed'.*WHERE transcript_status='pending'/.test(c.sql)))
})

// ── routes ───────────────────────────────────────────────────────────────────
let callerRole: 'admin' | 'member' | 'elder' | null
let familyAi: boolean
let spent: number
let usedUnits: number
let audioRow: { created_by: string; duration_sec: number; transcript: string | null; transcript_source: string; transcript_status: string } | null
let dbCalls: { sql: string; params: unknown[] }[]
let server: Server
let base = ''
// Thể hiện hàng đợi mà router đang dùng (fresh() tạo bản mới nên không thể "drain" bằng bản khác).
let routerJob: Job

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
  if (/^\s*SELECT id FROM memories WHERE id=\? AND family_id=\?/.test(sql)) return [{ id: MID }]
  if (/UPDATE subscriptions SET storage_used_bytes=storage_used_bytes\+\?/.test(sql)) return Object.assign([], { affectedRows: 1 })
  if (/SELECT created_by, duration_sec, transcript, transcript_source, transcript_status FROM memory_audio/.test(sql)) return audioRow ? [audioRow] : []
  if (/SELECT created_by FROM memory_audio/.test(sql)) return audioRow ? [{ created_by: audioRow.created_by }] : []
  if (/SELECT ai_enabled FROM families/.test(sql)) return [{ ai_enabled: familyAi ? 1 : 0 }]
  if (/SUM\(cost_usd\)/.test(sql)) return [{ spent }]
  if (/SUM\(units\)/.test(sql)) return [{ used: usedUnits }]
  if (/SELECT audio_url, duration_sec FROM memory_audio/.test(sql)) return [{ audio_url: `${STATIC}/route.webm`, duration_sec: 95 }]
  if (/^\s*UPDATE memory_audio SET transcript=\?, transcript_source=\?/.test(sql)) return Object.assign([], { affectedRows: 1 })
  if (/^\s*UPDATE memory_audio SET transcript=\?, transcript_source='ai'/.test(sql)) return Object.assign([], { affectedRows: 1 })
  return []
}

before(async () => {
  dbCalls = mockDb(handler).calls
  const memory = fresh<{ default: express.Router }>('src/routes/memory')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  routerJob = require('../src/services/ai/transcribeJob') as Job
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/families', memory.default)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
  fs.writeFileSync(path.join(UPLOADS, 'route.webm'), 'x')
})
beforeEach(() => {
  callerRole = 'member'; familyAi = true; spent = 0; usedUnits = 0; dbCalls.length = 0
  audioRow = { created_by: 'u-elder', duration_sec: 95, transcript: null, transcript_source: 'none', transcript_status: 'none' }
})
after(() => { server.close(); fs.rmSync(UPLOADS, { recursive: true, force: true }) })

function api(pth: string, opts: { method?: string; body?: unknown; id?: string } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: opts.id ?? 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }).then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const T = `/families/${FAM}/memories/${MID}/audio/a1/transcribe`
const good = (over: Record<string, unknown> = {}) => ({ audio_url: `${STATIC}/route.webm`, duration_sec: 95, file_size_bytes: 1000, ...over })

test('route transcribe: đủ điều kiện → 202, đặt pending và chạy nền; cờ hệ thống tắt → 503', async () => {
  enableStt(); stubOpenRouter(ok('Chữ do AI'))
  const r = await api(T, { method: 'POST', body: {} })
  assert.equal(r.status, 202)
  assert.equal(r.json.data.transcript_status, 'pending')
  assert.ok(dbCalls.some(c => /SET transcript_status='pending'/.test(c.sql)))
  await routerJob.drainTranscriptionQueue()

  delete process.env.AI_STT_ENABLED
  assert.equal((await api(T, { method: 'POST', body: {} })).status, 503)
})

test('route transcribe: gia đình chưa bật AI → 403; chạm trần ngân sách tháng / hạn mức ngày → 429 (không đặt pending)', async () => {
  enableStt(); familyAi = false
  assert.equal((await api(T, { method: 'POST', body: {} })).status, 403)
  familyAi = true; spent = 10
  assert.equal((await api(T, { method: 'POST', body: {} })).status, 429)
  spent = 0; usedUnits = 560
  assert.equal((await api(T, { method: 'POST', body: {} })).status, 429, '560 + 95 > 600 giây/ngày')
  assert.ok(!dbCalls.some(c => /SET transcript_status='pending'/.test(c.sql)))
})

test('route transcribe: đã sửa tay → 409; đang chạy → 409; đã có chữ cần force; ông bà không chạy cho bản của người khác', async () => {
  enableStt()
  audioRow!.transcript_source = 'manual'; audioRow!.transcript = 'bà sửa'
  assert.equal((await api(T, { method: 'POST', body: { force: true } })).status, 409, 'manual không bao giờ bị AI ghi đè, kể cả force')
  audioRow!.transcript_source = 'none'; audioRow!.transcript = null; audioRow!.transcript_status = 'pending'
  assert.equal((await api(T, { method: 'POST', body: {} })).status, 409)
  audioRow!.transcript_status = 'none'; audioRow!.transcript_source = 'browser'; audioRow!.transcript = 'Chữ từ trình duyệt'
  const noForce = await api(T, { method: 'POST', body: {} })
  assert.equal(noForce.status, 409); assert.equal(noForce.json.code, 'HAS_TRANSCRIPT')
  callerRole = 'elder'; audioRow!.transcript = null
  assert.equal((await api(T, { method: 'POST', body: {}, id: 'u-other-elder' })).status, 403)
  audioRow = null; callerRole = 'member'
  assert.equal((await api(T, { method: 'POST', body: {} })).status, 404)
})

test('POST audio: không có chữ từ trình duyệt + đủ dài + AI bật → tự chạy (pending); có chữ đủ dài hoặc quá ngắn → KHÔNG tốn tiền', async () => {
  enableStt(); stubOpenRouter(ok('Chữ AI'))
  const a = await api(`/families/${FAM}/memories/${MID}/audio`, { method: 'POST', body: good() })
  assert.equal(a.status, 201); assert.equal(a.json.data.audio.transcript_status, 'pending'); assert.equal(a.json.data.audio.transcript_source, 'none')
  const ins = dbCalls.find(c => /INSERT INTO memory_audio/.test(c.sql))!
  assert.deepEqual([ins.params[8], ins.params[9]], ['none', 'pending'])
  await routerJob.drainTranscriptionQueue()

  fetchCalls = []; dbCalls.length = 0
  const b = await api(`/families/${FAM}/memories/${MID}/audio`, { method: 'POST', body: good({ transcript: 'Ngày xưa bà ở quê rất vui và yên bình' }) })
  assert.equal(b.json.data.audio.transcript_status, 'none'); assert.equal(b.json.data.audio.transcript_source, 'browser')
  const c = await api(`/families/${FAM}/memories/${MID}/audio`, { method: 'POST', body: good({ duration_sec: 5 }) })
  assert.equal(c.json.data.audio.transcript_status, 'none')
  await routerJob.drainTranscriptionQueue()
  assert.equal(fetchCalls.length, 0, 'không gọi OpenRouter')
})

test('POST audio: AI tắt hoặc gia đình chưa bật → lưu bình thường, không pending (không lỗi)', async () => {
  const off = await api(`/families/${FAM}/memories/${MID}/audio`, { method: 'POST', body: good() })
  assert.equal(off.status, 201); assert.equal(off.json.data.audio.transcript_status, 'none')
  enableStt(); familyAi = false
  const fam = await api(`/families/${FAM}/memories/${MID}/audio`, { method: 'POST', body: good() })
  assert.equal(fam.status, 201); assert.equal(fam.json.data.audio.transcript_status, 'none')
})

test('PATCH sửa tay → nguồn manual (xoá hết chữ → none)', async () => {
  const r = await api(`/families/${FAM}/memories/${MID}/audio/a1`, { method: 'PATCH', body: { transcript: '  Con sửa hộ bà  ' }, id: 'u-me' })
  assert.equal(r.status, 200); assert.equal(r.json.data.transcript, 'Con sửa hộ bà')
  const up = dbCalls.find(c => /^\s*UPDATE memory_audio SET transcript=\?, transcript_source=\?/.test(c.sql))!
  assert.deepEqual([up.params[0], up.params[1]], ['Con sửa hộ bà', 'manual'])
  dbCalls.length = 0
  await api(`/families/${FAM}/memories/${MID}/audio/a1`, { method: 'PATCH', body: { transcript: '   ' }, id: 'u-me' })
  const clear = dbCalls.find(c => /^\s*UPDATE memory_audio SET transcript=\?, transcript_source=\?/.test(c.sql))!
  assert.deepEqual([clear.params[0], clear.params[1]], [null, 'none'])
})

test('tìm kiếm kỷ niệm khớp cả văn bản "Kể chuyện" (EXISTS memory_audio.transcript) trong cùng phạm vi', async () => {
  await api(`/families/${FAM}/memories/search?q=gi%E1%BB%97`)
  const q = dbCalls.find(c => /FROM memories m/.test(c.sql) && /memory_audio/.test(c.sql))
  assert.ok(q, 'câu tìm kiếm phải chứa EXISTS memory_audio')
  assert.match(q!.sql, /a\.transcript LIKE \?/)
  assert.equal(q!.params.length, 5)
})
