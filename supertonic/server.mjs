/**
 * Supertonic TTS server cho Golden Memories (Commad.md #8).
 *
 * Nạp engine inference (helper.js) + model ONNX có sẵn trong repo Supertonic gốc
 * (KHÔNG sao chép ~400MB model / node_modules). Phục vụ HTTP để backend GoldenCare
 * (server/src/services/ttsService.ts) gọi sang tổng hợp giọng tiếng Việt → WAV.
 *
 * Chạy:
 *   cd GoldenCare/supertonic
 *   node server.mjs                 # nghe http://127.0.0.1:7788
 *
 * Cấu hình (biến môi trường, đều có mặc định):
 *   SUPERTONIC_DIR  Thư mục repo Supertonic gốc (mặc định ../../supertonic)
 *   TTS_PORT        Cổng (mặc định 7788)
 *   TTS_HOST        Host (mặc định 127.0.0.1)
 *   TTS_VOICE       Giọng mặc định (M1..M5, F1..F5 — mặc định M1)
 *   TTS_TOTAL_STEP  Số bước khử nhiễu (mặc định 8 — cao hơn = chất lượng hơn, chậm hơn)
 *   TTS_SPEED       Tốc độ đọc (mặc định 1.05)
 *   TTS_MAX_PENDING Số yêu cầu tối đa đang chờ/xử lý; vượt quá trả 503 (mặc định 30)
 *
 * Endpoint:
 *   GET  /health
 *   POST /v1/tts            { text|input, voice?, lang?, speed?, total_step? } -> audio/wav
 *   POST /v1/audio/speech   (OpenAI-compatible) { input, voice?, language? }   -> audio/wav
 */
import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const SUPERTONIC_DIR = process.env.SUPERTONIC_DIR
  ? path.resolve(process.env.SUPERTONIC_DIR)
  : path.resolve(__dirname, '..', '..', 'supertonic')
const PORT = parseInt(process.env.TTS_PORT || '7788')
const HOST = process.env.TTS_HOST || '127.0.0.1'
const DEFAULT_VOICE = process.env.TTS_VOICE || 'F1'
const TOTAL_STEP = parseInt(process.env.TTS_TOTAL_STEP || '10')
const DEFAULT_SPEED = parseFloat(process.env.TTS_SPEED || '1.25')

const ONNX_DIR = path.join(SUPERTONIC_DIR, 'assets', 'onnx')
const VOICE_DIR = path.join(SUPERTONIC_DIR, 'assets', 'voice_styles')
const HELPER_PATH = path.join(SUPERTONIC_DIR, 'nodejs', 'helper.js')

// ── Kiểm tra tài nguyên ──────────────────────────────────────────────────────
function fail(msg) {
  console.error('❌', msg)
  process.exit(1)
}
if (!fs.existsSync(HELPER_PATH)) fail(`Không thấy helper.js tại: ${HELPER_PATH}\n   → Đặt SUPERTONIC_DIR trỏ đúng repo Supertonic.`)
if (!fs.existsSync(ONNX_DIR)) fail(`Không thấy model ONNX tại: ${ONNX_DIR}`)

// ── Nạp engine + model một lần khi khởi động ─────────────────────────────────
let helper
let tts
const styleCache = new Map() // voiceName -> style

function voicePath(voice) {
  const safe = /^[A-Za-z0-9_-]+$/.test(voice) ? voice : DEFAULT_VOICE
  const p = path.join(VOICE_DIR, `${safe}.json`)
  return fs.existsSync(p) ? p : path.join(VOICE_DIR, `${DEFAULT_VOICE}.json`)
}

function getStyle(voice) {
  if (!styleCache.has(voice)) {
    styleCache.set(voice, helper.loadVoiceStyle([voicePath(voice)], false))
  }
  return styleCache.get(voice)
}

