import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fresh } from './helpers'

type Tts = typeof import('../src/services/ttsService')

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.TTS_PROVIDER
  delete process.env.OPENROUTER_API_KEY
  delete process.env.OPENROUTER_TTS_MODEL
  delete process.env.OPENROUTER_TTS_VOICE
})

function tmpDir(): string { return fs.mkdtempSync(path.join(os.tmpdir(), 'tts-')) }
function audioResponse(bytes: number, type = 'audio/mpeg', status = 200): Response {
  return new Response(new Uint8Array(bytes).fill(1), { status, headers: { 'content-type': type } })
}

test('openrouter: thiếu OPENROUTER_API_KEY → TTS tắt, không gọi mạng', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  let called = false
  globalThis.fetch = (async () => { called = true; return audioResponse(10) }) as typeof fetch
  const tts = fresh<Tts>('src/services/ttsService')
  assert.equal(tts.isTTSEnabled(), false)
  assert.equal(await tts.synthesizeToFile('xin chào', tmpDir(), 'voice-x'), null)
  assert.equal(called, false)
})

test('openrouter: gọi đúng endpoint/header/body, lưu file .mp3', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  process.env.OPENROUTER_API_KEY = 'sk-test-key'
  process.env.OPENROUTER_TTS_MODEL = 'openai/gpt-4o-mini-tts-2025-12-15'
  process.env.OPENROUTER_TTS_VOICE = 'nova'
  let seen: { url: string; init: RequestInit } | null = null
  globalThis.fetch = (async (url: string, init: RequestInit) => { seen = { url, init }; return audioResponse(2048) }) as typeof fetch
  const tts = fresh<Tts>('src/services/ttsService')
  const dir = tmpDir()
  assert.equal(tts.isTTSEnabled(), true)
  assert.equal(tts.audioExt(), 'mp3')
  const name = await tts.synthesizeToFile('Ông bà ơi, đến giờ uống thuốc rồi ạ', dir, 'med-voice-abc')
  assert.equal(name, 'med-voice-abc.mp3')
  assert.equal(fs.statSync(path.join(dir, name!)).size, 2048)
  assert.equal(seen!.url, 'https://openrouter.ai/api/v1/audio/speech')
  const headers = seen!.init.headers as Record<string, string>
  assert.equal(headers.Authorization, 'Bearer sk-test-key')
  assert.deepEqual(JSON.parse(String(seen!.init.body)), {
    model: 'openai/gpt-4o-mini-tts-2025-12-15', input: 'Ông bà ơi, đến giờ uống thuốc rồi ạ', voice: 'nova', response_format: 'mp3',
  })
})

test('openrouter + Gemini TTS (mặc định): xin PCM với giọng Kore, bọc thành WAV 24 kHz 16-bit mono, lưu .wav', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  process.env.OPENROUTER_API_KEY = 'sk-test-key'
  delete process.env.OPENROUTER_TTS_MODEL; delete process.env.OPENROUTER_TTS_VOICE
  let body: Record<string, unknown> = {}
  globalThis.fetch = (async (_url: string, init: RequestInit) => { body = JSON.parse(String(init.body)); return audioResponse(4800) }) as typeof fetch
  const tts = fresh<Tts>('src/services/ttsService')
  assert.equal(tts.audioExt(), 'wav')
  const dir = tmpDir()
  const name = await tts.synthesizeToFile('Ông bà ơi, đến giờ uống thuốc rồi ạ', dir, 'voice-g')
  assert.equal(name, 'voice-g.wav')
  assert.deepEqual(body, { model: 'google/gemini-3.8-flash-lite-tts', input: 'Ông bà ơi, đến giờ uống thuốc rồi ạ', voice: 'Kore', response_format: 'pcm' })
  const wav = fs.readFileSync(path.join(dir, name!))
  assert.equal(wav.length, 4800 + 44)
  assert.equal(wav.toString('latin1', 0, 4), 'RIFF'); assert.equal(wav.toString('latin1', 8, 12), 'WAVE')
  assert.equal(wav.readUInt32LE(24), 24000, 'tần số lấy mẫu'); assert.equal(wav.readUInt16LE(34), 16, 'bit'); assert.equal(wav.readUInt16LE(22), 1, 'mono')
  assert.equal(wav.readUInt32LE(40), 4800, 'độ dài dữ liệu'); assert.equal(wav.readUInt32LE(4), 36 + 4800)
})

