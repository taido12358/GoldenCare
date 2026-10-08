import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import path from 'path'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-tasks-0001'
process.env.JWT_SECRET = SECRET

const FAM = 'fam-1'
type Row = Record<string, unknown>
let callerRole: 'admin' | 'member' | 'elder' | null
let elders: Row[]
let meds: Row[]
let checkins: Row[]
let todos: Row[]
let acks: Row[]
let occurrences: Row[]
let dbCalls: { sql: string; params: unknown[] }[]

function reset(): void {
  callerRole = 'member'
  elders = [{ id: 'u-ba', name: 'Bà Lan' }, { id: 'u-ong', name: 'Ông Tư' }]
  meds = [
    { id: 'l-late', user_id: 'u-ba', scheduled_time: '00:00', status: 'missed', medication_name: 'Amlodipin', dosage: '1 viên' },
    { id: 'l-later', user_id: 'u-ong', scheduled_time: '23:59', status: 'pending', medication_name: 'Metformin', dosage: null },
  ]
  checkins = [{ id: 'u-ba', name: 'Bà Lan', health_status: 'call_me', status_epoch: 1790000000 }]
  todos = [
    { id: 't-far', event_id: 'e-far', title: 'Đặt xe' },
    { id: 't-near', event_id: 'e-near', title: 'Mua hoa' },
  ]
  acks = []
  occurrences = [
    { id: 'e-near', family_id: FAM, title: 'Sinh nhật bà', days_until: 1, is_holiday: false },
    { id: 'e-far', family_id: FAM, title: 'Giỗ tổ', days_until: 9, is_holiday: false },
    { id: 'e-other', family_id: 'fam-2', title: 'Họp mặt nhánh khác', days_until: 2, is_holiday: false },
    { id: 'e-holiday', family_id: FAM, title: 'Tết', days_until: 3, is_holiday: true },
  ]
}

function handler(sql: string, params: unknown[]): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
  if (/FROM family_members fm INNER JOIN users u ON u\.id = fm\.user_id/.test(sql)) return elders
  if (/SELECT id, reminder_times FROM medications/.test(sql)) return []
  if (/FROM medication_logs l INNER JOIN medications m/.test(sql)) return meds
  if (/FROM users u WHERE u\.id IN/.test(sql)) return checkins
  if (/FROM event_todos t/.test(sql)) return todos.filter(t => (params as string[]).includes(String(t.event_id)))
  if (/FROM task_acks a LEFT JOIN users u/.test(sql)) return acks
  return []
}

let server: Server
let base = ''

async function api(method: string, p: string, opts: { id?: string; role?: string } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: opts.id ?? 'u-me', phone: null, role: opts.role ?? 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + p, { method, headers: { Authorization: `Bearer ${token}` } })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

