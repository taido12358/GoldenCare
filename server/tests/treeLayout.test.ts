import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSampleTree, buildLargeTree, FxTree } from './fixtures/familyTree'
import type * as TL from '../../web/src/utils/treeLayout'
import path from 'path'
import { loadWebModule } from './webLoader'

const { layoutTree, findOverlaps, nodeCenter, DEFAULT_LAYOUT } = loadWebModule<typeof TL>(path.resolve(__dirname, '../../web/src/utils/treeLayout.ts'))
type LayoutInput = TL.LayoutInput

// Bố cục là mã THUẦN của web (web/src/utils/treeLayout.ts) — được kiểm thử ở đây vì web chưa có bộ chạy test riêng.
function input(t: FxTree, rootId: string, direction: LayoutInput['direction'], extra: Partial<LayoutInput> = {}): LayoutInput {
  return {
    persons: t.persons.map(p => ({ id: p.id, gender: p.gender, birthKey: p.born ? String(p.born) : null })),
    parents: t.parents.map(e => ({ child_id: e.child, parent_id: e.parent, kind: e.kind })),
    unions: t.unions.map((u, i) => ({ id: `u${i}`, person_a_id: u.a, person_b_id: u.b, started_at: null, end_reason: u.ended })),
    rootId, direction, ...extra,
  }
}
const sample = buildSampleTree()
type P = { x: number; y: number; w: number; h: number; hasHidden: boolean; collapsed: boolean }

test('hậu duệ của Tổ: mỗi người đúng 1 thẻ thật, không chồng lấn, con ở dưới cha/mẹ', () => {
  const l = layoutTree(input(sample, 'to', 'descendants'))
  const real = l.nodes.filter(n => !n.ghost)
  assert.equal(real.length, sample.persons.length, 'đủ cả người (kể cả vợ/chồng)')
  assert.equal(new Set(real.map(n => n.personId)).size, real.length)
  assert.deepEqual(findOverlaps(l), [])
  const y = (id: string): number => (l.byPerson.get(id) as P).y
  assert.ok(y('ca') > y('to') && y('duc') > y('ca') && y('an') > y('duc'))
  assert.equal(y('lan'), y('ca'), 'vợ cùng hàng với chồng'); assert.equal(y('nga'), y('ba'))
  assert.ok(l.nodes.every(n => n.x >= 0 && n.y >= 0))
})

test('cặp vợ chồng đứng cạnh nhau; tái hôn (Ba: Mai, Nga) cả hai bên Ba; con ở dưới đúng cặp', () => {
  const l = layoutTree(input(sample, 'to', 'descendants'))
  const x = (id: string): number => (l.byPerson.get(id) as P).x
  assert.ok(Math.abs(x('lan') - x('ca')) <= DEFAULT_LAYOUT.cardW + DEFAULT_LAYOUT.spouseGap + 1, 'Lan ngay cạnh Cả')
  const a = x('mai'); const b = x('nga'); const c = x('ba')
  assert.ok((a < c && b > c) || (b < c && a > c), 'hai vợ ở hai phía Ba')
  assert.ok((x('khoa') < x('linh')) === (a < b), 'con của mỗi vợ nằm dưới phía vợ của mình')
})

test('tổ tiên của An: lên 3 đời, cha trái – mẹ phải, không chồng lấn', () => {
  const l = layoutTree(input(sample, 'an', 'ancestors'))
  const ids = new Set(l.nodes.map(n => n.personId))
  for (const id of ['an', 'duc', 'yen', 'ca', 'lan', 'to', 'hoa']) assert.ok(ids.has(id), id)
  assert.deepEqual(findOverlaps(l), [])
  const n = (id: string): P => l.byPerson.get(id) as P
  assert.ok(n('duc').x < n('yen').x, 'cha bên trái, mẹ bên phải'); assert.ok(n('duc').y < n('an').y && n('ca').y < n('duc').y)
})

test('cả hai chiều: tổ tiên phía trên + hậu duệ phía dưới, thẻ gốc không bị nhân đôi', () => {
  const l = layoutTree(input(sample, 'ca', 'both'))
  assert.deepEqual(findOverlaps(l), [])
  const n = (id: string): P => l.byPerson.get(id) as P
  assert.ok(n('to').y < n('ca').y && n('duc').y > n('ca').y)
  assert.equal(l.nodes.filter(x => x.personId === 'ca' && !x.ghost).length, 1)
  const to = n('to'); const hoa = n('hoa'); const ca = n('ca')
  assert.ok(Math.abs((Math.min(to.x, hoa.x) + Math.max(to.x, hoa.x) + to.w) / 2 - (ca.x + ca.w / 2)) < DEFAULT_LAYOUT.cardW, 'cha mẹ nằm phía trên thẻ Cả')
})

test('thu gọn: ẩn con cháu và đánh dấu hasHidden; expandable từ server cũng đánh dấu', () => {
  const l = layoutTree(input(sample, 'to', 'descendants', { collapsed: new Set(['ca']) }))
  assert.ok(!l.byPerson.has('duc') && !l.byPerson.has('an'), 'con cháu của Cả bị ẩn')
  assert.ok(l.byPerson.has('lan') && l.byPerson.has('hai'), 'vợ Cả và anh chị em vẫn hiện')
  assert.equal((l.byPerson.get('ca') as P).hasHidden, true); assert.equal((l.byPerson.get('ca') as P).collapsed, true)
  const e = layoutTree(input(sample, 'to', 'descendants', { expandable: new Set(['hanh']) }))
  assert.equal((e.byPerson.get('hanh') as P).hasHidden, true)
})

