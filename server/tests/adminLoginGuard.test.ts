import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  checkLoginAllowed, recordLoginFailure, recordLoginSuccess, resetLoginGuard,
  PER_IP_MAX, GLOBAL_MAX, WINDOW_MS,
} from '../src/services/adminLoginGuard'

beforeEach(() => resetLoginGuard())

test('chưa sai lần nào → cho phép', () => {
  assert.deepEqual(checkLoginAllowed('1.1.1.1', 1000), { allowed: true, retryAfterSec: 0 })
})

test(`sai ${PER_IP_MAX} lần từ 1 IP → khoá IP đó, IP khác vẫn được`, () => {
  const t = 1_000_000
  for (let i = 0; i < PER_IP_MAX - 1; i++) recordLoginFailure('1.1.1.1', t + i)
  assert.equal(checkLoginAllowed('1.1.1.1', t + 10).allowed, true)
  recordLoginFailure('1.1.1.1', t + 20)
  const blocked = checkLoginAllowed('1.1.1.1', t + 30)
  assert.equal(blocked.allowed, false)
  assert.ok(blocked.retryAfterSec > 0)
  assert.equal(checkLoginAllowed('2.2.2.2', t + 30).allowed, true)
})

test('hết cửa sổ thời gian → mở khoá lại', () => {
  const t = 5_000_000
  for (let i = 0; i < PER_IP_MAX; i++) recordLoginFailure('1.1.1.1', t + i)
  assert.equal(checkLoginAllowed('1.1.1.1', t + 100).allowed, false)
  assert.equal(checkLoginAllowed('1.1.1.1', t + WINDOW_MS + 1000).allowed, true)
})

test('đăng nhập đúng xoá bộ đếm sai của IP đó', () => {
  const t = 9_000_000
  for (let i = 0; i < PER_IP_MAX - 1; i++) recordLoginFailure('1.1.1.1', t + i)
  recordLoginSuccess('1.1.1.1')
  recordLoginFailure('1.1.1.1', t + 50)
  assert.equal(checkLoginAllowed('1.1.1.1', t + 60).allowed, true)
})

test(`sai tổng cộng ${GLOBAL_MAX} lần từ nhiều IP → khoá TOÀN CỤC (chặn brute-force phân tán)`, () => {
  const t = 20_000_000
  for (let i = 0; i < GLOBAL_MAX; i++) recordLoginFailure(`10.0.0.${i}`, t + i)
  // Mỗi IP chỉ sai 1 lần nhưng tổng đã chạm ngưỡng
  assert.equal(checkLoginAllowed('10.0.0.200', t + 100).allowed, false)
  assert.equal(checkLoginAllowed('10.0.0.200', t + WINDOW_MS + 1000).allowed, true)
})
