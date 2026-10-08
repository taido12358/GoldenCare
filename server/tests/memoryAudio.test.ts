import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import fs from 'fs'
import os from 'os'
import path from 'path'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-audio-0001'
const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-audio-'))
process.env.JWT_SECRET = SECRET
process.env.PUBLIC_BASE_URL = 'https://api.test'
process.env.UPLOADS_DIR = UPLOADS

const FAM = 'f1'
const MID = 'mem-1'
const STATIC = 'https://api.test/static'

let callerRole: 'admin' | 'member' | 'elder' | null
let memoryExists: boolean
let quotaOk: boolean
let audioRow: { created_by: string; audio_url: string; file_size_bytes: number } | null
let tokenRow: { file_name: string; created_by: string | null; expires_at: string } | null
let dbCalls: { sql: string; params: unknown[] }[]

function reset(): void {
  callerRole = 'member'; memoryExists = true; quotaOk = true
  audioRow = { created_by: 'u-elder', audio_url: `${STATIC}/a.webm`, file_size_bytes: 1000 }
  tokenRow = null
}

function handler(sql: string, p: unknown[]): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
  if (/^\s*SELECT id FROM memories WHERE id=\? AND family_id=\?/.test(sql)) return memoryExists ? [{ id: MID }] : []
  if (/UPDATE subscriptions SET storage_used_bytes=storage_used_bytes\+\?/.test(sql)) return Object.assign([], { affectedRows: quotaOk ? 1 : 0 })
  if (/SELECT created_by FROM memory_audio/.test(sql)) return audioRow ? [{ created_by: audioRow.created_by }] : []
  if (/SELECT created_by, audio_url, file_size_bytes FROM memory_audio/.test(sql)) return audioRow ? [audioRow] : []
  if (/FROM memories m LEFT JOIN users u/.test(sql)) return memoryExists ? [{ id: MID, family_id: FAM, title: 'Giỗ ông', creator_id: 'u-elder', creator_name: 'Bà Lan' }] : []
  if (/FROM memory_audio a LEFT JOIN users u/.test(sql)) return [{ id: 'a1', audio_url: `${STATIC}/a.webm`, duration_sec: 95, file_size_bytes: 1000, transcript: 'Ngày xưa…', created_at: 'x', creator_id: 'u-elder', creator_name: 'Bà Lan' }]
  if (/SELECT file_name, created_by, expires_at FROM upload_tokens/.test(sql)) return tokenRow ? [tokenRow] : []
  return []
}

let server: Server
let base = ''

async function api(pth: string, opts: { method?: string; body?: unknown; id?: string; raw?: { type: string; data: Buffer } } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: opts.id ?? 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`, 'X-Forwarded-For': `10.3.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
      ...(opts.raw ? { 'Content-Type': opts.raw.type } : { 'Content-Type': 'application/json' }),
    },
    body: opts.raw ? new Uint8Array(opts.raw.data) : (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
  })
  let json: Record<string, any> = {}
  try { json = await res.json() as Record<string, any> } catch { /* PUT upload trả text 'OK' */ }
  return { status: res.status, json }
}

const good = () => ({ audio_url: `${STATIC}/abc.webm`, duration_sec: 95, file_size_bytes: 120_000, transcript: '  Ngày xưa, bà ở quê…  ' })
const audioPost = (body: unknown, id = 'u-me') => api(`/families/${FAM}/memories/${MID}/audio`, { method: 'POST', body, id })

