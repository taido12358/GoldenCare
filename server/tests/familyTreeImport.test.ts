import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseImportText, planImport, checkPlan, normName, parseRef, MAX_IMPORT_ROWS, ExistingPerson } from '../src/services/familyTree/import'
import { buildGraph } from '../src/services/familyTree/graph'

const SAMPLE = `Họ tên\tGiới tính\tNăm sinh\tNăm mất\tCha\tMẹ\tVợ/chồng
Nguyễn Văn Tổ\tNam\t1920\t1990\t\t\tTrần Thị Hoa
Trần Thị Hoa\tNữ\t1925\t2005
Nguyễn Văn Cả\tNam\t1950\t\tNguyễn Văn Tổ\tTrần Thị Hoa\tLê Thị Lan
Lê Thị Lan\tNữ\t1952
Nguyễn Văn Đức\tNam\t1975\t\tNguyễn Văn Cả\tLê Thị Lan`

test('normName: bỏ dấu, đ→d, hạ chữ, gộp khoảng trắng', () => {
  assert.equal(normName('  Nguyễn   Văn  ĐỨC '), 'nguyen van duc'); assert.equal(normName('Đào Thị Mận'), 'dao thi man')
})

test('parseRef: "Tên (năm)" tách năm; rỗng → null', () => {
  assert.deepEqual(parseRef('Nguyễn Văn A (1950)'), { raw: 'Nguyễn Văn A (1950)', name: 'Nguyễn Văn A', year: 1950 })
  assert.equal(parseRef('  ')?.name, undefined); assert.equal(parseRef('Lê B')?.year, null)
})

test('parseImportText: tab/phẩy/chấm phẩy; có hoặc không có dòng tiêu đề; giữ số dòng gốc', () => {
  const a = parseImportText(SAMPLE)
  assert.equal(a.issues.length, 0); assert.equal(a.rows.length, 5); assert.equal(a.rows[0].line, 2, 'dòng 1 là tiêu đề')
  assert.deepEqual({ g: a.rows[0].gender, b: a.rows[0].birth, d: a.rows[0].death, sp: a.rows[0].spouse?.name }, { g: 'male', b: 1920, d: 1990, sp: 'Trần Thị Hoa' })
  const csv = parseImportText('Nguyễn Văn A,Nam,1950\nNguyễn Thị B,Nữ,1952,,,,Nguyễn Văn A')
  assert.equal(csv.rows.length, 2); assert.equal(csv.rows[1].spouse?.name, 'Nguyễn Văn A')
  const semi = parseImportText('Nguyễn Văn A;nam;1950\nNguyễn Thị B;nu;1952')
  assert.equal(semi.rows[1].gender, 'female')
})

test('parseImportText: lỗi từng dòng bằng tiếng Việt (thiếu tên, giới tính/năm sai, mất trước sinh, ký tự lạ, quá dài)', () => {
  const r = parseImportText('\tNam\t1950\nA B\tkhác\t1950\nC D\tNam\t19x0\nE F\tNữ\t2000\t1990\n<b>G</b>\tNam\nH I\t\t\t\t\t\t')
  const byLine = (n: number): string => r.issues.filter(i => i.line === n).map(i => i.message).join('|')
  assert.match(byLine(1), /Thiếu họ tên/); assert.match(byLine(2), /Giới tính/); assert.match(byLine(3), /Năm sinh/); assert.match(byLine(4), /Năm mất không được trước/); assert.match(byLine(5), /ký tự không hợp lệ/)
  assert.equal(parseImportText('').issues[0].level, 'error')
  assert.ok(parseImportText('A'.repeat(MAX_IMPORT_ROWS * 300)).issues[0].message.includes('quá dài'))
  const many = parseImportText(Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `Người ${i}`).join('\n'))
  assert.ok(many.issues.some(i => i.message.includes('Tối đa')))
})

// Cột: họ tên | giới tính | năm sinh | năm mất | cha | mẹ | vợ/chồng
const r = (name: string, gender = '', birth = '', father = '', mother = '', spouse = '', death = ''): string => [name, gender, birth, death, father, mother, spouse].join('	')

