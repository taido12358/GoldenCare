import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-photos-0001'
process.env.JWT_SECRET = SECRET
process.env.PUBLIC_BASE_URL = 'https://api.test'

const FAM = 'f1'
let isMember = true
let photoRows: Record<string, unknown>[] = []
let rangeRows: Record<string, unknown>[] = []
let thumbRows: Record<string, unknown>[] = []
let calls: { sql: string; params: unknown[] }[]

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return isMember ? [{ role: 'member' }] : []
  if (/SELECT family_group_id FROM families/.test(sql)) return [{ family_group_id: 'g1' }]
  if (/FROM photos p\s+JOIN memories m/.test(sql)) return photoRows
  if (/FROM memories m\s+WHERE \(m\.family_id=\?/.test(sql)) return rangeRows
  if (/SELECT memory_id, thumbnail_url FROM photos WHERE memory_id IN/.test(sql)) return thumbRows
  return []
}

let server: Server
let base = ''
const get = async (pth: string) => {
  const token = jwt.sign({ id: 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + pth, { headers: { Authorization: `Bearer ${token}` } })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

before(async () => {
  calls = mockDb(handler).calls
  const memory = fresh<{ default: express.Router }>('src/routes/memory')
  const app = express()
  app.use(express.json())
  app.use('/v1/families', memory.default)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
after(() => server.close())

test('GET /photos: người ngoài gia đình → 403, không truy vấn ảnh', async () => {
  isMember = false; calls.length = 0
  assert.equal((await get(`/families/${FAM}/photos`)).status, 403)
  assert.ok(!calls.some(c => /FROM photos p/.test(c.sql)))
  isMember = true
})

test('GET /photos: phạm vi nhánh + kỷ niệm group, lấy dư 1 dòng để biết còn trang, cắt về đúng limit', async () => {
  calls.length = 0
  photoRows = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, memory_id: 'm1', original_url: 'o', thumbnail_url: 't', date: '2026-03-08', memory_title: 'x' }))
  const r = await get(`/families/${FAM}/photos?limit=3`)
  assert.equal(r.status, 200)
  assert.equal(r.json.data.photos.length, 3)
  assert.equal(r.json.data.pagination.has_more, true)
  const q = calls.find(c => /FROM photos p/.test(c.sql))!
  assert.match(q.sql, /m\.family_id=\? OR \(m\.visibility_scope='group' AND m\.family_group_id=\?\)/)
  assert.match(q.sql, /LIMIT 4 OFFSET 0/)
  assert.deepEqual(q.params, [FAM, 'g1'])
})

test('GET /photos: from/to sai định dạng → 400 (không nội suy vào SQL); hợp lệ → thành tham số', async () => {
  calls.length = 0
  assert.equal((await get(`/families/${FAM}/photos?from=2026-1-1`)).status, 400)
  assert.equal((await get(`/families/${FAM}/photos?to=' OR 1=1`)).status, 400)
  assert.ok(!calls.some(c => /FROM photos p/.test(c.sql)))
  photoRows = []
  const ok = await get(`/families/${FAM}/photos?from=2026-03-01&to=2026-03-31&page=2&limit=10&sort=oldest`)
  assert.equal(ok.status, 200)
  const q = calls.find(c => /FROM photos p/.test(c.sql))!
  assert.deepEqual(q.params, [FAM, 'g1', '2026-03-01', '2026-03-31'])
  assert.match(q.sql, /LIMIT 11 OFFSET 10/)
  assert.match(q.sql, /ASC/)
  assert.equal(ok.json.data.pagination.has_more, false)
})

test('GET /memories/by-range: thiếu/sai ngày hoặc quá 400 ngày → 400, không truy vấn', async () => {
  calls.length = 0
  assert.equal((await get(`/families/${FAM}/memories/by-range`)).status, 400)
  assert.equal((await get(`/families/${FAM}/memories/by-range?from=2026-01-01&to=2026-1-5`)).status, 400)
  assert.equal((await get(`/families/${FAM}/memories/by-range?from=2026-06-01&to=2026-01-01`)).status, 400)
  assert.equal((await get(`/families/${FAM}/memories/by-range?from=2024-01-01&to=2026-01-01`)).status, 400)
  assert.ok(!calls.some(c => /FROM memories m/.test(c.sql)))
})

test('GET /memories/by-range: cùng phạm vi xem; mỗi kỷ niệm tối đa 3 ảnh nhỏ, lấy bằng một truy vấn chung', async () => {
  calls.length = 0
  rangeRows = [{ id: 'm1', title: 'Giỗ ông', event_date: '2026-03-08', cover_photo_url: 'c', photo_count: 5 }, { id: 'm2', title: 'Tết', event_date: '2026-03-09', cover_photo_url: null, photo_count: 0 }]
  thumbRows = ['a', 'b', 'c', 'd'].map(t => ({ memory_id: 'm1', thumbnail_url: t }))
  const r = await get(`/families/${FAM}/memories/by-range?from=2026-03-01&to=2026-03-31`)
  assert.equal(r.status, 200)
  assert.deepEqual(r.json.data.memories[0].thumbnails, ['a', 'b', 'c'])
  assert.deepEqual(r.json.data.memories[1].thumbnails, [])
  const q = calls.find(c => /FROM memories m\s+WHERE/.test(c.sql))!
  assert.match(q.sql, /m\.family_id=\? OR \(m\.visibility_scope='group' AND m\.family_group_id=\?\)/)
  assert.deepEqual(q.params, [FAM, 'g1', '2026-03-01', '2026-03-31'])
  assert.equal(calls.filter(c => /FROM photos WHERE memory_id IN/.test(c.sql)).length, 1)
})
