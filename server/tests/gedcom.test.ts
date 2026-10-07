import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSampleTree, buildLargeTree, FxTree } from './fixtures/familyTree'
import { exportGedcom, parseGedcom, planFromGedcom, toGedDate, fromGedDate, GPerson, GParent, GUnionIn, MAX_GEDCOM_PERSONS } from '../src/services/familyTree/gedcom'
import { checkPlan } from '../src/services/familyTree/import'
import { buildGraph } from '../src/services/familyTree/graph'

function toInputs(t: FxTree): { people: GPerson[]; parents: GParent[]; unions: GUnionIn[] } {
  return {
    people: t.persons.map(p => {
      const [family, ...rest] = p.name.split(' ')
      return { id: p.id, display_name: p.name, family_name: family, given_name: rest.join(' '), gender: p.gender, birth_date: p.born ? String(p.born) : null, death_date: p.died ? String(p.died) : null, is_deceased: !!p.died, birth_lunar: null, death_lunar: p.died ? '15/7' : null, burial_place: null, bio: null }
    }),
    parents: t.parents.map(e => ({ child_id: e.child, parent_id: e.parent, kind: e.kind })),
    unions: t.unions.map((u, i) => ({ id: `u${i}`, person_a_id: u.a, person_b_id: u.b, started_at: null, ended_at: null, end_reason: u.ended === 'divorce' ? 'divorce' : u.ended })),
  }
}
const sample = buildSampleTree()
const exportSample = (): string => { const i = toInputs(sample); return exportGedcom(i.people, i.parents, i.unions, { groupName: 'Họ Nguyễn', today: '2026-10-06' }) }

test('ngày GEDCOM ↔ ngày không đầy đủ', () => {
  assert.equal(toGedDate('1950'), '1950'); assert.equal(toGedDate('1950-03'), 'MAR 1950'); assert.equal(toGedDate('1950-03-07'), '7 MAR 1950'); assert.equal(toGedDate(null), null)
  for (const [raw, want] of [['5 MAR 1950', '1950-03-05'], ['MAR 1950', '1950-03'], ['1950', '1950'], ['ABT 1950', '1950'], ['BET 1940 AND 1950', '1940'], ['bef 12 dec 1999', '1999-12-12'], ['FROM 1900 TO 1910', '1900'], ['Unknown', null], ['', null], ['31 FOO 1950', '1950']] as const) {
    assert.equal(fromGedDate(raw), want, raw)
  }
})

