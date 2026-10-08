import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'path'
import { loadWebModule } from './webLoader'
import type * as DI from '../../web/src/utils/dateInput'
import type * as PF from '../../web/src/utils/personForm'
import { validatePersonInput } from '../src/services/familyTree/persons'

const W = (f: string): string => path.resolve(__dirname, '../../web/src/utils', f)
const di = loadWebModule<typeof DI>(W('dateInput.ts'))
const pf = loadWebModule<typeof PF>(W('personForm.ts'))
const NOW = new Date('2026-10-06T00:00:00Z')

test('stringFromParts: chỉ năm / năm-tháng / đủ ngày; rỗng → null', () => {
  assert.deepEqual(di.stringFromParts({ y: '1950', m: '', d: '' }, NOW), { value: '1950', error: null })
  assert.deepEqual(di.stringFromParts({ y: '1950', m: '3', d: '' }, NOW), { value: '1950-03', error: null })
  assert.deepEqual(di.stringFromParts({ y: '1950', m: '3', d: '7' }, NOW), { value: '1950-03-07', error: null })
  assert.deepEqual(di.stringFromParts({ y: '', m: '', d: '' }, NOW), { value: null, error: null })
})

test('stringFromParts: lỗi tiếng Việt rõ ràng', () => {
  const bad = [{ y: '', m: '3', d: '' }, { y: '95', m: '', d: '' }, { y: '1950', m: '13', d: '' }, { y: '1950', m: '', d: '5' }, { y: '1951', m: '2', d: '29' }, { y: '3000', m: '', d: '' }, { y: '1950', m: 'x', d: '' }]
  for (const p of bad) { const r = di.stringFromParts(p, NOW, 'Ngày sinh'); assert.equal(r.value, null, JSON.stringify(p)); assert.match(r.error ?? '', /^Ngày sinh:/, JSON.stringify(p)) }
  assert.equal(di.stringFromParts({ y: '1952', m: '2', d: '29' }, NOW).value, '1952-02-29', 'năm nhuận')
})

test('stringFromParts khớp với validator của server (cùng chấp nhận / cùng từ chối)', () => {
  const cases = [{ y: '1950', m: '', d: '' }, { y: '1950', m: '2', d: '' }, { y: '1950', m: '2', d: '28' }, { y: '1951', m: '2', d: '29' }, { y: '1952', m: '2', d: '29' }, { y: '1950', m: '4', d: '31' }, { y: '1999', m: '12', d: '31' }]
  for (const c of cases) {
    const client = di.stringFromParts(c, NOW)
    const server = validatePersonInput({ display_name: 'A', birth_date: client.value ?? 'x' }, 'create', NOW)
    assert.equal(client.error === null, server.errors.length === 0, JSON.stringify(c))
  }
})

test('partsFromString ↔ stringFromParts vòng khứ hồi; formatViDate', () => {
  for (const s of ['1950', '1950-03', '1950-03-07']) assert.equal(di.stringFromParts(di.partsFromString(s), NOW).value, s)
  assert.equal(di.formatViDate('1950'), '1950'); assert.equal(di.formatViDate('1950-03'), '03/1950'); assert.equal(di.formatViDate('1950-03-07'), '07/03/1950'); assert.equal(di.formatViDate(null), '')
})

test('validateLunar', () => {
  assert.deepEqual(di.validateLunar('', ''), { day: null, month: null, error: null })
  assert.deepEqual(di.validateLunar('15', '7'), { day: 15, month: 7, error: null })
  for (const [d, m] of [['0', '7'], ['31', '7'], ['15', '13'], ['15', ''], ['', '7']]) assert.ok(di.validateLunar(d, m).error, `${d}/${m}`)
})

const person = (o: Partial<PF.PersonLike> = {}): PF.PersonLike => ({
  family_name: 'Nguyễn', given_name: 'Văn An', display_name: 'Nguyễn Văn An', alias_names: [], gender: 'male', birth_date: '1950-03-07', birth_lunar_day: 21, birth_lunar_month: 1, birth_lunar_is_leap: false,
  is_deceased: false, death_date: null, death_lunar_day: null, death_lunar_month: null, death_lunar_is_leap: false, burial_place: null, bio: null, family_id: 'f1', visibility: 'group', ...o,
})