before(async () => {
  reset()
  dbCalls = mockDb(handler).calls
  const memory = fresh<{ default: express.Router; uploadPresignedRouter: express.Router }>('src/routes/memory')
  const upload = fresh<{ default: express.Router }>('src/routes/upload')
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/families', memory.default)
  app.use('/v1/upload', memory.uploadPresignedRouter)
  app.use('/v1/upload', upload.default)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => { reset(); dbCalls.length = 0 })
after(() => { server.close(); fs.rmSync(UPLOADS, { recursive: true, force: true }) })

test('thêm ghi âm hợp lệ → 201, trừ dung lượng atomic, lưu văn bản đã cắt khoảng trắng', async () => {
  const r = await audioPost(good())
  assert.equal(r.status, 201)
  assert.equal(r.json.data.audio.transcript, 'Ngày xưa, bà ở quê…')
  const quota = dbCalls.find(c => /UPDATE subscriptions SET storage_used_bytes=storage_used_bytes\+\?/.test(c.sql))!
  assert.match(quota.sql, /storage_used_bytes\+\? <= storage_limit_bytes/) // check + cộng trong MỘT câu UPDATE
  assert.deepEqual(quota.params.slice(0, 2), [120_000, FAM])
  const ins = dbCalls.find(c => /INSERT INTO memory_audio/.test(c.sql))!
  assert.equal(ins.params[6], 'Ngày xưa, bà ở quê…')
  assert.equal(ins.params[7], 'u-me') // người ghi âm = người gọi
})

test('ông bà (role elder) cũng thêm được ghi âm', async () => {
  callerRole = 'elder'
  assert.equal((await audioPost(good(), 'u-elder')).status, 201)
})

test('dữ liệu sai → 400 và KHÔNG động vào dung lượng/DB', async () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['URL ngoài máy chủ', { ...good(), audio_url: 'https://evil.example/x.webm' }],
    ['URL nội bộ', { ...good(), audio_url: 'http://mysql:3306/static/x.webm' }],
    ['đuôi không phải ghi âm', { ...good(), audio_url: `${STATIC}/x.jpg` }],
    ['đuôi .html', { ...good(), audio_url: `${STATIC}/x.html` }],
    ['URL quá dài', { ...good(), audio_url: `${STATIC}/${'a'.repeat(600)}.webm` }],
    ['thiếu URL', { ...good(), audio_url: undefined }],
    ['thời lượng 0', { ...good(), duration_sec: 0 }],
    ['thời lượng > 10 phút', { ...good(), duration_sec: 601 }],
    ['thời lượng số thực', { ...good(), duration_sec: 9.5 }],
    ['thời lượng là chuỗi', { ...good(), duration_sec: '95' }],
    ['dung lượng âm', { ...good(), file_size_bytes: -1 }],
    ['dung lượng > 15MB', { ...good(), file_size_bytes: 15 * 1024 * 1024 + 1 }],
    ['văn bản quá dài', { ...good(), transcript: 'x'.repeat(20_001) }],
    ['văn bản sai kiểu', { ...good(), transcript: 42 }],
  ]
  for (const [name, body] of cases) {
    assert.equal((await audioPost(body)).status, 400, name)
  }
  assert.ok(!dbCalls.some(c => /UPDATE subscriptions|INSERT INTO memory_audio/.test(c.sql)))
})

test('hết dung lượng → 413, không ghi dòng nào; kỷ niệm không thuộc gia đình → 404; người ngoài gia đình → 403', async () => {
  quotaOk = false
  assert.equal((await audioPost(good())).status, 413)
  assert.ok(!dbCalls.some(c => /INSERT INTO memory_audio/.test(c.sql)))
  quotaOk = true; memoryExists = false
  assert.equal((await audioPost(good())).status, 404)
  memoryExists = true; callerRole = null
  assert.equal((await audioPost(good())).status, 403)
})

test('sửa văn bản: người ghi âm được; con cháu được; ông bà khác bị 403; dữ liệu sai → 400', async () => {
  const patchT = (t: unknown, id: string) => api(`/families/${FAM}/memories/${MID}/audio/a1`, { method: 'PATCH', body: { transcript: t }, id })
  callerRole = 'elder'
  assert.equal((await patchT('sửa lại', 'u-elder')).status, 200)       // chính người ghi âm
  assert.equal((await patchT('sửa hộ', 'u-other-elder')).status, 403)  // ông bà khác
  callerRole = 'member'
  const ok = await patchT('  Con sửa hộ bà  ', 'u-kid')
  assert.equal(ok.status, 200)
  assert.equal(ok.json.data.transcript, 'Con sửa hộ bà')
  assert.equal((await patchT(123, 'u-kid')).status, 400)
  assert.equal((await patchT('x'.repeat(20_001), 'u-kid')).status, 400)
  audioRow = null
  assert.equal((await patchT('x', 'u-kid')).status, 404)
})