test('planImport: nối đúng cha/mẹ/vợ chồng trong bảng; suy ra giới tính từ vai; vợ chồng không bị nhân đôi', () => {
  const p = planImport(parseImportText(SAMPLE).rows, [])
  assert.deepEqual(p.issues.filter(i => i.level === 'error'), [])
  assert.equal(p.persons.length, 5)
  const keyOf = (name: string): string => p.persons.find(x => x.name === name)!.key
  assert.ok(p.parents.some(e => e.childKey === keyOf('Nguyễn Văn Cả') && e.parentKey === keyOf('Nguyễn Văn Tổ')))
  assert.equal(p.parents.length, 4, 'Cả (cha+mẹ) + Đức (cha+mẹ)')
  assert.equal(p.unions.length, 2, 'Tổ–Hoa (khai ở 1 phía) và Cả–Lan')
  const noGender = planImport(parseImportText([r('Con A', '', '2000', 'Cha B', 'Mẹ C'), r('Cha B'), r('Mẹ C')].join('\n')).rows, [])
  assert.deepEqual(noGender.persons.map(x => x.gender), ['unknown', 'male', 'female'])
})

test('planImport: tên cha/mẹ trùng nhiều người → LỖI bắt chỉ rõ; có kèm năm sinh thì phân biệt được; không tìm thấy → lỗi', () => {
  const rows = parseImportText([r('Nguyễn Văn A', 'Nam', '1950'), r('Nguyễn Văn A', 'Nam', '1980'), r('Con', '', '2005', 'Nguyễn Văn A'), r('Con2', '', '2006', 'Nguyễn Văn A (1980)'), r('Con3', '', '2007', 'Không Có')].join('\n')).rows
  const p = planImport(rows, [])
  const msg = (line: number): string => p.issues.filter(i => i.line === line && i.level === 'error').map(i => i.message).join('|')
  assert.match(msg(3), /trùng tên với 2 người/); assert.equal(msg(4), ''); assert.match(msg(5), /Không tìm thấy cha/)
})

test('planImport: tham chiếu người ĐÃ CÓ trong cây; cảnh báo trùng người đã có / trùng dòng', () => {
  const existing: ExistingPerson[] = [{ id: 'e1', display_name: 'Nguyễn Văn Tổ', gender: 'male', birth_year: 1920 }]
  const p = planImport(parseImportText([r('Nguyễn Văn Cả', 'Nam', '1950', 'Nguyễn Văn Tổ (1920)'), r('Nguyễn Văn Tổ', 'Nam', '1920'), r('Nguyễn Văn Tổ', 'Nam', '1920')].join('\n')).rows, existing)
  assert.ok(p.issues.some(i => i.level === 'warning' && /Gộp với/.test(i.message)))
  assert.ok(p.issues.some(i => i.level === 'warning' && /Trùng với dòng/.test(i.message)))
  // tham chiếu duy nhất tới người đã có (không có hàng cùng tên trong bảng)
  const only = planImport(parseImportText(r('Nguyễn Văn Cả', 'Nam', '1950', 'Nguyễn Văn Tổ')).rows, existing)
  assert.deepEqual(only.parents, [{ childKey: 'r1', parentKey: 'e1', line: 1 }])
})

test('planImport: tự làm cha/mẹ của chính mình → lỗi', () => {
  const p = planImport(parseImportText(r('Nguyễn Văn A', 'Nam', '1950', 'Nguyễn Văn A (1950)')).rows, [])
  assert.ok(p.issues.some(i => /chính mình/.test(i.message)))
})

const emptyGraph = buildGraph([], [], [])
const check = (text: string, existing: ExistingPerson[] = []) => {
  const plan = planImport(parseImportText(text).rows, existing)
  return checkPlan({ graph: emptyGraph, plan, idOf: k => k }, null)
}

test('checkPlan: vòng lặp bị chặn; cha nhỏ tuổi hơn con → cần xác nhận; bình thường thì sạch', () => {
  assert.ok(check([r('A', 'Nam', '1950', 'B'), r('B', 'Nam', '1975', 'A')].join('\n')).errors.some(e => /vòng lặp/.test(e.message)))
  const age = check([r('Cha', 'Nam', '1990'), r('Con', '', '1995', 'Cha')].join('\n'))
  assert.equal(age.errors.length, 0); assert.ok(age.confirms.some(c => /hơn con/.test(c.message)))
  assert.deepEqual(check([r('Cha', 'Nam', '1950'), r('Con', '', '1980', 'Cha')].join('\n')).confirms, [])
})

test('checkPlan: vợ chồng là anh em ruột → cần xác nhận; cha mẹ cùng giới chỉ cảnh báo', () => {
  const sib = check([r('Cha', 'Nam', '1950'), r('Me', 'Nữ', '1952'), r('Anh', 'Nam', '1975', 'Cha', 'Me', 'Em'), r('Em', 'Nữ', '1978', 'Cha', 'Me')].join('\n'))
  assert.ok(sib.confirms.some(c => /anh\/chị\/em ruột/.test(c.message)))
  const same = check([r('Cha1', 'Nam', '1950'), r('Cha2', 'Nam', '1952'), r('Con', '', '1980', 'Cha1', 'Cha2')].join('\n'))
  assert.equal(same.errors.length, 0); assert.ok(same.infos.some(i => /cùng giới/.test(i.message)))
})

