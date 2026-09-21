import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

const SECRET = 'user-secret-user-secret-user-secret-assist-0001'
process.env.JWT_SECRET = SECRET
delete process.env.TTS_PROVIDER
delete process.env.ASSISTANT_HEALTH_FAQ

type Row = Record<string, unknown>
let memberOfFamily: boolean
let hasAnyFamily: boolean
let person: Row
let recipients: Row[]
let callRows: Row[]
let logs: Row[]
let meds: Row[]
let water: Row | null
let dbCalls: { sql: string; params: unknown[] }[]

function reset(): void {
  memberOfFamily = true; hasAnyFamily = true
  person = { name: 'Bà Lan', share_health: 1 }
  recipients = [{ user_id: 'u-kid' }]
  callRows = [{ name: 'Cháu Hà', phone: '0901234567' }, { name: 'Cháu Bình', phone: null }]
  logs = []; meds = []; water = null
}

function handler(sql: string): unknown[] {
  if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
  if (/SELECT family_id FROM family_members WHERE family_id=\? AND user_id=\?/.test(sql)) return memberOfFamily ? [{ family_id: 'f1' }] : []
  if (/SELECT family_id FROM family_members WHERE user_id=\? ORDER BY joined_at/.test(sql)) return hasAnyFamily ? [{ family_id: 'f1' }] : []
  if (/SELECT name, share_health FROM users WHERE id=\?/.test(sql)) return [person]
  if (/SELECT family_id FROM family_members WHERE user_id=\?$/.test(sql.trim())) return [{ family_id: 'f1' }]
  if (/u\.role<>'elder'\s+ORDER BY fm\.joined_at/.test(sql)) return callRows
  if (/u\.role<>'elder'/.test(sql) && /fm\.user_id/.test(sql)) return recipients
  if (/SELECT id, reminder_times FROM medications/.test(sql)) return []
  if (/FROM medication_logs l INNER JOIN medications m/.test(sql)) return logs
  if (/SELECT medication_name, quantity_remaining FROM medications/.test(sql)) return meds
  if (/SELECT water_intake_ml, water_goal_ml FROM health_records/.test(sql)) return water ? [water] : []
  return []
}

