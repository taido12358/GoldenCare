import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { mockDb, fresh } from './helpers'
import { expandOccurrences } from '../src/utils/recurrence'
import { lunarToSolarISO } from '../src/utils/lunarCalendar'
import type { SyncPerson } from '../src/services/familyTree/calendarSync'

interface Ev { id: string; person_id: string | null; family_id: string; title: string; event_type: string; solar_date: string | null; lunar_month: number | null; lunar_day: number | null; is_leap_month: number; recurrence: string; visibility_scope: string; family_group_id: string | null; auto_generated: number; created_by: string }
let P: SyncPerson | null
let E: Ev[]
let calls: Array<{ sql: string; params: unknown[] }>
const sqlN = (s: string): string => s.replace(/\s+/g, ' ').trim()

const person = (o: Partial<SyncPerson> = {}): SyncPerson => ({
  id: 'p1', family_group_id: 'g1', family_id: 'f1', display_name: 'Nguyễn Văn Tổ', is_deceased: 1, visibility: 'group', created_by: 'u-creator', deleted_at: null,
  birth_date: '1920-01-01', birth_precision: 'year', death_date: null, death_precision: 'unknown', death_lunar_day: 15, death_lunar_month: 7, death_lunar_is_leap: 0, ...o,
})

function handler(rawSql: string, params: unknown[]): unknown[] {
  const sql = sqlN(rawSql)
  if (/FROM persons WHERE id=\? AND family_group_id=\?/.test(sql)) return P && P.id === params[0] && P.family_group_id === params[1] ? [P] : []
  if (/FROM calendar_events WHERE person_id=\?/.test(sql)) return E.filter(e => e.person_id === params[0]).map(e => ({ ...e }))
  if (/^SELECT id FROM calendar_events WHERE family_id=\? AND event_type=\? AND auto_generated=0/.test(sql)) {
    const like = String(params[2]).replace(/%/g, '').toLowerCase()
    const hit = E.find(e => e.family_id === params[0] && e.event_type === params[1] && !e.auto_generated && e.title.toLowerCase().includes(like)
      && ((params[3] !== null && e.lunar_month === params[3] && e.lunar_day === params[4]) || (e.solar_date !== null && params[5] !== null && e.solar_date.slice(5) === params[5])))
    return hit ? [{ id: hit.id }] : []
  }
  if (/^INSERT INTO calendar_events/.test(sql)) {
    E.push({ id: String(params[0]), family_id: String(params[1]), title: String(params[2]), event_type: String(params[3]), solar_date: params[4] as string | null, lunar_month: params[5] as number | null, lunar_day: params[6] as number | null,
      is_leap_month: Number(params[7]), recurrence: String(params[8]), visibility_scope: String(params[13]), family_group_id: params[14] as string | null, person_id: String(params[15]), auto_generated: 1, created_by: String(params[12]) })
    return []
  }
  if (/^UPDATE calendar_events SET family_id=\?/.test(sql)) {
    const e = E.find(x => x.id === params[9]); if (e) Object.assign(e, { family_id: params[0], title: params[1], solar_date: params[2], lunar_month: params[3], lunar_day: params[4], is_leap_month: params[5], recurrence: params[6], visibility_scope: params[7], family_group_id: params[8] })
    return []
  }
  if (/^DELETE FROM calendar_events WHERE id=\? AND auto_generated=1/.test(sql)) { E = E.filter(e => !(e.id === params[0] && e.auto_generated)); return [] }
  return []
}

let sync: typeof import('../src/services/familyTree/calendarSync')
beforeEach(() => {
  P = person(); E = []
  calls = mockDb(handler).calls
  sync = fresh('src/services/familyTree/calendarSync')
})

// ── Hàm thuần ───────────────────────────────────────────────────────────────
test('desiredEvents: người mất có âm lịch → giỗ lặp âm lịch phạm vi dòng họ', () => {
  const [d, ...rest] = sync.desiredEvents(person())
  assert.equal(rest.length, 0)
  assert.deepEqual({ t: d.event_type, r: d.recurrence, m: d.lunar_month, d: d.lunar_day, leap: d.is_leap_month, s: d.scope, title: d.title }, { t: 'death_anniversary', r: 'lunar_yearly', m: 7, d: 15, leap: 0, s: 'group', title: 'Giỗ Nguyễn Văn Tổ' })
})