/** Float32 [-1,1] → Buffer WAV 16-bit PCM mono. */
function wavBuffer(audioData, sampleRate) {
  const numChannels = 1
  const bitsPerSample = 16
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8
  const blockAlign = (numChannels * bitsPerSample) / 8
  const dataSize = audioData.length * 2
  const buf = Buffer.alloc(44 + dataSize)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + dataSize, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(numChannels, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(byteRate, 28)
  buf.writeUInt16LE(blockAlign, 32)
  buf.writeUInt16LE(bitsPerSample, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(dataSize, 40)
  for (let i = 0; i < audioData.length; i++) {
    const s = Math.max(-1, Math.min(1, audioData[i]))
    buf.writeInt16LE(Math.floor(s * 32767), 44 + i * 2)
  }
  return buf
}

// Inference ONNX nặng CPU → xếp hàng tuần tự, tránh chạy đồng thời gây nghẽn/OOM.
// Bug cũ: `queue = queue.then(job)` — nếu 1 job lỗi, `queue` rơi vào trạng thái rejected và MỌI job
// sau đó bị bỏ qua, trả cùng lỗi cho đến khi restart server. Giữ chuỗi `tail` luôn resolved (nuốt
// lỗi) và trả riêng kết quả từng job cho người gọi.
const MAX_PENDING = parseInt(process.env.TTS_MAX_PENDING || '30')
let tail = Promise.resolve()
let pending = 0
function synthesize(text, lang, voice, speed, total) {
  pending++
  const result = tail.then(async () => {
    const style = getStyle(voice)
    const { wav, duration } = await tts.call(text, lang, style, total, speed)
    const len = Math.min(wav.length, Math.floor(tts.sampleRate * duration[0]))
    return wavBuffer(wav.slice(0, len), tts.sampleRate)
  })
  tail = result.then(() => {}, () => {})
  return result.finally(() => { pending-- })
}

// ── HTTP ─────────────────────────────────────────────────────────────────────
function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy() })
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}) } catch (e) { reject(e) }
    })
    req.on('error', reject)
  })
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', voice: DEFAULT_VOICE, ready: !!tts }))
    return
  }

  if (req.method === 'POST' && (req.url === '/v1/tts' || req.url === '/v1/audio/speech')) {
    try {
      const body = await readJson(req)
      const text = String(body.input ?? body.text ?? '').trim()
      if (!text) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Thiếu "input"/"text"' }))
        return
      }
      const voice = String(body.voice ?? DEFAULT_VOICE)
      const lang = String(body.lang ?? body.language ?? 'vi')
      const speed = Number(body.speed ?? DEFAULT_SPEED)
      const total = body.total_step ? Number(body.total_step) : TOTAL_STEP
      console.log(`[TTS] voice=${voice} lang=${lang} step=${total} text="${text.slice(0, 50)}${text.length > 50 ? '…' : ''}"`)
      // Hàng đợi đầy → từ chối sớm (503) thay vì để request treo đến khi API timeout.
      if (pending >= MAX_PENDING) {
        res.writeHead(503, { 'Content-Type': 'application/json', 'Retry-After': '30' })
        res.end(JSON.stringify({ error: 'TTS đang quá tải, thử lại sau' }))
        return
      }
      const wav = await synthesize(text, lang, voice, speed, total)
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length })
      res.end(wav)
    } catch (e) {
      console.error('[TTS ERROR]', e)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: String(e?.message || e) }))
    }
    return
  }

  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Not found' }))
})

async function boot() {
  console.log('🔄 Đang nạp Supertonic...')
  console.log('   SUPERTONIC_DIR =', SUPERTONIC_DIR)
  helper = await import(pathToFileURL(HELPER_PATH).href)
  tts = await helper.loadTextToSpeech(ONNX_DIR, false)
  getStyle(DEFAULT_VOICE) // nạp sẵn giọng mặc định
  server.listen(PORT, HOST, () => {
    console.log(`✅ Supertonic TTS chạy tại http://${HOST}:${PORT}`)
    console.log(`   POST /v1/audio/speech  { "input": "Xin chào", "voice": "${DEFAULT_VOICE}", "language": "vi" }`)
    console.log(`   → Đặt trong GoldenCare/server/.env: TTS_PROVIDER=http`)
  })
}

boot().catch(e => fail(`Không nạp được model: ${e?.message || e}`))