test('xoá ghi âm: người ghi âm hoặc admin; người khác 403; xoá xong giải phóng dung lượng', async () => {
  const del = (id: string) => api(`/families/${FAM}/memories/${MID}/audio/a1`, { method: 'DELETE', id })
  callerRole = 'member'
  assert.equal((await del('u-kid')).status, 403)
  assert.ok(!dbCalls.some(c => /DELETE FROM memory_audio/.test(c.sql)))
  callerRole = 'admin'
  assert.equal((await del('u-admin')).status, 200)
  assert.ok(dbCalls.some(c => /DELETE FROM memory_audio WHERE id=\?/.test(c.sql)))
  const free = dbCalls.find(c => /GREATEST\(0,storage_used_bytes-\?\)/.test(c.sql))!
  assert.deepEqual(free.params, [1000, FAM])
  dbCalls.length = 0; callerRole = 'elder'
  assert.equal((await del('u-elder')).status, 200) // chính người ghi âm (created_by = u-elder)
})

test('chi tiết kỷ niệm trả kèm danh sách ghi âm + văn bản + người ghi âm', async () => {
  const r = await api(`/families/${FAM}/memories/${MID}`)
  assert.equal(r.status, 200)
  const a = r.json.data.memory.audio
  assert.equal(a.length, 1)
  assert.equal(a[0].transcript, 'Ngày xưa…')
  assert.equal(a[0].duration_sec, 95)
  assert.deepEqual(a[0].created_by, { id: 'u-elder', name: 'Bà Lan' })
})

test('presigned: nhận đuôi ghi âm (.webm/.m4a/.ogg), đuôi lạ/nguy hiểm (.svg/.html/.exe/.mp3) → .jpg', async () => {
  const ext = async (file_name: string) => {
    const r = await api('/upload/presigned', { method: 'POST', body: { file_name } })
    assert.equal(r.status, 200)
    return path.extname(r.json.data.file_key as string)
  }
  assert.equal(await ext('story.webm'), '.webm')
  assert.equal(await ext('story.M4A'), '.m4a')
  assert.equal(await ext('story.ogg'), '.ogg')
  assert.equal(await ext('a.jpg'), '.jpg')
  for (const bad of ['x.svg', 'x.html', 'x.exe', 'x.mp3', 'x.js', 'noext']) assert.equal(await ext(bad), '.jpg', bad)
})

test('PUT upload: Content-Type phải KHỚP đuôi file (ghi âm ↔ audio/*, ảnh ↔ image/*), chấp nhận tham số codecs', async () => {
  const put = async (file: string, type: string) => {
    tokenRow = { file_name: file, created_by: 'u-me', expires_at: 'x' }
    return api(`/upload/${file}`, { method: 'PUT', raw: { type, data: Buffer.from('fake-bytes') } })
  }
  assert.equal((await put('a1.webm', 'audio/webm;codecs=opus')).status, 200)
  assert.ok(fs.existsSync(path.join(UPLOADS, 'a1.webm')))
  assert.equal((await put('a2.m4a', 'audio/mp4')).status, 200)
  assert.equal((await put('a3.ogg', 'audio/ogg')).status, 200)
  assert.equal((await put('a4.webm', 'image/jpeg')).status, 415)          // đuôi ghi âm mà gửi kiểu ảnh
  assert.equal((await put('a5.webm', 'video/webm')).status, 415)          // video không được nhận
  assert.equal((await put('a6.jpg', 'audio/webm')).status, 415)           // đuôi ảnh mà gửi kiểu âm thanh
  assert.equal((await put('a7.jpg', 'image/jpeg')).status, 200)
  assert.equal((await put('a8.webm', 'text/html')).status, 415)
  assert.ok(!fs.existsSync(path.join(UPLOADS, 'a4.webm')))
})