test('desiredEvents: chỉ có ngày mất dương đủ ngày → tự quy đổi âm lịch (10/02/2024 = mùng 1 Tết); chỉ năm → không có giỗ', () => {
  const d = sync.desiredEvents(person({ death_lunar_day: null, death_lunar_month: null, death_date: '2024-02-10', death_precision: 'day' }))[0]
  assert.equal(d.lunar_month, 1); assert.equal(d.lunar_day, 1)
  assert.equal(sync.desiredEvents(person({ death_lunar_day: null, death_lunar_month: null, death_date: '2000-01-01', death_precision: 'year' })).length, 0)
})

test('desiredEvents: sinh nhật chỉ cho người sống có ngày sinh ĐỦ NGÀY, phạm vi nhánh; bỏ qua chế độ riêng tư/không nhánh/đã xoá', () => {
  const alive = person({ is_deceased: 0, birth_date: '1990-05-17', birth_precision: 'day' })
  const [b] = sync.desiredEvents(alive)
  assert.deepEqual({ t: b.event_type, r: b.recurrence, s: b.solar_date, scope: b.scope }, { t: 'birthday', r: 'yearly', s: '1990-05-17', scope: 'family' })
  assert.equal(sync.desiredEvents({ ...alive, birth_precision: 'month' }).length, 0)
  assert.equal(sync.desiredEvents({ ...alive, visibility: 'private_details' }).length, 0)
  assert.equal(sync.desiredEvents({ ...alive, family_id: null }).length, 0)
  assert.equal(sync.desiredEvents({ ...alive, deleted_at: 'x' }).length, 0)
})

test('giỗ 15/7 âm lịch rơi đúng ngày dương mỗi năm (≥ 5 năm), khớp bảng lịch âm đã biết', () => {
  const d = sync.desiredEvents(person())[0]
  const ev = { solar_date: null, lunar_month: d.lunar_month, lunar_day: d.lunar_day, is_leap_month: d.is_leap_month, recurrence: d.recurrence }
  const known: Record<string, string> = { '2023': '2023-08-30', '2024': '2024-08-18', '2025': '2025-09-06' } // Rằm tháng 7 âm lịch (Vu Lan)
  for (let y = 2023; y <= 2031; y++) {
    const got = expandOccurrences(ev, `${y}-01-01`, `${y}-12-31`)
    assert.equal(got.length, 1, `năm ${y}`)
    assert.equal(got[0], lunarToSolarISO(y, 7, 15, false), `năm ${y} khớp bộ chuyển đổi lịch âm`)
    if (known[y]) assert.equal(got[0], known[y], `năm ${y} khớp lịch thật`)
  }
})

// ── Đồng bộ DB ──────────────────────────────────────────────────────────────
test('tạo giỗ lần đầu: 1 sự kiện tự động, phạm vi group, nhắc trước 7 ngày; chạy lại không nhân đôi', async () => {
  const r = await sync.syncPersonEvents('g1', 'p1', 'u-actor')
  assert.deepEqual(r, { created: 1, updated: 0, removed: 0, skipped: 0 })
  assert.equal(E.length, 1)
  assert.deepEqual({ ...E[0], id: undefined }, { id: undefined, person_id: 'p1', family_id: 'f1', title: 'Giỗ Nguyễn Văn Tổ', event_type: 'death_anniversary', solar_date: '1900-01-01', lunar_month: 7, lunar_day: 15, is_leap_month: 0, recurrence: 'lunar_yearly', visibility_scope: 'group', family_group_id: 'g1', auto_generated: 1, created_by: 'u-actor' })
  const again = await sync.syncPersonEvents('g1', 'p1', 'u-actor')
  assert.deepEqual(again, { created: 0, updated: 0, removed: 0, skipped: 0 }); assert.equal(E.length, 1)
})

test('sửa ngày mất / đổi tên / đổi nhánh → CẬP NHẬT cùng sự kiện, không nhân đôi', async () => {
  await sync.syncPersonEvents('g1', 'p1', 'u')
  const id = E[0].id
  P = person({ death_lunar_day: 16, death_lunar_month: 7, death_lunar_is_leap: 1, display_name: 'Cụ Tổ', family_id: 'f2' })
  const r = await sync.syncPersonEvents('g1', 'p1', 'u')
  assert.deepEqual(r, { created: 0, updated: 1, removed: 0, skipped: 0 })
  assert.equal(E.length, 1); assert.equal(E[0].id, id)
  assert.deepEqual({ t: E[0].title, d: E[0].lunar_day, leap: E[0].is_leap_month, f: E[0].family_id }, { t: 'Giỗ Cụ Tổ', d: 16, leap: 1, f: 'f2' })
})

