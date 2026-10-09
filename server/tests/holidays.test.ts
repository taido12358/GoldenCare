import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holidaysForYear, holidaysInRange } from '../src/utils/holidays'

const byKey = (year: number) => Object.fromEntries(holidaysForYear(year).map(h => [h.id.split(':')[2], h.solar_date]))

test('có đủ các ngày gia đình hay chúc nhau (8/3, 20/10, 20/11, 14/2, 1/6, 27/7, 22/12)', () => {
  const h = byKey(2026)
  assert.equal(h['quoc-te-phu-nu'], '2026-03-08')
  assert.equal(h['phu-nu-viet-nam'], '2026-10-20')
  assert.equal(h['nha-giao-viet-nam'], '2026-11-20')
  assert.equal(h['valentine'], '2026-02-14')
  assert.equal(h['quoc-te-thieu-nhi'], '2026-06-01')
  assert.equal(h['thuong-binh-liet-si'], '2026-07-27')
  assert.equal(h['quan-doi-nhan-dan'], '2026-12-22')
})

test('Ngày của Mẹ = Chủ nhật thứ 2 tháng 5; Ngày của Cha = Chủ nhật thứ 3 tháng 6 (nhiều năm)', () => {
  // 2026: 1/5 là thứ Sáu → CN đầu 3/5, thứ hai 10/5; 1/6 là thứ Hai → CN 7, 14, 21/6
  assert.equal(byKey(2026)['ngay-cua-me'], '2026-05-10')
  assert.equal(byKey(2026)['ngay-cua-cha'], '2026-06-21')
  // 2027: 1/5 là thứ Bảy → CN đầu 2/5, thứ hai 9/5; 1/6 là thứ Ba → CN 6, 13, 20/6
  assert.equal(byKey(2027)['ngay-cua-me'], '2027-05-09')
  assert.equal(byKey(2027)['ngay-cua-cha'], '2027-06-20')
  for (const y of [2024, 2025, 2026, 2027, 2028, 2029, 2030]) {
    for (const k of ['ngay-cua-me', 'ngay-cua-cha']) {
      assert.equal(new Date(byKey(y)[k] + 'T00:00:00Z').getUTCDay(), 0, `${k} ${y} phải là Chủ nhật`)
    }
  }
})

test('ngày âm lịch mới: Đoan Ngọ (5/5) và Ông Công Ông Táo (23/12) — kể cả khi xem đầu năm dương kế tiếp', () => {
  const doan = holidaysInRange('2026-05-01', '2026-07-31').find(h => h.id.endsWith(':doan-ngo'))
  assert.ok(doan, 'Đoan Ngọ phải có trong tháng 5–7')
  assert.equal(doan!.lunar_month, 5)
  // 23 tháng Chạp của năm âm 2026 rơi vào tháng 1–2/2027: trước đây xem riêng năm 2027 sẽ bỏ sót vì chỉ sinh theo năm 2027
  const tao = holidaysInRange('2027-01-01', '2027-02-28').filter(h => h.id.endsWith(':ong-tao'))
  assert.equal(tao.length, 1)
  assert.ok(tao[0].solar_date >= '2027-01-01' && tao[0].solar_date <= '2027-02-28')
  assert.equal(tao[0].lunar_day, 23)
})

test('holidaysInRange: không trùng id và không lọt ngày ngoài khoảng', () => {
  const list = holidaysInRange('2026-01-01', '2026-12-31')
  const ids = list.map(h => h.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(list.every(h => h.solar_date >= '2026-01-01' && h.solar_date <= '2026-12-31'))
  assert.ok(list.length >= 20)
})
