import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mockDb, fresh } from './helpers'

type Med = typeof import('../src/services/medicationLogs')

test('ensureLogsForAllUsers gộp INSERT theo lô, không N+1', async () => {
  const meds = [
    { id: 'm1', user_id: 'u1', reminder_times: '["08:00","20:00"]' },
    { id: 'm2', user_id: 'u1', reminder_times: ['12:00'] },
    { id: 'm3', user_id: 'u2', reminder_times: '["09:00"]' },
  ]
  const { calls } = mockDb(sql => (sql.startsWith('SELECT') ? meds : []))
  const { ensureLogsForAllUsers } = fresh<Med>('src/services/medicationLogs')

  const users = await ensureLogsForAllUsers('2026-09-21')
  assert.equal(users, 2)
  assert.equal(calls.filter(c => c.sql.startsWith('SELECT')).length, 1, 'đúng 1 truy vấn thuốc')
  const inserts = calls.filter(c => c.sql.startsWith('INSERT IGNORE'))
  assert.equal(inserts.length, 1, 'đúng 1 câu INSERT cho 4 dòng log')
  assert.equal(inserts[0].params.length, 4 * 6)
})

test('không có thuốc → không INSERT', async () => {
  const { calls } = mockDb(() => [])
  const { ensureLogsForAllUsers } = fresh<Med>('src/services/medicationLogs')
  assert.equal(await ensureLogsForAllUsers('2026-09-21'), 0)
  assert.equal(calls.filter(c => c.sql.startsWith('INSERT')).length, 0)
})
