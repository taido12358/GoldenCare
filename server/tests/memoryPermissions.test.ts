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

/** TASK-053/054/055: quyền xoá kỷ niệm, bình luận (ông bà), xoá ảnh/bình luận. */
const SECRET = 'user-secret-user-secret-user-secret-perm-00001'
const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-perm-'))
process.env.JWT_SECRET = SECRET
process.env.PUBLIC_BASE_URL = 'https://api.test'
process.env.UPLOADS_DIR = UPLOADS
const STATIC = 'https://api.test/static'
const FAM = 'f1'
const MID = 'mem-1'

type Role = 'admin' | 'member' | 'elder'
let familyRole: Role | null          // vai trò của người gọi TRONG gia đình
let accountRole: string              // vai trò TÀI KHOẢN của người gọi (users.role)
let memory: { id: string; created_by: string; title: string } | null
let photoBytes: number; let audioBytes: number
let photoRow: { file_size_bytes: number; thumbnail_url: string; original_url: string; uploaded_by: string | null; memory_created_by: string } | null
let commentRow: { user_id: string } | null
let deleteAffected: number
let db: { sql: string; params: unknown[] }[]
let server: Server
let base = ''

function handler(sql: string): unknown[] {
  const s = sql.replace(/\s+/g, ' ')
  if (/SELECT is_locked FROM users/.test(s)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(s)) return familyRole ? [{ role: familyRole }] : []
  if (/SELECT role FROM users WHERE id=\?/.test(s)) return [{ role: accountRole }]
  if (/SELECT name FROM users WHERE id=\?/.test(s)) return [{ name: 'Chị Quản Trị' }]
  if (/SELECT id, created_by, title FROM memories WHERE id=\? AND family_id=\?/.test(s)) return memory ? [memory] : []
  if (/^SELECT id FROM memories WHERE id=\? AND family_id=\?/.test(s)) return memory ? [{ id: memory.id }] : []
  if (/SELECT original_url, thumbnail_url FROM photos WHERE memory_id=\?/.test(s)) return [{ original_url: `${STATIC}/p1.jpg`, thumbnail_url: `${STATIC}/p1t.jpg` }]
  if (/SUM\(file_size_bytes\),0\) AS total FROM photos/.test(s)) return [{ total: photoBytes }]
  if (/SELECT audio_url FROM memory_audio/.test(s)) return [{ audio_url: `${STATIC}/a1.webm` }]
  if (/SUM\(file_size_bytes\),0\) AS total FROM memory_audio/.test(s)) return [{ total: audioBytes }]
  if (/^DELETE FROM memories WHERE id=\? AND family_id=\?/.test(s)) return Object.assign([], { affectedRows: deleteAffected })
  if (/FROM photos p INNER JOIN memories m ON p\.memory_id = m\.id/.test(s)) return photoRow ? [photoRow] : []
  if (/SELECT user_id FROM memory_comments WHERE id=\?/.test(s)) return commentRow ? [commentRow] : []
  if (/FROM memory_comments c INNER JOIN users u/.test(s)) return [{ id: 'c-new', content: 'xin chào', created_at: 'x', user_id: 'u-me', user_name: 'Tôi', user_avatar_url: null }]
  return []
}

before(async () => {
  db = mockDb(handler).calls
  fresh('src/utils/notify')
  const memoryRouter = fresh<{ default: express.Router }>('src/routes/memory').default
  const app = express(); app.set('trust proxy', 1); app.use(express.json()); app.use('/v1/families', memoryRouter)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => {
  familyRole = 'member'; accountRole = 'grandchild'
  memory = { id: MID, created_by: 'u-owner', title: 'Giỗ ông nội' }
  photoBytes = 1000; audioBytes = 500; deleteAffected = 1
  photoRow = { file_size_bytes: 700, thumbnail_url: `${STATIC}/p1t.jpg`, original_url: `${STATIC}/p1.jpg`, uploaded_by: 'u-uploader', memory_created_by: 'u-owner' }
  commentRow = { user_id: 'u-writer' }
  db.length = 0
  for (const f of ['p1.jpg', 'p1t.jpg', 'a1.webm']) fs.writeFileSync(path.join(UPLOADS, f), 'x')
})
after(() => { server.close(); fs.rmSync(UPLOADS, { recursive: true, force: true }) })

function api(pth: string, opts: { method?: string; body?: unknown; id?: string } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: opts.id ?? 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.8.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }).then(async r => ({ status: r.status, json: await r.json().catch(() => ({})) as Record<string, any> }))
}
const M = `/families/${FAM}/memories/${MID}`
const notifs = (): Array<{ sql: string; params: unknown[] }> => db.filter(c => /INSERT INTO notifications/.test(c.sql))
const quota = (): { sql: string; params: unknown[] } | undefined => db.find(c => /GREATEST\(0,storage_used_bytes-\?\)/.test(c.sql))
const exists = (f: string): boolean => fs.existsSync(path.join(UPLOADS, f))

