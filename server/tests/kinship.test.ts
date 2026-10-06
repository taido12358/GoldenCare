import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSampleTree, buildLargeTree, FxTree } from './fixtures/familyTree'
import { buildGraph, Graph } from '../src/services/familyTree/graph'
import { kinship, kinshipPair } from '../src/services/familyTree/kinship'

function toGraph(t: FxTree, patch: (n: { id: string; gender: string; birthKey: string | null }) => void = () => {}): Graph {
  return buildGraph(
    t.persons.map(p => { const n = { id: p.id, gender: p.gender as string, birthKey: p.born ? String(p.born) : null }; patch(n); return { ...n, familyId: null, birthYear: p.born, deathYear: p.died } }),
    t.parents.map(e => ({ childId: e.child, parentId: e.parent, kind: e.kind })),
    t.unions.map((u, i) => ({ id: `u${i}`, aId: u.a, bId: u.b, kind: 'marriage', startedAt: null, endedAt: null, endReason: u.ended })),
  )
}
const tree = buildSampleTree()
const g = toGraph(tree)

test('ma trận xưng hô trên dữ liệu mẫu (≥ 40 cặp): "A gọi B là …"', () => {
  assert.ok(tree.kinship.length >= 40, `có ${tree.kinship.length} cặp`)
  const wrong: string[] = []
  for (const k of tree.kinship) {
    const r = kinship(g, k.from, k.to)
    if (r.term !== k.term) wrong.push(`${k.from}→${k.to}: mong đợi "${k.term}" nhưng được "${r.term}" [${r.status}] ${r.explanation}`)
  }
  assert.deepEqual(wrong, [])
})

// [người gọi, người được gọi, A gọi B, B gọi A] — hai chiều phải nghịch đảo đúng
const PAIRS: Array<[string, string, string, string]> = [
  ['an', 'duc', 'bố', 'con trai'], ['an', 'yen', 'mẹ', 'con trai'], ['hanh', 'chau', 'con gái', 'mẹ'],
  ['an', 'ca', 'ông nội', 'cháu nội'], ['chau', 'ca', 'ông ngoại', 'cháu ngoại'], ['an', 'to', 'cụ ông', 'chắt nội'],
  ['an', 'hanh', 'cô', 'cháu'], ['duc', 'ba', 'chú', 'cháu'], ['chau', 'duc', 'cậu', 'cháu'], ['thu', 'tu', 'dì', 'cháu'],
  ['duc', 'hanh', 'em gái', 'anh trai'], ['ba', 'hai', 'chị gái', 'em trai'], ['khoa', 'linh', 'em gái cùng cha khác mẹ', 'anh trai cùng cha khác mẹ'],
  ['an', 'chau', 'em họ', 'anh họ'], ['thu', 'duc', 'anh họ', 'em họ'], ['duc', 'thu', 'em họ', 'anh họ'],
  ['yen', 'ca', 'bố chồng', 'con dâu'], ['long', 'lan', 'mẹ vợ', 'con rể'], ['duc', 'long', 'em rể', 'anh vợ'],
  ['ba', 'lan', 'chị dâu', 'em chồng'], ['ca', 'hung', 'em rể', 'anh vợ'],
  ['duc', 'yen', 'vợ', 'chồng'], ['minh', 'tu', 'mẹ nuôi', 'con nuôi'], ['khoa', 'nga', 'mẹ kế', 'con riêng'],
]
test('hai chiều: B→A là nghịch đảo đúng của A→B', () => {
  const bad: string[] = []
  for (const [a, b, ab, ba] of PAIRS) {
    const x = kinship(g, a, b).term; const y = kinship(g, b, a).term
    if (x !== ab || y !== ba) bad.push(`${a}↔${b}: ${x}/${y} (mong đợi ${ab}/${ba})`)
  }
  assert.deepEqual(bad, [])
})

test('kinshipPair trả đủ 2 chiều; trực hệ: chú/cháu, bố/con, ông/cháu đối ngẫu', () => {
  const p = kinshipPair(g, 'an', 'ba')
  assert.equal(p.a_calls_b.term, 'ông chú'); assert.equal(p.b_calls_a.term, 'cháu')
  assert.equal(kinshipPair(g, 'ca', 'an').a_calls_b.term, 'cháu nội'); assert.equal(kinshipPair(g, 'ca', 'an').b_calls_a.term, 'ông nội')
  assert.equal(kinshipPair(g, 'duc', 'hai').a_calls_b.term, 'cô'); assert.equal(kinshipPair(g, 'duc', 'hai').b_calls_a.term, 'cháu')
  assert.equal(kinshipPair(g, 'to', 'chau').a_calls_b.term, 'chắt ngoại'); assert.equal(kinshipPair(g, 'to', 'chau').b_calls_a.term, 'cụ ông ngoại')
})

test('bên nội/ngoại, bậc và loại quan hệ', () => {
  assert.equal(kinship(g, 'an', 'ca').side, 'noi'); assert.equal(kinship(g, 'chau', 'ca').side, 'ngoai')
  assert.equal(kinship(g, 'thu', 'duc').side, 'ngoai', 'anh họ bên ngoại (qua mẹ Hai)')
  assert.equal(kinship(g, 'an', 'ca').relation, 'blood'); assert.equal(kinship(g, 'duc', 'yen').relation, 'spouse')
  assert.equal(kinship(g, 'yen', 'ca').relation, 'marriage'); assert.equal(kinship(g, 'yen', 'ca').side, 'thong_gia')
  assert.equal(kinship(g, 'an', 'binh').degree, 2)
})