test('openrouter: lỗi HTTP / không phải audio / rỗng / quá lớn → null và không tạo file', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  process.env.OPENROUTER_API_KEY = 'sk-test-key'
  const tts = fresh<Tts>('src/services/ttsService')
  const cases: Response[] = [
    new Response('{"error":"quota"}', { status: 402, headers: { 'content-type': 'application/json' } }),
    new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } }),
    audioResponse(0),
    audioResponse(6 * 1024 * 1024),
  ]
  for (const resp of cases) {
    globalThis.fetch = (async () => resp) as typeof fetch
    const dir = tmpDir()
    assert.equal(await tts.synthesizeToFile('xin chào', dir, 'voice-x'), null)
    assert.deepEqual(fs.readdirSync(dir), [])
  }
})

test('openrouter: lỗi mạng ném ngoại lệ → null (không làm sập request)', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  process.env.OPENROUTER_API_KEY = 'sk-test-key'
  globalThis.fetch = (async () => { throw new Error('ECONNRESET') }) as typeof fetch
  const tts = fresh<Tts>('src/services/ttsService')
  assert.equal(await tts.synthesizeToFile('xin chào', tmpDir(), 'voice-x'), null)
})

test('văn bản rỗng hoặc quá dài bị từ chối trước khi gọi (tránh tốn tiền theo ký tự)', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  process.env.OPENROUTER_API_KEY = 'sk-test-key'
  let called = 0
  globalThis.fetch = (async () => { called++; return audioResponse(10) }) as typeof fetch
  const tts = fresh<Tts>('src/services/ttsService')
  assert.equal(await tts.synthesizeToFile('   ', tmpDir(), 'a'), null)
  assert.equal(await tts.synthesizeToFile('x'.repeat(1001), tmpDir(), 'b'), null)
  assert.equal(called, 0)
})

test('findAudioFile tìm cả .mp3 lẫn .wav; cleanupOldVoiceFiles dọn cả hai đuôi cho voice-* nhưng giữ med-voice-*', async () => {
  process.env.TTS_PROVIDER = 'openrouter'
  process.env.OPENROUTER_API_KEY = 'sk-test-key'
  const tts = fresh<Tts>('src/services/ttsService')
  const dir = tmpDir()
  const old = new Date(Date.now() - 10 * 24 * 3600 * 1000)
  for (const n of ['voice-a-1.mp3', 'voice-b-1.wav', 'med-voice-x-0800-abcd1234.mp3', 'x.wav']) fs.writeFileSync(path.join(dir, n), 'x')
  for (const n of ['voice-a-1.mp3', 'voice-b-1.wav', 'med-voice-x-0800-abcd1234.mp3']) fs.utimesSync(path.join(dir, n), old, old)
  assert.equal(tts.findAudioFile(dir, 'x'), 'x.wav')
  assert.equal(tts.findAudioFile(dir, 'med-voice-x-0800-abcd1234'), 'med-voice-x-0800-abcd1234.mp3')
  assert.equal(tts.findAudioFile(dir, 'khong-co'), null)
  assert.equal(await tts.cleanupOldVoiceFiles(dir, 2), 2)
  assert.deepEqual(fs.readdirSync(dir).sort(), ['med-voice-x-0800-abcd1234.mp3', 'x.wav'])
})

test('provider none (mặc định) → tắt, audioExt = wav', () => {
  const tts = fresh<Tts>('src/services/ttsService')
  assert.equal(tts.isTTSEnabled(), false)
  assert.equal(tts.audioExt(), 'wav')
})