// ── TASK-053: xoá kỷ niệm ────────────────────────────────────────────────────────────────────────
test('xoá kỷ niệm: NGƯỜI TẠO xoá được → trừ đúng dung lượng (ảnh + ghi âm), dọn file, KHÔNG thông báo', async () => {
  const r = await api(M, { method: 'DELETE', id: 'u-owner' })
  assert.equal(r.status, 200)
  assert.deepEqual(quota()!.params, [1500, FAM])
  assert.ok(!exists('p1.jpg') && !exists('p1t.jpg') && !exists('a1.webm'), 'file vật lý bị xoá')
  assert.equal(notifs().length, 0, 'tự xoá thì không báo')
})

test('xoá kỷ niệm: QUẢN TRỊ gia đình xoá được kỷ niệm của người khác → báo cho người tạo (không kèm memory_id)', async () => {
  familyRole = 'admin'
  const r = await api(M, { method: 'DELETE', id: 'u-admin' })
  assert.equal(r.status, 200)
  const n = notifs(); assert.equal(n.length, 1)
  assert.deepEqual([n[0].params[1], n[0].params[2], n[0].params[3]], ['u-owner', FAM, 'memory_deleted'])
  assert.match(String(n[0].params[4]), /Chị Quản Trị đã xoá kỷ niệm "Giỗ ông nội"/)
  assert.equal(n[0].params[6], '{}', 'không có memory_id vì kỷ niệm đã mất')
})

test('xoá kỷ niệm: thành viên thường / ông bà không phải người tạo → 403 với câu báo lỗi ĐÚNG; không xoá gì', async () => {
  for (const role of ['member', 'elder'] as Role[]) {
    familyRole = role; db.length = 0
    const r = await api(M, { method: 'DELETE', id: 'u-other' })
    assert.equal(r.status, 403)
    assert.equal(r.json.error, 'Chỉ người tạo hoặc quản trị gia đình mới xoá được kỷ niệm')
    assert.ok(!db.some(c => /^\s*DELETE FROM memories/.test(c.sql)))
    assert.ok(exists('p1.jpg'))
  }
})

test('xoá kỷ niệm: ông bà xoá được kỷ niệm do CHÍNH MÌNH tạo (server); gia đình khác / không tồn tại → 404; người ngoài → 403', async () => {
  familyRole = 'elder'
  assert.equal((await api(M, { method: 'DELETE', id: 'u-owner' })).status, 200)
  memory = null
  assert.equal((await api(M, { method: 'DELETE', id: 'u-owner' })).status, 404)
  familyRole = null; memory = { id: MID, created_by: 'u-owner', title: 't' }
  assert.equal((await api(M, { method: 'DELETE', id: 'u-out' })).status, 403, 'không thuộc gia đình')
})

test('xoá kỷ niệm: nếu DELETE không ảnh hưởng dòng nào (race) → KHÔNG trừ dung lượng, không xoá file, không thông báo', async () => {
  familyRole = 'admin'; deleteAffected = 0
  await api(M, { method: 'DELETE', id: 'u-admin' })
  assert.equal(quota(), undefined); assert.ok(exists('p1.jpg')); assert.equal(notifs().length, 0)
})

// ── TASK-054: bình luận ──────────────────────────────────────────────────────────────────────────
test('bình luận: Con cháu / Bố mẹ (tài khoản grandchild|parent, vai trò gia đình member|admin) bình luận được', async () => {
  for (const [acc, fam] of [['grandchild', 'member'], ['parent', 'member'], ['grandchild', 'admin']] as Array<[string, Role]>) {
    accountRole = acc; familyRole = fam
    const r = await api(`${M}/comments`, { method: 'POST', body: { content: ' xin chào ' } })
    assert.equal(r.status, 201, `${acc}/${fam}`)
  }
})