test('chính mình / không trong cây / không có quan hệ', () => {
  assert.equal(kinship(g, 'an', 'an').status, 'self')
  assert.equal(kinship(g, 'an', 'khong-co').status, 'unrelated')
  const lone = buildGraph([...g.nodes.values(), { id: 'x', gender: 'male', familyId: null, birthYear: 1990, deathYear: null, birthKey: '1990' }], [...g.parentsOf.values()].flat(), g.unions)
  assert.equal(kinship(lone, 'an', 'x').status, 'unrelated')
})

test('thiếu giới tính → insufficient + missing, KHÔNG đoán', () => {
  const noGender = toGraph(tree, n => { if (n.id === 'duc') n.gender = 'unknown' })
  const r = kinship(noGender, 'an', 'duc')
  assert.equal(r.status, 'insufficient'); assert.equal(r.term, null); assert.deepEqual(r.missing, ['gender:duc'])
  // quan hệ không dựa vào giới của Đức vẫn xác định được
  assert.equal(kinship(noGender, 'an', 'binh').term, 'em gái')
  // ông nội phụ thuộc giới của cha (để biết nội/ngoại)
  assert.equal(kinship(noGender, 'an', 'ca').status, 'insufficient')
})

test('thiếu ngày sinh → insufficient khi cần thứ tự (anh/em, bác/chú); không cần thì vẫn trả', () => {
  const noBirth = toGraph(tree, n => { if (n.id === 'hanh') n.birthKey = null })
  const sib = kinship(noBirth, 'duc', 'hanh')
  assert.equal(sib.status, 'insufficient'); assert.ok(sib.missing.includes('birth:hanh')); assert.equal(sib.term, null)
  assert.equal(kinship(noBirth, 'an', 'hanh').status, 'insufficient', 'cô hay bác: cần so tuổi Hạnh với bố')
  assert.equal(kinship(noBirth, 'an', 'duc').term, 'bố', 'bố/mẹ không cần ngày sinh')
  assert.equal(kinship(noBirth, 'chau', 'hanh').term, 'mẹ')
  assert.equal(kinship(noBirth, 'chau', 'duc').term, 'cậu', 'cậu không phụ thuộc tuổi')
})

test('hai người cùng năm sinh (không phân biệt được) → insufficient, không đoán', () => {
  const tie = toGraph(tree, n => { if (n.id === 'hanh') n.birthKey = '1975' })
  assert.equal(kinship(tie, 'duc', 'hanh').status, 'insufficient')
  const precise = toGraph(tree, n => { if (n.id === 'hanh') n.birthKey = '1975-06'; if (n.id === 'duc') n.birthKey = '1975' })
  assert.equal(kinship(precise, 'duc', 'hanh').status, 'insufficient', 'chi tiết không đồng đều → vẫn hoà ở mức năm')
})

test('tuỳ chọn order: anh/chị/em họ theo thứ bậc nhánh (mặc định) hoặc theo tuổi thật', () => {
  assert.equal(kinship(g, 'chau', 'binh').term, 'chị họ', 'thứ bậc: Bình thuộc nhánh Đức (anh Hạnh)')
  assert.equal(kinship(g, 'chau', 'binh', { order: 'age' }).term, 'em họ', 'tuổi: Bình (2005) nhỏ hơn Châu (2004)')
  assert.equal(kinship(g, 'khoa', 'nam').term, 'anh họ'); assert.equal(kinship(g, 'khoa', 'nam', { order: 'age' }).term, 'em họ')
})

test('con nuôi / con riêng / vợ cũ: nhận đúng', () => {
  assert.equal(kinship(g, 'minh', 'tu').term, 'mẹ nuôi'); assert.equal(kinship(g, 'tu', 'minh').term, 'con nuôi')
  assert.equal(kinship(g, 'khoa', 'nga').term, 'mẹ kế'); assert.equal(kinship(g, 'nga', 'khoa').term, 'con riêng')
  const ex = kinship(g, 'ba', 'mai'); assert.equal(ex.term, 'vợ cũ'); assert.equal(ex.relation, 'spouse')
  // vợ cũ của bố không còn là "mẹ kế" của con riêng của vợ sau
  assert.equal(kinship(g, 'linh', 'mai').status, 'unrelated')
})

test('cây lớn 2000 người: một cặp trong < 5 ms (trung bình), không ném lỗi', () => {
  const big = buildLargeTree(2000, 3)
  const bg = toGraph(big)
  const ids = big.persons.map(p => p.id)
  let n = 0; const t0 = performance.now()
  for (let i = 0; i < ids.length && n < 300; i += 3) { kinship(bg, ids[i], ids[(i * 7 + 13) % ids.length]); n++ }
  const per = (performance.now() - t0) / n
  assert.ok(per < 5, `trung bình ${per.toFixed(2)} ms/cặp`)
})
