import { test } from 'node:test'
import assert from 'node:assert/strict'

type EnvMod = typeof import('../src/config/env')

// Chạy validateProductionEnv() với env cho trước; trả về mã thoát (hoặc null nếu không gọi process.exit).
function run(env: Record<string, string | undefined>): number | null {
  const saved = { ...process.env }
  const realExit = process.exit
  let code: number | null = null
  process.exit = ((c?: number) => { code = c ?? 0; throw new Error('exit') }) as typeof process.exit
  for (const k of ['ALLOW_DEV_OTP', 'PUBLIC_BASE_URL', 'CORS_ALLOWED_ORIGINS', 'DB_PASSWORD', 'EMAIL_PROVIDER', 'SMTP_HOST', 'SMTP_USER', 'GOOGLE_CLIENT_ID',
  'JWT_SECRET', 'REFRESH_TOKEN_SECRET', 'ADMIN_LOGIN_EMAIL', 'ADMIN_PASSWORD_HASH', 'ADMIN_JWT_SECRET', 'ADMIN_ORIGIN',
  'PAYMENT_PROVIDER', 'PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY']) delete process.env[k]
  for (const [k, v] of Object.entries(env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  try {
    const { validateProductionEnv } = require('../src/config/env') as EnvMod
    validateProductionEnv()
  } catch (e) {
    if ((e as Error).message !== 'exit') throw e
  } finally {
    process.exit = realExit
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]
    Object.assign(process.env, saved)
  }
  return code
}

const GOOD = {
  NODE_ENV: 'production', PUBLIC_BASE_URL: 'https://api.example.vn', CORS_ALLOWED_ORIGINS: 'https://app.example.vn',
  DB_PASSWORD: 'x', GOOGLE_CLIENT_ID: 'abc',
  JWT_SECRET: 'user-secret-user-secret-user-secret-0003',
  REFRESH_TOKEN_SECRET: 'refresh-secret-refresh-secret-refresh-00001',
  ADMIN_LOGIN_EMAIL: 'admin@example.vn',
  ADMIN_PASSWORD_HASH: 'scrypt:16384:8:1:' + '00'.repeat(16) + ':' + '11'.repeat(64),
  ADMIN_JWT_SECRET: 'admin-secret-admin-secret-admin-secret-7777',
  ADMIN_ORIGIN: 'https://admin.example.vn',
}

test('cấu hình production hợp lệ → không thoát', () => {
  assert.equal(run(GOOD), null)
})
test('ALLOW_DEV_OTP=1 trên production → thoát 1', () => {
  assert.equal(run({ ...GOOD, ALLOW_DEV_OTP: '1' }), 1)
})
test('PUBLIC_BASE_URL còn localhost → thoát 1', () => {
  assert.equal(run({ ...GOOD, PUBLIC_BASE_URL: 'http://localhost:3000' }), 1)
})
test('không có phương thức đăng nhập → thoát 1', () => {
  assert.equal(run({ ...GOOD, GOOGLE_CLIENT_ID: undefined }), 1)
})
test('thiếu cấu hình admin (email / hash) → thoát 1', () => {
  assert.equal(run({ ...GOOD, ADMIN_LOGIN_EMAIL: undefined }), 1)
  assert.equal(run({ ...GOOD, ADMIN_PASSWORD_HASH: undefined }), 1)
})
test('ADMIN_PASSWORD_HASH sai định dạng (vd bcrypt/có $) → thoát 1', () => {
  assert.equal(run({ ...GOOD, ADMIN_PASSWORD_HASH: '$2b$10$abcdefghijklmnopqrstuv' }), 1)
})
test('ADMIN_JWT_SECRET ngắn, hoặc TRÙNG JWT_SECRET/REFRESH_TOKEN_SECRET → thoát 1', () => {
  assert.equal(run({ ...GOOD, ADMIN_JWT_SECRET: 'ngan' }), 1)
  assert.equal(run({ ...GOOD, ADMIN_JWT_SECRET: GOOD.JWT_SECRET }), 1)
  assert.equal(run({ ...GOOD, REFRESH_TOKEN_SECRET: GOOD.ADMIN_JWT_SECRET }), 1)
})
test('ADMIN_ORIGIN thiếu / không https / có dấu / ở cuối → thoát 1', () => {
  assert.equal(run({ ...GOOD, ADMIN_ORIGIN: undefined }), 1)
  assert.equal(run({ ...GOOD, ADMIN_ORIGIN: 'http://admin.example.vn' }), 1)
  assert.equal(run({ ...GOOD, ADMIN_ORIGIN: 'https://admin.example.vn/' }), 1)
})
test('ngoài production không kiểm tra gì', () => {
  assert.equal(run({ NODE_ENV: 'development' }), null)
})

// ── REFRESH_TOKEN_SECRET ────────────────────────────────────────────────────────
test('REFRESH_TOKEN_SECRET chưa đặt → thoát 1 (BUG-003)', () => {
  assert.equal(run({ ...GOOD, REFRESH_TOKEN_SECRET: undefined }), 1)
})
test('REFRESH_TOKEN_SECRET trùng JWT_SECRET → thoát 1 (BUG-003)', () => {
  assert.equal(run({ ...GOOD, REFRESH_TOKEN_SECRET: GOOD.JWT_SECRET }), 1)
})
test('REFRESH_TOKEN_SECRET hợp lệ (khác JWT_SECRET) → không thoát', () => {
  assert.equal(run({ ...GOOD, REFRESH_TOKEN_SECRET: 'another-unique-refresh-secret-0001' }), null)
})

// ── PayOS credentials khi PAYMENT_PROVIDER=payos ──────────────────────────────
test('PAYMENT_PROVIDER=payos thiếu PAYOS_CHECKSUM_KEY → thoát 1 (BUG-010)', () => {
  assert.equal(run({ ...GOOD, PAYMENT_PROVIDER: 'payos', PAYOS_CLIENT_ID: 'cid', PAYOS_API_KEY: 'key', PAYOS_CHECKSUM_KEY: undefined }), 1)
})
test('PAYMENT_PROVIDER=payos đủ cả 3 keys → không thoát', () => {
  assert.equal(run({ ...GOOD, PAYMENT_PROVIDER: 'payos', PAYOS_CLIENT_ID: 'cid', PAYOS_API_KEY: 'key', PAYOS_CHECKSUM_KEY: 'sum' }), null)
})
test('PAYMENT_PROVIDER không set (không dùng payos) → không kiểm tra PayOS keys', () => {
  assert.equal(run({ ...GOOD }), null) // không có PAYMENT_PROVIDER → không check PayOS
})

const VIEWER_HASH = 'scrypt:16384:8:1:' + 'aa'.repeat(16) + ':' + 'bb'.repeat(64)

test('admin chỉ xem: cấu hình đủ email + hash khác tài khoản chính → hợp lệ', () => {
  assert.equal(run({ ...GOOD, ADMIN_VIEWER_EMAIL: 'analysis@example.vn', ADMIN_VIEWER_PASSWORD_HASH: VIEWER_HASH }), null)
})

test('admin chỉ xem: thiếu một trong hai biến, hash sai định dạng, hoặc trùng email tài khoản chính → thoát', () => {
  assert.equal(run({ ...GOOD, ADMIN_VIEWER_EMAIL: 'analysis@example.vn' }), 1)
  assert.equal(run({ ...GOOD, ADMIN_VIEWER_PASSWORD_HASH: VIEWER_HASH }), 1)
  assert.equal(run({ ...GOOD, ADMIN_VIEWER_EMAIL: 'analysis@example.vn', ADMIN_VIEWER_PASSWORD_HASH: 'khong-phai-hash' }), 1)
  assert.equal(run({ ...GOOD, ADMIN_VIEWER_EMAIL: 'ADMIN@example.vn', ADMIN_VIEWER_PASSWORD_HASH: VIEWER_HASH }), 1, 'trùng email (không phân biệt hoa thường)')
})