test('bình luận: ông bà bị chặn dù xác định bằng vai trò TÀI KHOẢN hoặc vai trò GIA ĐÌNH (kể cả ông bà tự tạo gia đình = admin)', async () => {
  for (const [acc, fam] of [['elder', 'elder'], ['grandchild', 'elder'], ['elder', 'admin'], ['elder', 'member']] as Array<[string, Role]>) {
    accountRole = acc; familyRole = fam; db.length = 0
    const r = await api(`${M}/comments`, { method: 'POST', body: { content: 'chào' } })
    assert.equal(r.status, 403, `${acc}/${fam}`)
    assert.equal(r.json.error, 'Tính năng này dành cho Con cháu')
    assert.ok(!db.some(c => /INSERT INTO memory_comments/.test(c.sql)))
  }
})

test('bình luận: rỗng → 400; người ngoài → 403; báo người tạo kỷ niệm, KHÔNG báo khi tự bình luận', async () => {
  assert.equal((await api(`${M}/comments`, { method: 'POST', body: { content: '   ' } })).status, 400)
  familyRole = null; assert.equal((await api(`${M}/comments`, { method: 'POST', body: { content: 'x' } })).status, 403)
  familyRole = 'member'; db.length = 0
  await api(`${M}/comments`, { method: 'POST', body: { content: 'hay quá' }, id: 'u-me' })
  assert.equal(notifs().length, 1); assert.equal(notifs()[0].params[1], 'u-owner')
  db.length = 0
  await api(`${M}/comments`, { method: 'POST', body: { content: 'tự khen' }, id: 'u-owner' })
  assert.equal(notifs().length, 0)
})

test('xoá bình luận: người viết ✅; QUẢN TRỊ ✅ (kiểm duyệt); thành viên khác 403; không tồn tại 404 (không còn trả 200 giả)', async () => {
  const del = (id: string) => api(`${M}/comments/c1`, { method: 'DELETE', id })
  familyRole = 'member'
  assert.equal((await del('u-writer')).status, 200)
  db.length = 0; assert.equal((await del('u-other')).status, 403)
  assert.ok(!db.some(c => /^\s*DELETE FROM memory_comments/.test(c.sql)), 'không xoá khi bị từ chối')
  familyRole = 'admin'; assert.equal((await del('u-admin')).status, 200)
  commentRow = null; assert.equal((await del('u-writer')).status, 404)
})

// ── TASK-055: xoá ảnh ────────────────────────────────────────────────────────────────────────────
test('xoá ảnh: người TẢI ảnh ✅; người TẠO kỷ niệm ✅; QUẢN TRỊ ✅; thành viên/ông bà khác 403 (không xoá, không trừ dung lượng)', async () => {
  const del = (id: string) => api(`${M}/photos/p1`, { method: 'DELETE', id })
  familyRole = 'member'
  assert.equal((await del('u-uploader')).status, 200)
  assert.deepEqual(quota()!.params, [700, FAM])
  assert.equal((await del('u-owner')).status, 200)
  familyRole = 'admin'; assert.equal((await del('u-admin')).status, 200)
  for (const role of ['member', 'elder'] as Role[]) {
    familyRole = role; db.length = 0
    const r = await del('u-stranger')
    assert.equal(r.status, 403)
    assert.equal(r.json.error, 'Chỉ người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình mới xoá được ảnh')
    assert.ok(!db.some(c => /^\s*DELETE FROM photos/.test(c.sql)) && !quota())
  }
})

test('xoá ảnh: ảnh cũ không có người tải (uploaded_by NULL) chỉ người tạo kỷ niệm / quản trị xoá được; ảnh không tồn tại 404', async () => {
  photoRow = { ...photoRow!, uploaded_by: null }
  familyRole = 'member'
  assert.equal((await api(`${M}/photos/p1`, { method: 'DELETE', id: 'u-stranger' })).status, 403)
  assert.equal((await api(`${M}/photos/p1`, { method: 'DELETE', id: 'u-owner' })).status, 200)
  photoRow = null
  assert.equal((await api(`${M}/photos/p1`, { method: 'DELETE', id: 'u-owner' })).status, 404)
})

test('thêm ảnh vẫn mở cho MỌI thành viên (cộng tác) — không kiểm người tạo', async () => {
  familyRole = 'member'
  const r = await api(`${M}/photos`, { method: 'POST', body: { original_url: `${STATIC}/new.jpg`, file_size_bytes: 0 }, id: 'u-stranger' })
  assert.equal(r.status, 201)
})