test('xoá mềm → xoá sự kiện tự động; khôi phục → tạo lại', async () => {
  await sync.syncPersonEvents('g1', 'p1', 'u')
  P = person({ deleted_at: 'x' })
  assert.deepEqual(await sync.syncPersonEvents('g1', 'p1', 'u'), { created: 0, updated: 0, removed: 1, skipped: 0 }); assert.equal(E.length, 0)
  P = person()
  assert.equal((await sync.syncPersonEvents('g1', 'p1', 'u')).created, 1); assert.equal(E.length, 1)
})

test('người không còn đủ điều kiện (bỏ ngày mất) → gỡ sự kiện; người sống có sinh nhật → sự kiện birthday phạm vi family', async () => {
  await sync.syncPersonEvents('g1', 'p1', 'u')
  P = person({ is_deceased: 0, birth_date: '1950-03-07', birth_precision: 'day' })
  const r = await sync.syncPersonEvents('g1', 'p1', 'u')
  assert.deepEqual(r, { created: 1, updated: 0, removed: 1, skipped: 0 })
  assert.deepEqual({ t: E[0].event_type, s: E[0].solar_date, scope: E[0].visibility_scope, g: E[0].family_group_id, rec: E[0].recurrence }, { t: 'birthday', s: '1950-03-07', scope: 'family', g: null, rec: 'yearly' })
})

test('đã có giỗ NHẬP TAY trùng (cùng nhánh, tên, ngày) → không tạo bản tự động; sự kiện tay không bị sửa/xoá', async () => {
  E.push({ id: 'manual', person_id: null, family_id: 'f1', title: 'giỗ ông nguyễn văn tổ', event_type: 'death_anniversary', solar_date: '1900-01-01', lunar_month: 7, lunar_day: 15, is_leap_month: 0, recurrence: 'lunar_yearly', visibility_scope: 'family', family_group_id: null, auto_generated: 0, created_by: 'u-x' })
  const r = await sync.syncPersonEvents('g1', 'p1', 'u')
  assert.deepEqual(r, { created: 0, updated: 0, removed: 0, skipped: 1 }); assert.equal(E.length, 1)
  P = person({ deleted_at: 'x' })
  await sync.syncPersonEvents('g1', 'p1', 'u')
  assert.equal(E.length, 1, 'sự kiện tay còn nguyên sau khi người bị xoá')
})

test('khác ngày với sự kiện tay → vẫn tạo bản tự động; người của dòng họ khác (id lạ) → không làm gì; không có chủ sự kiện → bỏ qua', async () => {
  E.push({ id: 'manual', person_id: null, family_id: 'f1', title: 'Giỗ Nguyễn Văn Tổ', event_type: 'death_anniversary', solar_date: null, lunar_month: 8, lunar_day: 1, is_leap_month: 0, recurrence: 'lunar_yearly', visibility_scope: 'family', family_group_id: null, auto_generated: 0, created_by: 'u-x' })
  assert.equal((await sync.syncPersonEvents('g1', 'p1', 'u')).created, 1)
  assert.deepEqual(await sync.syncPersonEvents('OTHER', 'p1', 'u'), { created: 0, updated: 0, removed: 0, skipped: 0 })
  E = []; P = person({ created_by: null })
  assert.deepEqual(await sync.syncPersonEvents('g1', 'p1', null), { created: 0, updated: 0, removed: 0, skipped: 1 })
})

test('syncPersonEventsSafe nuốt lỗi DB (đồng bộ lịch là phụ)', async () => {
  mockDb(() => { throw new Error('db down') })
  const s = fresh<typeof import('../src/services/familyTree/calendarSync')>('src/services/familyTree/calendarSync')
  await assert.doesNotReject(s.syncPersonEventsSafe('g1', 'p1', 'u'))
  void calls
})

test('giỗ có mốc neo solar_date (lịch lọc theo mốc neo): năm mất đã biết → ngày giỗ đầu; chưa biết → 1900-01-01', () => {
  const known = sync.desiredEvents(person({ death_date: '1990-01-01', death_precision: 'year' }))[0]
  assert.equal(known.solar_date, lunarToSolarISO(1990, 7, 15, false))
  assert.equal(sync.desiredEvents(person())[0].solar_date, '1900-01-01')
})
