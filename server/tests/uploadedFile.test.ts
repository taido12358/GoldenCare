import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { mockDb, fresh } from './helpers'

type Mod = typeof import('../src/utils/uploadedFile')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uf-'))
process.env.UPLOADS_DIR = dir
process.env.PUBLIC_BASE_URL = 'https://api.example.test'
const BASE = 'https://api.example.test/static'

function load(handler: (sql: string, p: unknown[]) => unknown[] = () => []): Mod {
  mockDb(handler)
  return fresh<Mod>('src/utils/uploadedFile')
}

test('localUploadFromUrl: chỉ nhận URL /static/ của chính máy chủ với tên file trơn', () => {
  const { localUploadFromUrl } = load()
  const ok = localUploadFromUrl(`${BASE}/abc-123.jpg`)
  assert.equal(ok?.fileName, 'abc-123.jpg')
  assert.equal(ok?.fullPath, path.join(path.resolve(dir), 'abc-123.jpg'))
  const bad: unknown[] = [
    'http://169.254.169.254/latest/meta-data/', 'http://mysql:3306/x.jpg', 'https://evil.example/static/a.jpg',
    `${BASE}/../etc/passwd`, `${BASE}/sub/a.jpg`, `${BASE}/a.jpg?x=1`, `${BASE}/a.jpg#f`, `${BASE}/`, `${BASE}/%2e%2e%2fa.jpg`,
    `${BASE}/.hidden.jpg`, 42, null, undefined, 'x'.repeat(600), `${BASE}\\a.jpg`,
  ]
  for (const u of bad) assert.equal(localUploadFromUrl(u), null, String(u).slice(0, 60))
})

test('findOwnUpload: ảnh của chính mình → ok', async () => {
  fs.writeFileSync(path.join(dir, 'mine.jpg'), 'x')
  const { findOwnUpload } = load(sql => /FROM upload_tokens WHERE file_name=\?/.test(sql) ? [{ created_by: 'u1' }] : [])
  assert.equal((await findOwnUpload(`${BASE}/mine.jpg`, 'u1', 'image'))?.fileName, 'mine.jpg')
})

test('findOwnUpload: file của người khác / không có token / sai loại / không còn trên đĩa → null', async () => {
  fs.writeFileSync(path.join(dir, 'theirs.jpg'), 'x')
  fs.writeFileSync(path.join(dir, 'rec.webm'), 'x')
  const m1 = load(() => [{ created_by: 'someone-else' }])
  assert.equal(await m1.findOwnUpload(`${BASE}/theirs.jpg`, 'u1', 'image'), null)
  const m2 = load(() => [])
  assert.equal(await m2.findOwnUpload(`${BASE}/theirs.jpg`, 'u1', 'image'), null)
  const m3 = load(() => [{ created_by: 'u1' }])
  assert.equal(await m3.findOwnUpload(`${BASE}/rec.webm`, 'u1', 'image'), null, 'âm thanh không được dùng như ảnh')
  assert.equal((await m3.findOwnUpload(`${BASE}/rec.webm`, 'u1', 'audio'))?.ext, '.webm')
  assert.equal(await m3.findOwnUpload(`${BASE}/missing.jpg`, 'u1', 'image'), null, 'file đã mất')
})
