import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'path'
import { loadWebModule } from './webLoader'
import type * as JD from '../../web/src/utils/jumpDate'

const jd = loadWebModule<typeof JD>(path.resolve(__dirname, '../../web/src/utils/jumpDate.ts'))

test('ngày/tháng lấy năm đang xem; hỗ trợ / - . và khoảng trắng', () => {
  for (const s of ['15/3', '15-3', '15.3', '15 3', ' 15 / 03 ']) {
    assert.deepEqual(jd.parseJumpDate(s, 2026), { kind: 'day', year: 2026, month: 3, day: 15, iso: '2026-03-15' }, s)
  }
})

test('ngày đầy đủ; năm 2 chữ số hiểu là 20xx', () => {
  assert.deepEqual(jd.parseJumpDate('08/03/2027', 2026), { kind: 'day', year: 2027, month: 3, day: 8, iso: '2027-03-08' })
  assert.deepEqual(jd.parseJumpDate('1/9/26', 2020), { kind: 'day', year: 2026, month: 9, day: 1, iso: '2026-09-01' })
})

test('tháng/năm và chỉ năm', () => {
  assert.deepEqual(jd.parseJumpDate('3/2026', 2020), { kind: 'month', year: 2026, month: 3 })
  assert.deepEqual(jd.parseJumpDate('12-2025', 2020), { kind: 'month', year: 2025, month: 12 })
  assert.deepEqual(jd.parseJumpDate('2027', 2020), { kind: 'year', year: 2027 })
})

test('không hợp lệ → null (ngày không tồn tại, tháng sai, chữ, năm quá xa, số đơn lẻ ngắn)', () => {
  for (const s of ['', 'abc', '31/2', '30/2/2026', '29/2/2026', '0/3', '15/13', '13/2026', '1/1/1800', '99', '5', '1/2/3/4', '15/x'])
    assert.equal(jd.parseJumpDate(s, 2026), null, JSON.stringify(s))
})

test('năm nhuận: 29/2/2028 hợp lệ', () => {
  assert.equal(jd.parseJumpDate('29/2/2028', 2026)?.kind, 'day')
  assert.equal(jd.parseJumpDate('29/2', 2028)?.kind, 'day')
  assert.equal(jd.parseJumpDate('29/2', 2027), null)
})