before(async () => {
  reset()
  dbCalls = mockDb(handler).calls
  // getOccurrences (lịch) tự nó cần nhiều truy vấn — thay bằng bản giả, bài test này chỉ kiểm cách nhiệm vụ lọc/gom.
  const calId = require.resolve(path.join(__dirname, '../src/routes/calendar'))
  require.cache[calId] = { id: calId, filename: calId, loaded: true, exports: { getOccurrences: async () => occurrences } } as unknown as NodeModule
  const router = fresh<{ default: express.Router }>('src/routes/homeTasks').default
  const app = express()
  app.use('/v1/families', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/families`
})
beforeEach(() => { reset(); dbCalls.length = 0 })
after(() => { server.close() })

test('con cháu xem nhiệm vụ → gom thuốc của TẤT CẢ ông bà + báo "gọi cho tôi" + việc cần làm sự kiện', async () => {
  const r = await api('GET', `/${FAM}/tasks/today`)
  assert.equal(r.status, 200)
  const keys = r.json.data.tasks.map((t: { key: string }) => t.key)
  assert.ok(keys.includes('med:l-late') && keys.includes('med:l-later'))
  assert.ok(keys.includes('checkin:u-ba:1790000000'))
  assert.ok(keys.includes('todo:t-near') && keys.includes('todo:t-far'))
  const late = r.json.data.tasks.find((t: { key: string }) => t.key === 'med:l-late')
  assert.equal(late.title, 'Nhắc Bà Lan uống Amlodipin')
  assert.equal(late.urgent, true)                       // liều đã missed ⇒ khẩn
  assert.equal(late.completable, 'ack')
  assert.equal(r.json.data.summary.open, r.json.data.tasks.length)
  assert.equal(r.json.data.summary.acked, 0)
})

test('ông bà (vai trò gia đình hoặc tài khoản elder) KHÔNG xem/đánh dấu được nhiệm vụ', async () => {
  callerRole = 'elder'
  assert.equal((await api('GET', `/${FAM}/tasks/today`)).status, 403)
  assert.equal((await api('PUT', `/${FAM}/tasks/med:l-late/ack`)).status, 403)
  callerRole = 'member'
  assert.equal((await api('GET', `/${FAM}/tasks/today`, { role: 'elder' })).status, 403)
})

test('không thuộc gia đình → 403', async () => {
  callerRole = null
  assert.equal((await api('GET', `/${FAM}/tasks/today`)).status, 403)
})

test('chỉ lấy ông bà đang chia sẻ sức khỏe; không có ông bà nào ⇒ không truy vấn thuốc/check-in', async () => {
  elders = []
  const r = await api('GET', `/${FAM}/tasks/today`)
  assert.equal(r.status, 200)
  const elderSql = dbCalls.find(c => /fm\.role='elder'/.test(c.sql))!
  assert.match(elderSql.sql, /u\.share_health=1/)
  assert.ok(!dbCalls.some(c => /FROM medication_logs l/.test(c.sql)), 'không có ông bà thì không đọc nhật ký thuốc')
  assert.ok(!dbCalls.some(c => /health_status IN/.test(c.sql)), 'không có ông bà thì không đọc trạng thái')
  assert.ok(r.json.data.tasks.every((t: { type: string }) => t.type === 'todo'))
})

test('việc cần làm: chỉ sự kiện của chính gia đình, bỏ ngày lễ, gần ngày xếp trước, ghi rõ còn mấy ngày', async () => {
  meds = []; checkins = []
  const r = await api('GET', `/${FAM}/tasks/today`)
  const t = r.json.data.tasks
  assert.deepEqual(t.map((x: { key: string }) => x.key), ['todo:t-near', 'todo:t-far'])
  assert.equal(t[0].subtitle, 'Sinh nhật bà · Ngày mai')
  assert.equal(t[0].urgent, true)
  assert.equal(t[1].subtitle, 'Giỗ tổ · Còn 9 ngày')
  assert.equal(t[1].urgent, false)
  assert.equal(t[0].completable, 'todo')
  // truy vấn việc cần làm chỉ nhận id sự kiện của gia đình này, không có id nhánh khác / ngày lễ
  const todoCall = dbCalls.find(c => /FROM event_todos t/.test(c.sql))!
  assert.deepEqual(new Set(todoCall.params as string[]), new Set(['e-near', 'e-far']))
})

test('dấu "đã nhắc" của cả gia đình: nhiệm vụ chuyển sang acked, kèm tên người nhắc, xuống cuối danh sách', async () => {
  acks = [{ task_key: 'med:l-late', acked_by_name: 'Cháu Minh', acked_at: new Date('2026-10-08T03:00:00Z') }]
  const r = await api('GET', `/${FAM}/tasks/today`)
  const t = r.json.data.tasks
  const late = t.find((x: { key: string }) => x.key === 'med:l-late')
  assert.equal(late.state, 'acked')
  assert.equal(late.acked_by_name, 'Cháu Minh')
  assert.equal(r.json.data.summary.acked, 1)
  assert.equal(t[t.length - 1].key, 'med:l-late')       // việc đã nhắc nằm cuối
  // việc đã mở + khẩn đứng trước việc mở thường
  const firstOpen = t[0]
  assert.equal(firstOpen.state, 'open')
})

test('PUT ack: nhiệm vụ có thật ⇒ ghi 1 dòng (gia đình, khoá, hôm nay, người bấm) + dọn dấu cũ', async () => {
  const r = await api('PUT', `/${FAM}/tasks/${encodeURIComponent('med:l-late')}/ack`)
  assert.equal(r.status, 200)
  const ins = dbCalls.find(c => /INSERT IGNORE INTO task_acks/.test(c.sql))!
  assert.equal(ins.params[0], FAM)
  assert.equal(ins.params[1], 'med:l-late')
  assert.match(String(ins.params[2]), /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(ins.params[3], 'u-me')
  assert.ok(dbCalls.some(c => /DELETE FROM task_acks WHERE task_date < \?/.test(c.sql)))
})

test('PUT ack: khoá lạ / loại todo → 400; nhiệm vụ không còn (ông bà đã uống) → 404, không ghi gì', async () => {
  assert.equal((await api('PUT', `/${FAM}/tasks/${encodeURIComponent('todo:t-near')}/ack`)).status, 400)
  assert.equal((await api('PUT', `/${FAM}/tasks/${encodeURIComponent('med:abc def')}/ack`)).status, 400)
  const gone = await api('PUT', `/${FAM}/tasks/${encodeURIComponent('med:l-khong-co')}/ack`)
  assert.equal(gone.status, 404)
  assert.ok(!dbCalls.some(c => /INSERT IGNORE INTO task_acks/.test(c.sql)))
})

test('PUT ack: check-in cũng đánh dấu được (khoá có epoch)', async () => {
  const r = await api('PUT', `/${FAM}/tasks/${encodeURIComponent('checkin:u-ba:1790000000')}/ack`)
  assert.equal(r.status, 200)
})

test('DELETE ack: bỏ dấu đúng (gia đình, khoá, hôm nay); khoá sai → 400', async () => {
  const ok = await api('DELETE', `/${FAM}/tasks/${encodeURIComponent('med:l-late')}/ack`)
  assert.equal(ok.status, 200)
  const del = dbCalls.find(c => /DELETE FROM task_acks WHERE family_id=\?/.test(c.sql))!
  assert.equal(del.params[0], FAM)
  assert.equal(del.params[1], 'med:l-late')
  assert.equal((await api('DELETE', `/${FAM}/tasks/${encodeURIComponent('../x')}/ack`)).status, 400)
})
