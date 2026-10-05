import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseReminderTimes, validateReminderTimes } from '../src/utils/reminderTimes'

test('parseReminderTimes: mảng/chuỗi JSON hợp lệ → giữ nguyên các giờ HH:MM', () => {
  assert.deepEqual(parseReminderTimes(['08:00', '20:30']), ['08:00', '20:30'])
  assert.deepEqual(parseReminderTimes('["07:15","21:00"]'), ['07:15', '21:00'])
})

test('parseReminderTimes: dữ liệu hỏng (object, số, chuỗi không phải JSON, null) → [] và không ném lỗi', () => {
  for (const bad of [{ a: 1 }, 5, 'abc', null, undefined, '{"a":1}']) {
    assert.deepEqual(parseReminderTimes(bad), [])
  }
})

test('parseReminderTimes: loại phần tử sai định dạng, giữ phần tử đúng', () => {
  assert.deepEqual(parseReminderTimes(['08:00', '25:00', 'x', 9, '7:5', '23:59']), ['08:00', '23:59'])
})

test('validateReminderTimes: hợp lệ → null; rỗng/sai kiểu/sai giờ → thông báo lỗi', () => {
  assert.equal(validateReminderTimes(['08:00']), null)
  assert.match(String(validateReminderTimes([])), /ít nhất 1 giờ/)
  assert.match(String(validateReminderTimes({ a: 1 })), /ít nhất 1 giờ/)
  assert.match(String(validateReminderTimes('08:00')), /ít nhất 1 giờ/)
  assert.match(String(validateReminderTimes(['08:00', '99:99'])), /không hợp lệ/)
})