test('xuất: HEAD/UTF-8/TRLR, đúng số INDI/FAM, giới tính, ngày, giỗ âm lịch trong NOTE, PEDI con nuôi, DIV ly hôn', () => {
  const g = exportSample()
  assert.ok(g.startsWith('0 HEAD\r\n') && g.endsWith('0 TRLR\r\n')); assert.match(g, /1 CHAR UTF-8/); assert.match(g, /2 VERS 5\.5\.1/)
  assert.equal((g.match(/^0 @I\d+@ INDI$/gm) ?? []).length, 22)
  assert.match(g, /1 NAME Văn An \/Nguyễn\//); assert.match(g, /2 GIVN Văn An/); assert.match(g, /2 SURN Nguyễn/)
  assert.match(g, /1 SEX M/); assert.match(g, /1 SEX F/); assert.match(g, /1 BIRT\r\n2 DATE 1920/); assert.match(g, /1 DEAT\r\n2 DATE 1990/)
  assert.match(g, /Giỗ \(âm lịch\): 15\/7/)
  assert.match(g, /2 PEDI adopted/, 'Minh là con nuôi của Tư'); assert.match(g, /1 DIV Y/, 'Ba–Mai ly hôn')
  const famCount = (g.match(/^0 @F\d+@ FAM$/gm) ?? []).length
  assert.equal(famCount, 8, 'số gia đình') // 7 cặp vợ/chồng + nhóm con của một cha/mẹ chưa kết hôn (Tư → Minh)
  for (const line of g.split('\r\n')) assert.ok(line.length <= 255, `dòng quá dài: ${line.slice(0, 30)}`)
})

test('xuất: xuống dòng/ký tự @/dòng dài được mã hoá an toàn (CONT/CONC, @@)', () => {
  const i = toInputs(sample)
  i.people[2].bio = `Dòng 1 với email a@b.c\nDòng 2 ${'rất dài '.repeat(80)}`
  const g = exportGedcom(i.people, i.parents, i.unions, { groupName: 'X', today: '2026-10-06' })
  assert.match(g, /1 NOTE .*Dòng 1 với email a@@b\.c/); assert.match(g, /2 CONT Dòng 2/); assert.match(g, /2 CONC /)
  for (const line of g.split('\r\n')) assert.ok(line.length <= 255)
  const back = parseGedcom(g).persons[2]
  assert.match(back.notes, /Dòng 1 với email a@b\.c\nDòng 2 rất dài rất dài/, 'đọc lại đúng nội dung')
})

test('khứ hồi: xuất → nhập vào dòng họ trống cho cây TƯƠNG ĐƯƠNG (người, giới tính, năm sinh/mất, cha mẹ + loại, vợ chồng + ly hôn)', () => {
  const parsed = parseGedcom(exportSample())
  assert.deepEqual(parsed.issues.filter(i => i.level === 'error'), [])
  const plan = planFromGedcom(parsed, [])
  assert.equal(plan.persons.length, 22); assert.equal(plan.parents.length, sample.parents.length); assert.equal(plan.unions.length, sample.unions.length)
  const byName = new Map(plan.persons.map(p => [p.name, p] as const))
  for (const p of sample.persons) {
    const got = byName.get(p.name)!
    assert.ok(got, p.name); assert.equal(got.gender, p.gender, p.name); assert.equal(got.birth, p.born, p.name); assert.equal(got.death, p.died, p.name); assert.equal(!!got.deceased, !!p.died, p.name)
  }
  const nameOf = new Map(plan.persons.map(p => [p.key, p.name] as const))
  const edges = new Set(plan.parents.map(e => `${nameOf.get(e.childKey)}<${nameOf.get(e.parentKey)}:${e.kind}`))
  for (const e of sample.parents) {
    const c = sample.persons.find(p => p.id === e.child)!.name; const p = sample.persons.find(x => x.id === e.parent)!.name
    assert.ok(edges.has(`${c}<${p}:${e.kind}`), `${c} < ${p} (${e.kind})`)
  }
  const divorced = plan.unions.filter(u => u.endReason === 'divorce')
  assert.equal(divorced.length, 1)
  // kiểm tra ràng buộc sạch (không vòng lặp / trùng) trên đồ thị trống
  const chk = checkPlan({ graph: buildGraph([], [], []), plan, idOf: k => k }, null)
  assert.deepEqual(chk.errors, [])
})

test('nhập lại cùng tệp vào cây đã có → gộp hết, không tạo trùng (idempotent)', () => {
  const parsed = parseGedcom(exportSample())
  const first = planFromGedcom(parsed, [])
  const existing = first.persons.map((p, i) => ({ id: `e${i}`, display_name: p.name, gender: p.gender, birth_year: p.birth }))
  const again = planFromGedcom(parsed, existing)
  assert.equal(again.persons.length, 0); assert.equal(again.parents.length, sample.parents.length)
})

test('phân tích tệp GEDCOM thật kiểu phần mềm khác: BOM, thẻ lạ, tên "Văn An /Nguyễn/", NAME thiếu GIVN/SURN, ngày khoảng, CONC', () => {
  const ged = [
    '﻿0 HEAD', '1 SOUR Other', '2 VERS 9', '1 CHAR UTF-8', '1 _CUSTOM something',
    '0 @I1@ INDI', '1 NAME Thị Lan /Lê/', '1 SEX F', '1 BIRT', '2 DATE ABT 1952', '2 PLAC Hà Nội', '1 OBJE', '2 FILE x.jpg',
    '0 @I2@ INDI', '1 NAME Văn Cả /Nguyễn/', '1 SEX M', '1 BIRT', '2 DATE 5 MAY 1950', '1 DEAT Y', '1 NOTE Dòng một', '2 CONC  nối tiếp', '2 CONT Dòng hai',
    '0 @I3@ INDI', '1 NAME Nguyễn Văn Đức', '1 FAMC @F1@', '2 PEDI birth',
    '0 @F1@ FAM', '1 HUSB @I2@', '1 WIFE @I1@', '1 CHIL @I3@', '1 MARR', '2 DATE 1 JAN 1972',
    '0 TRLR',
  ].join('\n')
  const p = parseGedcom(ged)
  assert.deepEqual(p.issues.filter(i => i.level === 'error'), [])
  const [lan, ca, duc] = p.persons
  assert.deepEqual({ n: lan.name, g: lan.gender, b: lan.birth }, { n: 'Lê Thị Lan', g: 'female', b: '1952' })
  assert.deepEqual({ n: ca.name, b: ca.birth, d: ca.deceased }, { n: 'Nguyễn Văn Cả', b: '1950-05-05', d: true })
  assert.equal(ca.notes, 'Dòng một nối tiếp\nDòng hai'); assert.equal(duc.name, 'Nguyễn Văn Đức')
  const plan = planFromGedcom(p, [])
  assert.equal(plan.unions[0].startedAt, '1972-01-01'); assert.equal(plan.parents.length, 2)
})

test('tệp hỏng/độc hại bị từ chối an toàn: không phải GEDCOM, rỗng, quá lớn, quá nhiều người, tham chiếu thiếu', () => {
  assert.ok(parseGedcom('Xin chào đây là văn bản').issues.some(i => i.level === 'error'))
  assert.ok(parseGedcom('').issues.some(i => i.level === 'error'))
  assert.ok(parseGedcom('0 HEAD\n0 TRLR').issues.some(i => /không có người/.test(i.message)))
  assert.ok(parseGedcom('x'.repeat(5_000_001)).issues.some(i => /quá lớn/.test(i.message)))
  const many = ['0 HEAD', ...Array.from({ length: MAX_GEDCOM_PERSONS + 1 }, (_, i) => `0 @I${i}@ INDI\n1 NAME A${i} /B/`), '0 TRLR'].join('\n')
  assert.ok(parseGedcom(many).issues.some(i => /Tối đa/.test(i.message)))
  const dangling = parseGedcom('0 HEAD\n0 @I1@ INDI\n1 NAME A /B/\n0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I9@\n1 CHIL @I8@\n0 TRLR')
  const plan = planFromGedcom(dangling, [])
  assert.ok(plan.issues.some(i => /không tìm thấy vợ/.test(i.message)) && plan.issues.some(i => /không tìm thấy con/.test(i.message)))
  const evil = parseGedcom('0 HEAD\n0 @I1@ INDI\n1 NAME <script>alert(1)</script> /X/\n1 NOTE ${process.exit(1)} require("fs")\n0 TRLR')
  assert.equal(evil.persons.length, 1) // chỉ là văn bản; việc lọc ký tự lạ nằm ở bước tạo người
})

test('vòng lặp trong tệp (A là cha của B, B là cha của A) bị chặn bởi bộ kiểm tra ràng buộc khi nhập', () => {
  const ged = ['0 HEAD', '0 @I1@ INDI', '1 NAME A /X/', '1 SEX M', '1 BIRT', '2 DATE 1950', '0 @I2@ INDI', '1 NAME B /X/', '1 SEX M', '1 BIRT', '2 DATE 1975',
    '0 @F1@ FAM', '1 HUSB @I1@', '1 CHIL @I2@', '0 @F2@ FAM', '1 HUSB @I2@', '1 CHIL @I1@', '0 TRLR'].join('\n')
  const plan = planFromGedcom(parseGedcom(ged), [])
  const chk = checkPlan({ graph: buildGraph([], [], []), plan, idOf: k => k }, null)
  assert.ok(chk.errors.some(e => /vòng lặp/.test(e.message)))
})

test('hiệu năng: xuất + đọc + lập kế hoạch cây 2000 người dưới 2 giây', () => {
  const big = buildLargeTree(2000, 9)
  const i = toInputs(big)
  const t0 = performance.now()
  const g = exportGedcom(i.people, i.parents, i.unions, { groupName: 'Lớn', today: '2026-10-06' })
  const parsed = parseGedcom(g)
  const plan = planFromGedcom(parsed, [])
  const chk = checkPlan({ graph: buildGraph([], [], []), plan, idOf: k => k }, null)
  const ms = performance.now() - t0
  assert.equal(plan.persons.length, big.persons.length); assert.deepEqual(chk.errors, [])
  assert.ok(ms < 2000, `mất ${ms.toFixed(0)} ms`)
})

test('hồi quy (bắt được khi chạy MySQL thật): nhập lại GEDCOM vào cây ĐÃ CÓ đủ cạnh cha mẹ → không lỗi, không cạnh mới', () => {
  const parsed = parseGedcom(exportSample())
  const first = planFromGedcom(parsed, [])
  // dựng "cây đã có" = chính kế hoạch đầu tiên (người + cạnh + vợ chồng) với id e<i>
  const idOfKey = new Map(first.persons.map((p, i) => [p.key, `e${i}`] as const))
  const existing = first.persons.map(p => ({ id: idOfKey.get(p.key) as string, display_name: p.name, gender: p.gender, birth_year: p.birth }))
  const graph = buildGraph(
    first.persons.map(p => ({ id: idOfKey.get(p.key) as string, gender: p.gender, familyId: null, birthYear: p.birth, deathYear: p.death, birthKey: p.birth ? String(p.birth) : null })),
    first.parents.map(e => ({ childId: idOfKey.get(e.childKey) as string, parentId: idOfKey.get(e.parentKey) as string, kind: e.kind ?? 'biological' })),
    first.unions.map((u, i) => ({ id: `u${i}`, aId: idOfKey.get(u.aKey) as string, bId: idOfKey.get(u.bKey) as string, kind: 'marriage', startedAt: null, endedAt: null, endReason: u.endReason ?? null })),
  )
  const again = planFromGedcom(parsed, existing)
  const chk = checkPlan({ graph, plan: again, idOf: k => k }, null)
  assert.deepEqual(chk.errors, []); assert.equal(again.persons.length, 0); assert.equal(again.parents.length, 0, 'mọi cạnh đã có sẵn bị bỏ qua'); assert.equal(again.unions.length, 0)
})
