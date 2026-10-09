import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { mockDb, fresh } from './helpers'

process.env.JWT_SECRET = 'reminder-test-secret-reminder-test-secret-0001'

type Row = Record<string, unknown>
const FAM = 'f1'
const mkEvent = (id: string, remind: number | null, extra: Row = {}): Row => ({
  id, family_id: FAM, title: `Sự kiện ${id}`, event_type: 'birthday', created_by: 'u-admin',
  solar_date: '2020-10-20', lunar_month: null, lunar_day: null, is_leap_month: 0,
  recurrence: 'yearly', recurrence_interval: 1, recurrence_weekday: null, recurrence_week_of_month: null, recurrence_end_date: null,
  category_id: null, is_private: 0, remind_days_before: remind, remind_morning: 1, notes: null, visibility_scope: 'family', family_name: 'Nhánh',
  category_name: null, category_color: null, category_icon: null, ...extra,
})

let events: Row[]
let logged: Set<string>
// Mock DB dựng MỘT lần: các module nối tiếp (routes/calendar, utils/notify) giữ tham chiếu db đầu tiên trong cache require.
let calls: { sql: string; params: unknown[] }[] = []
let current: (sql: string, p: unknown[]) => unknown[] = () => []

function handler(sql: string, p: unknown[]): unknown[] {
  if (/SELECT DISTINCT f\.id\s+FROM families f/.test(sql)) return [{ id: FAM }]
  if (/SELECT family_group_id FROM families/.test(sql)) return [{ family_group_id: 'g1' }]
  if (/FROM calendar_events e/.test(sql)) return events
  if (/FROM family_members fm JOIN users u/.test(sql)) return [{ user_id: 'u-admin' }, { user_id: 'u-mem' }]
  if (/INSERT IGNORE INTO event_reminder_log/.test(sql)) {
    const key = p.join('|')
    const fresh = !logged.has(key)
    logged.add(key)
    return Object.assign([], { affectedRows: fresh ? 1 : 0 })
  }
  return []
}

calls = mockDb((sql, p) => current(sql, p)).calls
beforeEach(() => { events = []; logged = new Set(); calls.length = 0; current = handler })

async function run(today: string): Promise<number> {
  const svc = fresh<{ runEventReminders: (t?: string) => Promise<number> }>('src/services/eventReminders')
  return svc.runEventReminders(today)
}
const notifications = () => calls.filter(c => /INSERT INTO notifications/.test(c.sql))

test('nhắc đúng khi còn đúng N ngày, gửi cho mọi thành viên (không người lớn tuổi) và dùng loại event_reminder', async () => {
  events = [mkEvent('e1', 3)] // lặp hằng năm 20/10; hôm nay 17/10 → còn 3 ngày
  const sent = await run('2026-10-17')
  assert.equal(sent, 2)
  const n = notifications()
  assert.equal(n.length, 2)
  assert.equal(n[0].params[3], 'event_reminder')
  assert.match(String(n[0].params[4]), /Sắp đến: Sự kiện e1/)
  assert.match(String(n[0].params[5]), /Còn 3 ngày nữa \(20\/10\)/)
  const members = calls.find(c => /FROM family_members fm JOIN users u/.test(c.sql))!
  assert.match(members.sql, /fm\.role <> 'elder' AND u\.role <> 'elder'/)
})

test('không nhắc khi chưa/đã quá đúng ngày, khi "nhắc trước = 0", và không nhắc ngày lễ ảo', async () => {
  events = [mkEvent('e1', 3), mkEvent('e2', 0)]
  assert.equal(await run('2026-10-16'), 0) // còn 4 ngày ≠ 3
  assert.equal(await run('2026-10-18'), 0) // còn 2 ngày ≠ 3
  assert.equal(await run('2026-10-17'), 2) // chỉ e1 (e2: 0 = tắt)
  assert.ok(!notifications().some(c => /e2/.test(String(c.params[4]))))
})

test('chạy lại cùng ngày không nhắc trùng (UNIQUE event_reminder_log); sang ngày xảy ra khác thì nhắc lại', async () => {
  events = [mkEvent('e1', 3)]
  assert.equal(await run('2026-10-17'), 2)
  assert.equal(await run('2026-10-17'), 0)
  // năm sau: cùng sự kiện, lần xảy ra khác → nhắc lại
  assert.equal(await run('2027-10-17'), 2)
})

test('"nhắc trước 1 ngày" ghi "Ngày mai"', async () => {
  events = [mkEvent('e1', 1)]
  await run('2026-10-19')
  assert.match(String(notifications()[0].params[5]), /^Ngày mai \(20\/10\)$/)
})

test('lỗi một gia đình không làm dừng cả lượt', async () => {
  calls = mockDb((sql, p) => {
    if (/SELECT DISTINCT f\.id\s+FROM families f/.test(sql)) return [{ id: 'bad' }, { id: FAM }]
    if (/SELECT family_group_id FROM families/.test(sql) && p[0] === 'bad') throw new Error('boom')
    return handler(sql, p)
  }).calls
  events = [mkEvent('e1', 3)]
  assert.equal(await run('2026-10-17'), 2)
})