test('buildPersonPayload (tạo mới): ghép tên, bỏ giá trị rỗng, ngày thiếu', () => {
  const s = { ...pf.EMPTY_FORM, family_name: 'Trần', given_name: 'Thị Hoa', gender: 'female' as const, birth: { y: '1925', m: '', d: '' }, is_deceased: true, death: { y: '2005', m: '8', d: '' }, death_lunar_day: '15', death_lunar_month: '7' }
  const r = pf.buildPersonPayload(s, undefined, NOW)
  assert.deepEqual(r.errors, [])
  assert.equal(r.payload.display_name, 'Trần Thị Hoa'); assert.equal(r.payload.birth_date, '1925'); assert.equal(r.payload.death_date, '2005-08')
  assert.equal(r.payload.death_lunar_day, 15); assert.equal(r.payload.death_lunar_month, 7); assert.equal(r.payload.is_deceased, true)
  assert.ok(!('bio' in r.payload) && !('burial_place' in r.payload))
  // payload hợp lệ với validator của server
  assert.deepEqual(validatePersonInput(r.payload, 'create', NOW).errors, [])
})

test('buildPersonPayload: thiếu tên / ngày sai → lỗi; chưa đánh dấu đã mất thì bỏ qua ngày mất', () => {
  assert.ok(pf.buildPersonPayload({ ...pf.EMPTY_FORM }, undefined, NOW).errors.includes('Hãy nhập tên'))
  const bad = pf.buildPersonPayload({ ...pf.EMPTY_FORM, given_name: 'A', birth: { y: '1950', m: '2', d: '30' } }, undefined, NOW)
  assert.match(bad.errors[0], /Ngày sinh/)
  const alive = pf.buildPersonPayload({ ...pf.EMPTY_FORM, given_name: 'A', death: { y: '1999', m: '', d: '' } }, undefined, NOW)
  assert.deepEqual(alive.errors, []); assert.ok(!('death_date' in alive.payload))
})

test('buildPersonPayload (sửa): chỉ gửi trường đã đổi; đổi ngày dương không gửi âm lịch cũ (để server tự tính lại)', () => {
  const orig = person()
  const same = pf.buildPersonPayload(pf.stateFromPerson(orig), orig, NOW)
  assert.deepEqual(same.payload, {}, 'không đổi gì → payload rỗng')
  const s = { ...pf.stateFromPerson(orig), birth: { y: '1950', m: '3', d: '8' }, bio: '  Thợ mộc  ' }
  const r = pf.buildPersonPayload(s, orig, NOW)
  assert.deepEqual(r.payload, { birth_date: '1950-03-08', bio: 'Thợ mộc' })
  const lun = pf.buildPersonPayload({ ...pf.stateFromPerson(orig), birth_lunar_day: '22' }, orig, NOW)
  assert.equal(lun.payload.birth_lunar_day, 22); assert.equal(lun.payload.birth_lunar_month, 1)
  const badLun = pf.buildPersonPayload({ ...pf.stateFromPerson(orig), birth_lunar_month: '' }, orig, NOW)
  assert.ok(badLun.errors.length > 0, 'ngày âm thiếu tháng → lỗi')
})

test('buildPersonPayload (sửa): chuyển từ đã mất → còn sống xoá ngày mất; xoá ngày sinh gửi null', () => {
  const orig = person({ is_deceased: true, death_date: '2000', death_lunar_day: 1, death_lunar_month: 2 })
  const r = pf.buildPersonPayload({ ...pf.stateFromPerson(orig), is_deceased: false }, orig, NOW)
  assert.equal(r.payload.is_deceased, false); assert.equal(r.payload.death_date, null)
  const nb = pf.buildPersonPayload({ ...pf.stateFromPerson(person()), birth: { y: '', m: '', d: '' } }, person(), NOW)
  assert.equal(nb.payload.birth_date, null)
})

test('stateFromPerson: tên hiển thị tuỳ chỉnh được giữ (display_touched)', () => {
  assert.equal(pf.stateFromPerson(person()).display_touched, false)
  assert.equal(pf.stateFromPerson(person({ display_name: 'Cụ Đồ Nguyễn' })).display_touched, true)
})
