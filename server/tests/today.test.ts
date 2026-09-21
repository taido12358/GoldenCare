import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-today-0001'
process.env.JWT_SECRET = SECRET

const FAM = 'fam-1'
let callerRole: 'admin' | 'member' | 'elder' | null
let targetInFamily: boolean
let shareHealth: number
let logs: Array<Record<string, unknown>>
let record: Record<string, unknown> | null
let dbCalls: { sql: string; params: unknown[] }[]

function reset(): void {
  callerRole = 'member'; targetInFamily = true; shareHealth = 1; record = null
  logs = [
    { id: 'l1', medication_id: 'm1', scheduled_time: '00:00', status: 'pending', taken_at: null, medication_name: 'Amlodipin', dosage: '1 viên', photo_url: null },
    { id: 'l2', medication_id: 'm1', scheduled_time: '23:59', status: 'pending', taken_at: null, medication_name: 'Amlodipin', dosage: '1 viên', photo_url: null },
  ]
}

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT role FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return callerRole ? [{ role: callerRole }] : []
  if (/SELECT u\.id, u\.name, fm\.role, u\.share_health FROM family_members fm/.test(sql)) return targetInFamily ? [{ id: 'u-elder', name: 'Bà Lan', role: 'elder', share_health: shareHealth }] : []
  if (/SELECT id, reminder_times FROM medications/.test(sql)) return [{ id: 'm1', reminder_times: ['00:00', '23:59'] }]
  if (/FROM medication_logs l INNER JOIN medications m/.test(sql)) return logs
  if (/FROM health_records WHERE user_id=\? AND record_date=\?/.test(sql)) return record ? [record] : []
  if (/SELECT COUNT\(\*\) AS n FROM greetings/.test(sql)) return [{ n: 2 }]
  return []
}

let server: Server
let base = ''

async function api(path: string, id = 'u-me'): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` } })
  return { status: res.status, json: await res.json() as Record<string, any> }
}

before(async () => {
  reset()
  dbCalls = mockDb(handler).calls
  const router = fresh<{ default: express.Router }>('src/routes/today').default
  const app = express()
  app.use('/v1/families', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/families`
})
beforeEach(() => { reset(); dbCalls.length = 0 })
after(() => { server.close() })

test('ông bà xem của chính mình → 200, gom thuốc/nước/bước/sự kiện/lời chúc trong 1 lần', async () => {
  const r = await api(`/${FAM}/members/u-me/today`, 'u-me')
  assert.equal(r.status, 200)
  const d = r.json.data
  assert.match(d.date, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(d.person.name, 'Bà Lan')
  assert.equal(d.medications.total, 2)
  assert.equal(d.medications.taken, 0)
  assert.equal(d.medications.next.id, 'l1')            // liều chưa uống sớm nhất
  assert.deepEqual(d.water, { ml: 0, goal_ml: 2000 })  // chưa có bản ghi → mặc định
  assert.equal(d.steps, null)                          // chưa có dữ liệu → ẩn thẻ, không hiện "0 bước"
  assert.ok(Array.isArray(d.events) && d.events.length <= 6)
  assert.equal(d.unread_greetings, 2)
})

test('con cháu xem ông bà → 200 nhưng KHÔNG thấy số lời chúc chưa đọc của ông bà', async () => {
  const r = await api(`/${FAM}/members/u-elder/today`, 'u-me')
  assert.equal(r.status, 200)
  assert.equal(r.json.data.unread_greetings, null)
  assert.ok(!dbCalls.some(c => /FROM greetings/.test(c.sql)), 'không được đếm lời chúc của người khác')
})

test('liều quá giờ được đánh dấu is_overdue (hôm nay), không đánh dấu với ngày khác', async () => {
  const today = await api(`/${FAM}/members/u-me/today`)
  const now = new Date(Date.now() + 7 * 3600_000).toISOString().slice(11, 16)
  if (now !== '00:00') assert.equal(today.json.data.medications.next.is_overdue, true) // 00:00 < giờ hiện tại
  const past = await api(`/${FAM}/members/u-me/today?date=2026-01-01`)
  assert.equal(past.json.data.medications.next.is_overdue, false)
})

test('đã uống hết → next = null; đếm taken/missed đúng', async () => {
  logs = [
    { ...logs[0], status: 'taken', taken_at: '2026-09-22 08:00:00' },
    { ...logs[1], status: 'missed' },
  ]
  const d = (await api(`/${FAM}/members/u-me/today`)).json.data
  assert.equal(d.medications.next, null)
  assert.equal(d.medications.taken, 1)
  assert.equal(d.medications.missed, 1)
})

test('có dữ liệu nước/bước → trả đúng; bước = 0 thì vẫn null', async () => {
  record = { steps: 4200, step_goal: 6000, water_intake_ml: 750, water_goal_ml: 2000 }
  let d = (await api(`/${FAM}/members/u-me/today`)).json.data
  assert.deepEqual(d.water, { ml: 750, goal_ml: 2000 })
  assert.deepEqual(d.steps, { steps: 4200, goal: 6000 })
  record = { steps: 0, step_goal: 8000, water_intake_ml: 0, water_goal_ml: 2000 }
  d = (await api(`/${FAM}/members/u-me/today`)).json.data
  assert.equal(d.steps, null)
})

test('người ngoài gia đình → 403; thành viên không thuộc gia đình → 404; date sai → 400', async () => {
  callerRole = null
  assert.equal((await api(`/${FAM}/members/u-elder/today`)).status, 403)
  callerRole = 'member'; targetInFamily = false
  assert.equal((await api(`/${FAM}/members/u-la/today`)).status, 404)
  targetInFamily = true
  for (const d of ['2026-13-01', 'hom-nay', '2026-9-1', '']) {
    assert.equal((await api(`/${FAM}/members/u-elder/today?date=${encodeURIComponent(d)}`)).status, 400, d)
  }
})

test('chưa đăng nhập → 401; phản hồi không chứa thông tin thanh toán/dung lượng', async () => {
  const res = await fetch(`${base}/${FAM}/members/u-me/today`)
  assert.equal(res.status, 401)
  const body = JSON.stringify((await api(`/${FAM}/members/u-me/today`)).json)
  assert.ok(!/storage|subscription|plan|payment|price/i.test(body))
})

test('người này đã tắt chia sẻ sức khỏe → người khác 403 (code HEALTH_SHARING_OFF), chính chủ vẫn xem được', async () => {
  shareHealth = 0
  const other = await api(`/${FAM}/members/u-elder/today`, 'u-me')
  assert.equal(other.status, 403)
  assert.equal(other.json.code, 'HEALTH_SHARING_OFF')
  assert.ok(!dbCalls.some(c => /FROM medication_logs/.test(c.sql)), 'không được đọc dữ liệu thuốc khi đã tắt chia sẻ')
  const self = await api(`/${FAM}/members/u-elder/today`, 'u-elder')
  assert.equal(self.status, 200)
})
