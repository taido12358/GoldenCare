import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildDemoPlan, DEMO_ID_PREFIX, DEMO_EMAIL_DOMAIN, DEMO_USER_COUNT, DEMO_DAYS, asciiSlug, isDemoId } from '../src/scripts/demoWeekPlan'

const anchor = new Date(2026, 9, 10, 20, 0, 0) // 2026-10-10 20:00
const plan = buildDemoPlan({ anchor })

test('48 tài khoản, id/email/tên duy nhất, email chỉ mang đuôi demo', () => {
  assert.equal(plan.users.length, DEMO_USER_COUNT)
  assert.equal(new Set(plan.users.map(u => u.id)).size, DEMO_USER_COUNT)
  assert.equal(new Set(plan.users.map(u => u.email)).size, DEMO_USER_COUNT)
  assert.equal(new Set(plan.users.map(u => u.name)).size, DEMO_USER_COUNT)
  for (const u of plan.users) {
    assert.ok(u.email.endsWith(`@${DEMO_EMAIL_DOMAIN}`), u.email)
    assert.match(u.email, /^[a-z0-9.]+@[a-z0-9.-]+$/)
    assert.equal(u.email.split('@')[1], DEMO_EMAIL_DOMAIN)
  }
})

test('mọi id demo có tiền tố loại trừ được khỏi số liệu', () => {
  const ids = [
    ...plan.users.flatMap(u => [u.id, u.familyId, u.groupId]),
    ...plan.memories.flatMap(m => [m.id, ...m.photos.map(p => p.id)]),
    ...plan.events.map(e => e.id), ...plan.health.map(h => h.id),
  ]
  assert.ok(ids.length > 0)
  for (const id of ids) assert.ok(id.startsWith(DEMO_ID_PREFIX) && isDemoId(id) && id.length === 36, id)
  assert.equal(new Set(ids).size, ids.length)
  for (const v of plan.visits) assert.ok(isDemoId(v.user_id))
})

test('mỗi người một gia đình riêng (gói Free = 1 thành viên)', () => {
  assert.equal(new Set(plan.users.map(u => u.familyId)).size, DEMO_USER_COUNT)
  assert.equal(new Set(plan.users.map(u => u.groupId)).size, DEMO_USER_COUNT)
})

test('mọi mốc thời gian nằm trong tuần kết thúc ở anchor', () => {
  const start = new Date(2026, 9, 10 - (DEMO_DAYS - 1), 0, 0, 0).getTime()
  const end = anchor.getTime()
  const ts = (s: string) => new Date(s.replace(' ', 'T')).getTime()
  for (const u of plan.users) { assert.ok(ts(u.created_at) >= start && ts(u.created_at) <= end, u.created_at); assert.ok(ts(u.last_active_at) >= ts(u.created_at)) }
  for (const v of plan.visits) { assert.ok(ts(v.created_at) >= start && ts(v.created_at) <= end, v.created_at) }
  for (const m of plan.memories) { assert.ok(ts(m.created_at) >= start && ts(m.created_at) <= end, m.created_at) }
})

test('hoạt động đủ dày: mọi người có lượt truy cập, phần lớn có kỷ niệm và sức khoẻ', () => {
  const visitUsers = new Set(plan.visits.map(v => v.user_id))
  assert.equal(visitUsers.size, DEMO_USER_COUNT)
  assert.ok(new Set(plan.memories.map(m => m.created_by)).size >= DEMO_USER_COUNT * 0.9)
  assert.ok(plan.health.length > DEMO_USER_COUNT * 2)
  // ngày sức khoẻ không trùng trong cùng 1 người (UNIQUE user_id + record_date)
  const keys = plan.health.map(h => `${h.user_id}|${h.record_date}`)
  assert.equal(new Set(keys).size, keys.length)
})

test('không dùng ảnh người thật: ảnh kỷ niệm chỉ là ảnh minh hoạ của web, không có avatar', () => {
  for (const m of plan.memories) for (const p of m.photos) assert.match(p.url, /^\/headers\/[a-z-]+\.svg$/)
  assert.ok(plan.users.every(u => !('avatar_url' in u)))
})

test('cùng hạt giống → cùng kết quả (chạy lại không sinh dữ liệu khác)', () => {
  const again = buildDemoPlan({ anchor })
  assert.deepEqual(again.users.map(u => u.email), plan.users.map(u => u.email))
  assert.equal(again.visits.length, plan.visits.length)
})

test('asciiSlug bỏ dấu tiếng Việt', () => {
  assert.equal(asciiSlug('Nguyễn Đức'), 'nguyenduc')
  assert.equal(asciiSlug('Đặng Thị Yến'), 'dangthiyen')
})
