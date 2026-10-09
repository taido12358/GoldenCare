import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-chat-0001'
process.env.JWT_SECRET = SECRET
process.env.PUBLIC_BASE_URL = 'https://api.test'

const FAM = 'f1'
let isMember = true
let otherMembers: { user_id: string }[]
let convRows: Record<string, unknown>[]
let familyRow: Record<string, unknown> | null
let threadRows: Record<string, unknown>[]
let targetInFamily = true
let existingNotif: { id: string }[]
let calls: { sql: string; params: unknown[] }[] = []

function handler(sql: string, p: unknown[]): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return isMember ? [{ role: 'member' }] : []
  if (/FROM family_members fm INNER JOIN users u ON u\.id = fm\.user_id/.test(sql)) return convRows
  if (/FROM greetings t\s+WHERE t\.id =/.test(sql)) return familyRow ? [familyRow] : []
  if (/SELECT user_id FROM family_members WHERE family_id=\? AND user_id<>\?/.test(sql)) return otherMembers
  if (/SELECT user_id FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return targetInFamily ? [{ user_id: p[1] }] : []
  if (/SELECT id FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return [{ id: 'fm-1' }]
  if (/SELECT name FROM users WHERE id=\?/.test(sql)) return [{ name: 'Chị Hoa' }]
  if (/INNER JOIN users s ON g\.sender_id = s\.id\s+WHERE g\.family_id=\? AND g\.batch_id IS NOT NULL/.test(sql)) return threadRows
  if (/FROM greetings g\s+INNER JOIN users s ON g\.sender_id = s\.id\s+INNER JOIN users r/.test(sql)) return threadRows
  if (/FROM notifications\s+WHERE user_id=\? AND type=\?/.test(sql)) return existingNotif
  if (/SELECT g\.id, g\.occasion, g\.content, g\.photo_url, g\.reaction, g\.read_at, g\.created_at,\s+JSON_OBJECT\('id', s\.id/.test(sql) && /WHERE g\.id=\?/.test(sql)) return [{ id: 'g-new', sender: '{"name":"Chị Hoa"}' }]
  if (/UPDATE greetings SET read_at=NOW\(\)/.test(sql)) return Object.assign([], { affectedRows: 3 })
  return []
}

let server: Server
let base = ''
async function api(pth: string, opts: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: 'u-me', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + pth, {
    method: opts.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

before(async () => {
  calls = mockDb(handler).calls
  const chat = fresh<{ greetingChatRouter: express.Router }>('src/routes/greetingChat')
  const greeting = fresh<{ familyGreetingRouter: express.Router }>('src/routes/greeting')
  const app = express()
  app.use(express.json())
  app.use('/v1/families', greeting.familyGreetingRouter)
  app.use('/v1/families', chat.greetingChatRouter)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => {
  calls.length = 0; isMember = true; targetInFamily = true; existingNotif = []
  otherMembers = [{ user_id: 'u-a' }, { user_id: 'u-b' }]
  convRows = []; familyRow = null; threadRows = []
})
after(() => server.close())

test('conversations: người ngoài gia đình bị chặn (403), không truy vấn', async () => {
  isMember = false
  assert.equal((await api(`/families/${FAM}/conversations`)).status, 403)
  assert.ok(!calls.some(c => /FROM family_members fm INNER JOIN users u/.test(c.sql)))
})

test('conversations: số chưa đọc là số, tin 1-1 tách khỏi tin "Cả nhà"; mục Cả nhà luôn có mặt', async () => {
  convRows = [{ id: 'u-a', name: 'A', avatar_url: null, role: 'member', family_role: 'member', last_content: 'xin chào', last_at: '2026-10-09T10:00:00', last_sender_id: 'u-a', last_photo: null, unread: '2' }]
  familyRow = { last_content: 'Chúc cả nhà', last_at: '2026-10-09T09:00:00', last_sender_id: 'u-b', unread: '1' }
  const r = await api(`/families/${FAM}/conversations`)
  assert.equal(r.status, 200)
  assert.equal(r.json.data.conversations[0].unread, 2)
  assert.equal(r.json.data.family_thread.unread, 1)
  const q = calls.find(c => /FROM family_members fm INNER JOIN users u/.test(c.sql))!
  assert.match(q.sql, /g\.batch_id IS NULL/) // 1-1 không lẫn tin cả nhà
  assert.match(q.sql, /fm\.user_id<>\?/) // không tự trò chuyện với chính mình
  assert.equal(q.params[0], FAM)
})

test('conversations: chưa có tin chung nào → family_thread rỗng nhưng vẫn trả về', async () => {
  const r = await api(`/families/${FAM}/conversations`)
  assert.equal(r.json.data.family_thread.unread, 0)
  assert.equal(r.json.data.family_thread.last_content, null)
})

test('thread 1-1: before_id/after_id thành truy vấn con trỏ; id lạ → 400 không chạm DB', async () => {
  threadRows = [{ id: 'g2', sender: '{"id":"u-me"}', receiver: '{"id":"u-a"}' }]
  assert.equal((await api(`/families/${FAM}/members/u-a/greetings?before_id=abc'%20OR%201=1`)).status, 400)
  assert.ok(!calls.some(c => /FROM greetings g\s+INNER JOIN users s/.test(c.sql)))

  const older = await api(`/families/${FAM}/members/u-a/greetings?before_id=11111111-aaaa-bbbb-cccc-222222222222&limit=10`)
  assert.equal(older.status, 200)
  const q1 = calls.find(c => /FROM greetings g\s+INNER JOIN users s/.test(c.sql))!
  assert.match(q1.sql, /\(g\.created_at, g\.id\) < \(SELECT c\.created_at, c\.id FROM greetings c WHERE c\.id=\?\)/)
  assert.ok(q1.params.includes('11111111-aaaa-bbbb-cccc-222222222222'))
  assert.match(q1.sql, /LIMIT 10/)

  calls.length = 0
  await api(`/families/${FAM}/members/u-a/greetings?after_id=11111111-aaaa-bbbb-cccc-222222222222`)
  const q2 = calls.find(c => /FROM greetings g\s+INNER JOIN users s/.test(c.sql))!
  assert.match(q2.sql, /\(g\.created_at, g\.id\) > \(SELECT/)
})

test('đánh dấu đã đọc: chỉ tin 1-1 của đúng cặp trong gia đình này, gửi tới mình', async () => {
  const r = await api(`/families/${FAM}/members/u-a/greetings/read`, { method: 'POST' })
  assert.equal(r.status, 200)
  assert.equal(r.json.data.marked, 3)
  const u = calls.find(c => /UPDATE greetings SET read_at/.test(c.sql))!
  assert.match(u.sql, /family_id=\? AND sender_id=\? AND receiver_id=\? AND batch_id IS NULL/)
  assert.deepEqual(u.params, [FAM, 'u-a', 'u-me'])
})

test('broadcast: mỗi người nhận một dòng chung batch_id, người gửi không tự gửi cho mình; thông báo cho những người khác', async () => {
  const r = await api(`/families/${FAM}/greetings/broadcast`, { method: 'POST', body: { content: '  Chúc cả nhà năm mới  ', occasion: 'Tết Nguyên Đán' } })
  assert.equal(r.status, 201)
  assert.equal(r.json.data.sent, 2)
  const ins = calls.find(c => /INSERT INTO greetings/.test(c.sql))!
  assert.match(ins.sql, /\(\?, \?, \?, \?, \?, \?, \?, \?\), \(\?, \?, \?, \?, \?, \?, \?, \?\)/)
  // mỗi dòng: id, family, sender, receiver, occasion, content, photo, batch
  const rows = [ins.params.slice(0, 8), ins.params.slice(8, 16)]
  assert.deepEqual(rows.map(x => x[3]), ['u-a', 'u-b'])
  assert.ok(rows.every(x => x[2] === 'u-me' && x[5] === 'Chúc cả nhà năm mới' && x[7] === r.json.data.batch_id))
  assert.ok(calls.some(c => /INSERT INTO notifications/.test(c.sql)))
})

test('broadcast: nội dung rỗng / quá dài → 400; gia đình không có ai khác → 400; không ghi DB', async () => {
  assert.equal((await api(`/families/${FAM}/greetings/broadcast`, { method: 'POST', body: { content: '   ' } })).status, 400)
  assert.equal((await api(`/families/${FAM}/greetings/broadcast`, { method: 'POST', body: { content: 'x'.repeat(2001) } })).status, 400)
  otherMembers = []
  assert.equal((await api(`/families/${FAM}/greetings/broadcast`, { method: 'POST', body: { content: 'chào' } })).status, 400)
  assert.ok(!calls.some(c => /INSERT INTO greetings/.test(c.sql)))
})

test('family-thread: mỗi batch một tin (MIN id), phân biệt tin của mình; id lạ → 400', async () => {
  threadRows = [{ id: 'g1', batch_id: 'b1', sender_id: 'u-me', sender: '{"id":"u-me","name":"Tôi"}' }, { id: 'g0', batch_id: 'b0', sender_id: 'u-a', sender: '{"id":"u-a","name":"A"}' }]
  const r = await api(`/families/${FAM}/greetings/family-thread`)
  assert.equal(r.status, 200)
  assert.deepEqual(r.json.data.greetings.map((g: { is_mine: boolean }) => g.is_mine), [true, false])
  const q = calls.find(c => /g\.batch_id IS NOT NULL/.test(c.sql) && /MIN\(x\.id\)/.test(c.sql))!
  assert.match(q.sql, /GROUP BY x\.batch_id/)
  assert.equal((await api(`/families/${FAM}/greetings/family-thread?after_id=x'`)).status, 400)
})

test('gửi 1-1: nội dung quá 2000 ký tự → 400; thông báo gộp theo người gửi (collapse) và có sender_id', async () => {
  const big = await api(`/families/${FAM}/greetings`, { method: 'POST', body: { receiver_id: 'u-a', content: 'x'.repeat(2001) } })
  assert.equal(big.status, 400)

  existingNotif = [{ id: 'n-old' }]
  const ok = await api(`/families/${FAM}/greetings`, { method: 'POST', body: { receiver_id: 'u-a', content: 'Mẹ ăn cơm chưa?' } })
  assert.equal(ok.status, 201)
  // đã có thông báo chưa đọc từ cùng người trong 15 phút → cập nhật dòng cũ, không thêm dòng mới
  assert.ok(calls.some(c => /UPDATE notifications SET title=\?, body=\?, data=\?, created_at=NOW\(\) WHERE id=\?/.test(c.sql)))
  assert.ok(!calls.some(c => /INSERT INTO notifications/.test(c.sql)))
  const up = calls.find(c => /UPDATE notifications SET title/.test(c.sql))!
  assert.match(String(up.params[2]), /"sender_id":"u-me"/)

  calls.length = 0
  existingNotif = []
  await api(`/families/${FAM}/greetings`, { method: 'POST', body: { receiver_id: 'u-a', content: 'Con đây' } })
  assert.ok(calls.some(c => /INSERT INTO notifications/.test(c.sql)), 'chưa có thông báo cũ → thêm mới')
})