test('hiệu năng: bảng dán 200 và 500 dòng (cây nhị phân ~9 đời) xử lý nhanh', () => {
  const N = 500
  const lines: string[] = []
  for (let i = 0; i < N; i++) {
    const parent = i === 0 ? '' : Math.floor((i - 1) / 2)
    const gen = Math.floor(Math.log2(i + 1))
    const isFatherSlot = parent !== '' && (i - 1) % 2 === 0
    lines.push(r(`Người ${i}`, i % 2 ? 'Nam' : 'Nữ', String(1500 + gen * 25 + (i % 7)), isFatherSlot ? `Người ${parent}` : '', !isFatherSlot && parent !== '' ? `Người ${parent}` : ''))
  }
  for (const n of [200, N]) {
    const t0 = performance.now()
    const parsed = parseImportText(lines.slice(0, n).join('\n'))
    const plan = planImport(parsed.rows, [])
    const chk = checkPlan({ graph: emptyGraph, plan, idOf: k => k }, null)
    const ms = performance.now() - t0
    assert.equal(parsed.issues.filter(i => i.level === 'error').length, 0)
    assert.equal(plan.issues.filter(i => i.level === 'error').length, 0, JSON.stringify(plan.issues.slice(0, 2)))
    assert.equal(chk.errors.length, 0, JSON.stringify(chk.errors.slice(0, 2)))
    assert.ok(ms < 3000, `${n} dòng mất ${ms.toFixed(0)} ms`)
  }
})

test('nhập lại / người đã có trong cây: gộp (không tạo bản mới), quan hệ nối vào người đã có; cạnh đã có sẵn bị bỏ qua êm (idempotent)', () => {
  const existing: ExistingPerson[] = [{ id: 'e-to', display_name: 'Nguyễn Văn Tổ', gender: 'male', birth_year: 1920 }, { id: 'e-ca', display_name: 'Nguyễn Văn Cả', gender: 'male', birth_year: 1950 }]
  const text = [r('Nguyễn Văn Tổ', 'Nam', '1920'), r('Nguyễn Văn Cả', 'Nam', '1950', 'Nguyễn Văn Tổ'), r('Nguyễn Văn Đức', 'Nam', '1975', 'Nguyễn Văn Cả')].join('\n')
  const plan = planImport(parseImportText(text).rows, existing)
  assert.deepEqual(plan.persons.map(p => p.name), ['Nguyễn Văn Đức'], 'chỉ Đức là người mới')
  assert.ok(plan.issues.some(i => /Gộp với/.test(i.message)))
  assert.deepEqual(plan.issues.filter(i => i.level === 'error'), [], 'tên cha không còn bị coi là trùng (dòng gộp + người có sẵn là MỘT)')
  // đồ thị hiện có đã có cạnh Cả→Tổ: nhập lại không lỗi, cạnh bị loại khỏi kế hoạch; cạnh Đức→Cả (mới) giữ lại
  const g = buildGraph(existing.map(p => ({ id: p.id, gender: p.gender, familyId: null, birthYear: p.birth_year, deathYear: null, birthKey: String(p.birth_year) })), [{ childId: 'e-ca', parentId: 'e-to', kind: 'biological' }], [])
  const chk = checkPlan({ graph: g, plan, idOf: k => (k === 'r3' ? 'new-duc' : k) }, null)
  assert.deepEqual(chk.errors, [])
  assert.deepEqual(plan.parents.map(e => [e.childKey, e.parentKey]), [['r3', 'e-ca']])
})

test('trùng nhiều người đã có → vẫn tạo mới + cảnh báo; năm sinh mâu thuẫn → không gộp', () => {
  const existing: ExistingPerson[] = [{ id: 'a', display_name: 'Lê Văn B', gender: 'male', birth_year: 1950 }, { id: 'b', display_name: 'Lê Văn B', gender: 'male', birth_year: 1980 }]
  const multi = planImport(parseImportText(r('Lê Văn B')).rows, existing)
  assert.equal(multi.persons.length, 1); assert.ok(multi.issues.some(i => /Trùng tên với 2 người đã có/.test(i.message)))
  const diff = planImport(parseImportText(r('Lê Văn B', 'Nam', '1990')).rows, existing)
  assert.equal(diff.persons.length, 1); assert.equal(diff.issues.length, 0)
})