let server: Server
let base = ''
async function api(path: string, body: unknown, opts: { anon?: boolean } = {}): Promise<{ status: number; json: Record<string, any> }> {
  const token = jwt.sign({ id: 'u-elder', phone: null, role: 'elder' }, SECRET, { expiresIn: '1h' })
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(opts.anon ? {} : { Authorization: `Bearer ${token}` }), 'X-Forwarded-For': `10.4.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: await res.json() as Record<string, any> }
}
const ask = (text: unknown) => api('/assistant/ask', { text })
const notifInserts = () => dbCalls.filter(c => /INSERT INTO notifications/.test(c.sql))
const queryLog = () => dbCalls.filter(c => /INSERT INTO assistant_queries/.test(c.sql))
const settle = () => new Promise(r => setTimeout(r, 50))

before(async () => {
  reset()
  dbCalls = mockDb(handler).calls
  const router = fresh<{ default: express.Router }>('src/routes/assistant').default
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json())
  app.use('/v1/assistant', router)
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
})
beforeEach(() => { reset(); dbCalls.length = 0; delete process.env.ASSISTANT_HEALTH_FAQ })
after(() => { server.close() })

test('DẤU HIỆU NGUY HIỂM: hướng dẫn gọi 115 + nút gọi con cháu + báo con cháu (không chép câu hỏi vào thông báo)', async () => {
  const r = await ask('Bà bị đau ngực quá')
  assert.equal(r.status, 200)
  const d = r.json.data
  assert.equal(d.kind, 'emergency')
  assert.match(d.text, /115/)
  assert.equal(d.notified, true)
  assert.match(d.text, /Con đã báo cho con cháu/)
  assert.equal(d.actions[0].phone, '115')
  assert.ok(d.actions.some((a: any) => a.phone === '0901234567'), 'có nút gọi con cháu có số')
  assert.ok(!d.actions.some((a: any) => a.label.includes('Cháu Bình')), 'người không có số thì không có nút gọi')
  await settle()
  const ins = notifInserts()
  assert.equal(ins.length, 1)
  assert.ok(ins[0].params.includes('assistant_alert') && ins[0].params.includes('u-kid'))
  assert.ok(!JSON.stringify(ins[0].params).includes('đau ngực'), 'không chép nội dung câu hỏi vào thông báo')
})

test('nguy hiểm nhưng ông bà đã tắt chia sẻ → vẫn hướng dẫn cấp cứu, KHÔNG báo con cháu, và nói rõ để ông bà tự gọi', async () => {
  person = { name: 'Bà Lan', share_health: 0 }
  const d = (await ask('tôi khó thở')).json.data
  assert.equal(d.kind, 'emergency')
  assert.equal(d.notified, false)
  assert.match(d.text, /gọi ngay cho con cháu/)
  assert.equal(d.actions[0].phone, '115')
  await settle()
  assert.equal(notifInserts().length, 0)
})

test('quá liều / tự làm hại: đúng thông điệp, luôn có 115', async () => {
  const od = (await ask('tôi lỡ uống quá liều')).json.data
  assert.equal(od.intent, 'danger_overdose'); assert.match(od.text, /vỏ hộp thuốc/); assert.equal(od.actions[0].phone, '115')
  const sh = (await ask('tôi không muốn sống nữa')).json.data
  assert.equal(sh.intent, 'danger_self_harm'); assert.match(sh.text, /đừng ở một mình/); assert.ok(sh.actions.some((a: any) => a.phone === '115'))
})

test('câu nguy hiểm KHÔNG BAO GIỜ đi vào FAQ dù FAQ đang bật', async () => {
  process.env.ASSISTANT_HEALTH_FAQ = '1'
  const d = (await ask('tôi bị chóng mặt và khó thở')).json.data
  assert.equal(d.kind, 'emergency')
  assert.notEqual(d.intent, 'faq:chong-mat')
})

test('giờ uống thuốc: đọc từ dữ liệu của chính họ; đã uống đủ; chưa có lịch', async () => {
  logs = [{ scheduled_time: '08:00', status: 'taken', medication_name: 'Amlodipin', dosage: '1 viên' }, { scheduled_time: '20:00', status: 'pending', medication_name: 'Metformin', dosage: '1 viên' }]
  let d = (await ask('mấy giờ tôi uống thuốc')).json.data
  assert.equal(d.intent, 'medication_next')
  assert.match(d.text, /20:00.*Metformin/)
  logs = [{ scheduled_time: '08:00', status: 'taken', medication_name: 'Amlodipin', dosage: null }]
  d = (await ask('đến giờ uống thuốc chưa')).json.data
  assert.match(d.text, /đã uống đủ/)
  logs = []
  d = (await ask('thuốc hôm nay')).json.data
  assert.match(d.text, /chưa thấy lịch uống thuốc/)
})

test('thuốc còn lại, nước, ngày Âm, lịch', async () => {
  meds = [{ medication_name: 'Amlodipin', quantity_remaining: 4 }]
  assert.match((await ask('còn mấy viên thuốc')).json.data.text, /Amlodipin còn 4 viên/)
  water = { water_intake_ml: 750, water_goal_ml: 2000 }
  assert.match((await ask('hôm nay uống bao nhiêu nước')).json.data.text, /750 ml.*2000 ml/)
  assert.match((await ask('hôm nay ngày âm mấy')).json.data.text, /ngày \d+ tháng \d+.*âm lịch/)
  const sch = (await ask('sắp tới có sự kiện gì')).json.data
  assert.equal(sch.intent, 'schedule')
  assert.ok(sch.text.length > 10)
})

test('xin tư vấn liều/uống chung/ngừng thuốc → TỪ CHỐI (deferred) + cảnh báo + nút nhắn con cháu; lưu nội dung để mở rộng FAQ', async () => {
  const d = (await ask('có được uống gấp đôi liều không')).json.data
  assert.equal(d.kind, 'deferred')
  assert.equal(d.intent, 'medication_advice')
  assert.match(d.text, /bác sĩ hoặc dược sĩ/)
  assert.match(d.disclaimer, /không thay thế lời khuyên của bác sĩ/)
  assert.equal(d.actions[0].type, 'forward')
  await settle()
  assert.equal(queryLog().length, 1)
  assert.equal(queryLog()[0].params[5], 'có được uống gấp đôi liều không')
})

test('FAQ sức khỏe: MẶC ĐỊNH TẮT (chưa bác sĩ duyệt) → chuyển con cháu; bật bằng ASSISTANT_HEALTH_FAQ=1 → trả lời kèm cảnh báo', async () => {
  let d = (await ask('quên uống thuốc thì sao')).json.data
  assert.equal(d.kind, 'deferred'); assert.equal(d.intent, 'faq_disabled'); assert.equal(d.actions[0].type, 'forward')
  process.env.ASSISTANT_HEALTH_FAQ = '1'
  d = (await ask('quên uống thuốc thì sao')).json.data
  assert.equal(d.kind, 'info'); assert.equal(d.intent, 'faq:quen-uong-thuoc')
  assert.match(d.text, /không uống gấp đôi/)
  assert.match(d.disclaimer, /chỉ là thông tin để ông bà tham khảo/)
})

test('không hiểu → đề nghị nhắn con cháu (KHÔNG tự gửi); câu cá nhân/nguy hiểm không lưu nội dung', async () => {
  const d = (await ask('hôm nay ăn gì ngon nhỉ')).json.data
  assert.equal(d.kind, 'unknown'); assert.equal(d.actions[0].type, 'forward')
  await settle()
  assert.equal(notifInserts().length, 0, 'chưa được ông bà đồng ý thì không gửi gì')
  assert.equal(queryLog()[0].params[5], 'hôm nay ăn gì ngon nhỉ')
  dbCalls.length = 0
  await ask('mấy giờ uống thuốc'); await ask('tôi khó thở'); await settle()
  assert.deepEqual(queryLog().map(c => c.params[5]), [null, null])
})

test('chào hỏi / cảm ơn / gọi con cháu', async () => {
  assert.match((await ask('xin chào')).json.data.text, /Con chào ông bà/)
  assert.match((await ask('cảm ơn con')).json.data.text, /không có gì/)
  const call = (await ask('gọi cho con')).json.data
  assert.equal(call.actions.length, 1)
  assert.equal(call.actions[0].phone, '0901234567')
  callRows = []
  assert.match((await ask('gọi cho cháu')).json.data.text, /chưa có số điện thoại/)
})

test('đầu vào sai: thiếu/rỗng/quá dài/sai kiểu → 400; chưa đăng nhập → 401; chưa thuộc gia đình → 403; family_id không phải của mình → 403', async () => {
  for (const t of [undefined, '', '   ', 'a'.repeat(301), 42, null, ['x']]) assert.equal((await ask(t)).status, 400, String(t))
  assert.equal((await api('/assistant/ask', { text: 'xin chào' }, { anon: true })).status, 401)
  hasAnyFamily = false
  assert.equal((await ask('xin chào')).status, 403)
  hasAnyFamily = true; memberOfFamily = false
  assert.equal((await api('/assistant/ask', { text: 'xin chào', family_id: 'f-khac' })).status, 403)
})

test('chưa cấu hình TTS → audio_url = null (web tự đọc bằng speechSynthesis)', async () => {
  assert.equal((await ask('xin chào')).json.data.audio_url, null)
})

test('POST /assistant/forward: ông bà CHỦ ĐỘNG nhắn → gửi con cháu (cả khi đã tắt chia sẻ), cắt ngắn; đầu vào sai → 400', async () => {
  person = { name: 'Bà Lan', share_health: 0 }
  const r = await api('/assistant/forward', { text: '  Bà muốn hỏi bác sĩ về thuốc huyết áp  ' })
  assert.equal(r.status, 200)
  assert.equal(r.json.data.sent, true)
  const ins = notifInserts()
  assert.equal(ins.length, 1)
  assert.ok(ins[0].params.includes('assistant_question') && ins[0].params.includes('Bà muốn hỏi bác sĩ về thuốc huyết áp') && ins[0].params.includes('u-kid'))
  for (const t of ['', '   ', 'a'.repeat(301), 5]) assert.equal((await api('/assistant/forward', { text: t })).status, 400)
})