test('một người là vợ/chồng của hai người (Long cưới cả Hạnh lẫn Linh) → thẻ mờ cho lần hai; hậu duệ cưới nhau → 1 thẻ + nối phụ', () => {
  const t: FxTree = { ...sample, unions: [...sample.unions, { a: 'long', b: 'linh', ended: null }, { a: 'minh', b: 'chau', ended: null }] }
  const l = layoutTree(input(t, 'to', 'descendants'))
  const long = l.nodes.filter(n => n.personId === 'long')
  assert.equal(long.filter(n => !n.ghost).length, 1); assert.equal(long.filter(n => n.ghost).length, 1, 'thẻ mờ cạnh Linh')
  for (const id of ['minh', 'chau']) assert.equal(l.nodes.filter(n => n.personId === id && !n.ghost).length, 1, id)
  assert.ok(l.edges.some(e => e.secondary), 'có nối phụ (nét đứt) cho quan hệ cha/mẹ không nằm trên đường chính')
  assert.deepEqual(findOverlaps(l), [])
})

test('con nuôi một cha mẹ: nhóm "một mình" dưới thẻ mẹ nuôi', () => {
  const l = layoutTree(input(sample, 'to', 'descendants'))
  const tu = l.byPerson.get('tu') as P; const minh = l.byPerson.get('minh') as P
  assert.ok(Math.abs((minh.x + minh.w / 2) - (tu.x + tu.w / 2)) < DEFAULT_LAYOUT.cardW)
})

test('gốc không tồn tại → bố cục rỗng; đường nối là SVG path hợp lệ', () => {
  assert.equal(layoutTree(input(sample, 'khong-co', 'both')).nodes.length, 0)
  const l = layoutTree(input(sample, 'to', 'both'))
  assert.ok(l.edges.length > 10)
  for (const e of l.edges) assert.match(e.d, /^(M-?[\d.]+ -?[\d.]+)( [ML]-?[\d.]+ -?[\d.]+| M-?[\d.]+ -?[\d.]+)*$/, e.key)
})

test('cây lớn: 500 và 2000 nút bố cục đủ nhanh; 500 nút không chồng lấn', () => {
  for (const [n, lim] of [[500, 300], [2000, 800]] as const) {
    const big = buildLargeTree(n, 5)
    const t0 = performance.now()
    const l = layoutTree(input(big, 'p1', 'descendants'))
    const ms = performance.now() - t0
    assert.ok(l.nodes.length >= n * 0.9, `${n}: ${l.nodes.length} thẻ`)
    assert.ok(ms < lim, `${n} nút mất ${ms.toFixed(0)} ms`)
    if (n === 500) assert.deepEqual(findOverlaps(l), [])
  }
})

test('nodeCenter trả tâm thẻ', () => {
  const l = layoutTree(input(sample, 'to', 'descendants'))
  const c = nodeCenter(l, 'to') as { x: number; y: number }
  const n = l.byPerson.get('to') as P
  assert.deepEqual(c, { x: n.x + n.w / 2, y: n.y + n.h / 2 }); assert.equal(nodeCenter(l, 'zzz'), null)
})

test('nhiều gốc: các cây độc lập xếp cạnh nhau, không chồng lấn, mỗi người một thẻ', () => {
  const t: FxTree = {
    ...sample,
    persons: [...sample.persons, { id: 'x', name: 'Chưa nối', gender: 'male', born: 1990, died: null }, { id: 'y', name: 'Vợ x', gender: 'female', born: 1991, died: null }, { id: 'z', name: 'Con x', gender: 'male', born: 2015, died: null }],
    parents: [...sample.parents, { child: 'z', parent: 'x', kind: 'biological' }, { child: 'z', parent: 'y', kind: 'biological' }],
    unions: [...sample.unions, { a: 'x', b: 'y', ended: null }],
  }
  const l = layoutTree(input(t, 'to', 'descendants', { rootIds: ['to', 'x', 'y', 'to'] }))
  assert.deepEqual(findOverlaps(l), [])
  const real = l.nodes.filter(n => !n.ghost)
  assert.equal(real.length, t.persons.length); assert.equal(new Set(real.map(n => n.personId)).size, real.length)
  const x = l.byPerson.get('x') as P; const an = l.byPerson.get('an') as P; const chauNode = l.byPerson.get('binh') as P
  assert.ok(x.x > Math.max(an.x, chauNode.x), 'cây thứ hai nằm bên phải cây thứ nhất')
  assert.ok((l.byPerson.get('z') as P).y > x.y)
})

test('hồi quy (bắt được khi in dữ liệu thật): rootId là một hậu duệ nhưng rootIds liệt kê các gốc thật → không bỏ sót ai', () => {
  const l = layoutTree(input(sample, 'duc', 'descendants', { rootIds: ['to', 'hoa'] }))
  assert.equal(l.nodes.filter(n => !n.ghost).length, sample.persons.length, 'đủ mọi người, kể cả rootId = Đức')
  assert.deepEqual(findOverlaps(l), [])
})
