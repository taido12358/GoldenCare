import { test } from 'node:test'
import assert from 'node:assert/strict'

type EnvMod = typeof import('../src/config/env')

// Chạy validateProductionEnv() với env cho trước; trả về mã thoát (hoặc null nếu không gọi process.exit).
function run(env: Record<string, string | undefined>): number | null {
  const saved = { ...process.env }
  const realExit = process.exit
  let code: number | null = null
  process.exit = ((c?: number) => { code = c ?? 0; throw new Error('exit') }) as typeof process.exit
  for (const k of ['ALLOW_DEV_OTP', 'PUBLIC_BASE_URL', 'CORS_ALLOWED_ORIGINS', 'DB_PASSWORD', 'EMAIL_PROVIDER', 'SMTP_HOST', 'SMTP_USER', 'GOOGLE_CLIENT_ID']) delete process.env[k]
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
test('ngoài production không kiểm tra gì', () => {
  assert.equal(run({ NODE_ENV: 'development' }), null)
})
