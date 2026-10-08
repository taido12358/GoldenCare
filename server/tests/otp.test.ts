import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mockDb, fresh } from './helpers'

type Otp = typeof import('../src/services/otpService')

test('mã đúng → trả id, không tăng attempts', async () => {
  const { calls } = mockDb(sql => (sql.startsWith('SELECT') ? [{ id: 7, code: '123456', attempts: 0 }] : []))
  const { checkOtpCode } = fresh<Otp>('src/services/otpService')
  assert.equal(await checkOtpCode('otp_codes', 'phone', '0900000000', '123456'), 7)
  assert.equal(calls.filter(c => c.sql.startsWith('UPDATE')).length, 0)
})

test('mã sai → null và tăng attempts với ngưỡng khoá', async () => {
  const { calls } = mockDb(sql => (sql.startsWith('SELECT') ? [{ id: 9, code: '123456', attempts: 3 }] : []))
  const { checkOtpCode, OTP_MAX_ATTEMPTS } = fresh<Otp>('src/services/otpService')
  assert.equal(await checkOtpCode('email_otp_codes', 'email', 'a@b.vn', '000000'), null)
  const upd = calls.find(c => c.sql.startsWith('UPDATE'))
  assert.ok(upd, 'phải có câu UPDATE tăng attempts')
  assert.match(upd.sql, /attempts=attempts\+1/)
  assert.match(upd.sql, /used=IF\(attempts\+1>=\?, 1, used\)/)
  assert.deepEqual(upd.params, [OTP_MAX_ATTEMPTS, 9])
})

test('không có mã còn hiệu lực → null, không UPDATE', async () => {
  const { calls } = mockDb(() => [])
  const { checkOtpCode } = fresh<Otp>('src/services/otpService')
  assert.equal(await checkOtpCode('otp_codes', 'phone', '0900000000', '111111'), null)
  assert.equal(calls.filter(c => c.sql.startsWith('UPDATE')).length, 0)
})
