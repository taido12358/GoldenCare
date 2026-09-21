import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { cleanupOldVoiceFiles } from '../src/services/ttsService'

test('chỉ xoá voice-*.wav cũ; giữ file mới, med-voice-* và ảnh', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-voice-'))
  const old = new Date(Date.now() - 5 * 86400_000)
  for (const n of ['voice-a-1.wav', 'voice-b-2.wav', 'med-voice-x.wav', 'photo.jpg']) fs.writeFileSync(path.join(dir, n), 'x')
  fs.utimesSync(path.join(dir, 'voice-a-1.wav'), old, old)
  fs.utimesSync(path.join(dir, 'med-voice-x.wav'), old, old)
  fs.utimesSync(path.join(dir, 'photo.jpg'), old, old)

  assert.equal(await cleanupOldVoiceFiles(dir, 2), 1)
  assert.deepEqual(fs.readdirSync(dir).sort(), ['med-voice-x.wav', 'photo.jpg', 'voice-b-2.wav'])
  fs.rmSync(dir, { recursive: true, force: true })
})
