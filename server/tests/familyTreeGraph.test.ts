import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSampleTree, buildLargeTree, FxTree } from './fixtures/familyTree'
import {
  buildGraph, Graph, isAncestor, wouldCreateCycle, areSiblings, computeGenerations, defaultRoot, selectTree, selectForest, forestRoots, findPath,
} from '../src/services/familyTree/graph'
import { checkParentEdge, checkUnion, resolveConflicts, normalizePair } from '../src/services/familyTree/relations'

function toGraph(t: FxTree): Graph {
  return buildGraph(
    t.persons.map(p => ({ id: p.id, gender: p.gender, familyId: null, birthYear: p.born, deathYear: p.died })),
    t.parents.map(e => ({ childId: e.child, parentId: e.parent, kind: e.kind })),
    t.unions.map((u, i) => ({ id: `u${i}`, aId: u.a, bId: u.b, kind: 'marriage', startedAt: null, endedAt: null, endReason: u.ended })),
  )
}
const g = toGraph(buildSampleTree())

test('fixture hợp lệ: không vòng lặp, mỗi người ≤ 2 cha/mẹ ruột', () => {
  for (const id of g.nodes.keys()) {
    assert.equal(isAncestor(g, id, id), false, `${id} không được là tổ tiên của chính mình`)
    assert.ok((g.parentsOf.get(id) ?? []).filter(e => e.kind === 'biological').length <= 2)
  }
})

test('isAncestor / wouldCreateCycle / areSiblings', () => {
  assert.equal(isAncestor(g, 'to', 'an'), true)
  assert.equal(isAncestor(g, 'an', 'to'), false)
  assert.equal(isAncestor(g, 'ca', 'khoa'), false)
  assert.equal(wouldCreateCycle(g, 'to', 'an'), true) // an làm cha của to → vòng
  assert.equal(wouldCreateCycle(g, 'an', 'an'), true)
  assert.equal(wouldCreateCycle(g, 'minh', 'ca'), false)
  assert.equal(areSiblings(g, 'ca', 'ba'), true)
  assert.equal(areSiblings(g, 'khoa', 'linh'), true) // cùng cha khác mẹ vẫn là anh em
  assert.equal(areSiblings(g, 'duc', 'thu'), false)
})

test('computeGenerations: đời tuyệt đối; vợ/chồng nhập gia cùng đời với bạn đời', () => {
  const gen = computeGenerations(g)
  assert.equal(gen.get('to'), 0); assert.equal(gen.get('ca'), 1); assert.equal(gen.get('duc'), 2); assert.equal(gen.get('an'), 3)
  assert.equal(gen.get('yen'), 2, 'vợ của Đức cùng đời với Đức')
  assert.equal(gen.get('hung'), 1, 'chồng của Hai cùng đời với Hai')
  assert.equal(gen.get('nga'), 1)
})

test('computeGenerations: không treo khi dữ liệu hỏng có vòng lặp', () => {
  const bad = buildGraph(
    [{ id: 'a', gender: 'male', familyId: null, birthYear: null, deathYear: null }, { id: 'b', gender: 'male', familyId: null, birthYear: null, deathYear: null }],
    [{ childId: 'a', parentId: 'b', kind: 'biological' }, { childId: 'b', parentId: 'a', kind: 'biological' }], [])
  assert.doesNotThrow(() => computeGenerations(bad))
  assert.equal(isAncestor(bad, 'a', 'a'), true) // phát hiện được vòng, không lặp vô hạn
})

test('defaultRoot: người không cha mẹ có nhiều hậu duệ nhất', () => {
  assert.equal(defaultRoot(g), 'to')
  assert.equal(defaultRoot(buildGraph([], [], [])), null)
})

test('selectTree descendants: đúng hậu duệ + vợ/chồng; depth giới hạn; expandable đúng', () => {
  const s = selectTree(g, 'ca', 'descendants', 1)
  assert.deepEqual(new Set(s.nodes), new Set(['ca', 'lan', 'duc', 'hanh', 'yen', 'long']))
  assert.deepEqual(new Set(s.expandable), new Set(['duc', 'hanh']), 'Đức/Hạnh còn con chưa tải')
  const full = selectTree(g, 'ca', 'descendants', 3)
  assert.ok(full.nodes.includes('an') && full.nodes.includes('chau') && full.nodes.includes('binh'))
  assert.equal(full.expandable.length, 0)
  assert.equal(full.truncated, false)
  assert.ok(!full.nodes.includes('ba'), 'không lẫn anh em của gốc')
})

test('selectTree ancestors: chỉ đi lên, không kéo anh em; vợ/chồng của tổ tiên đi kèm', () => {
  const s = selectTree(g, 'an', 'ancestors', 6)
  assert.deepEqual(new Set(s.nodes), new Set(['an', 'duc', 'yen', 'ca', 'lan', 'to', 'hoa']))
  assert.ok(!s.nodes.includes('binh') && !s.nodes.includes('hanh'))
})

test('selectTree both + người con nuôi + con riêng: giữ đúng cạnh', () => {
  const s = selectTree(g, 'minh', 'both', 2)
  assert.ok(s.nodes.includes('tu') && s.nodes.includes('to') && s.nodes.includes('hoa'))
  const k = selectTree(g, 'ba', 'descendants', 1)
  assert.ok(k.nodes.includes('khoa') && k.nodes.includes('linh') && k.nodes.includes('mai') && k.nodes.includes('nga'), 'cả vợ cũ lẫn vợ hiện tại')
})

test('selectTree: giới hạn số nút → truncated, vẫn ưu tiên nút gần gốc', () => {
  const s = selectTree(g, 'to', 'descendants', 6, 5)
  assert.equal(s.truncated, true); assert.ok(s.nodes.length <= 5)
  assert.ok(s.nodes.includes('to') && s.nodes.includes('hoa'))
})

test('findPath: đường ngắn nhất qua cha mẹ/con/vợ chồng; không nối được → null', () => {
  const p = findPath(g, 'an', 'chau')!
  assert.deepEqual(p.map(s => s.id), ['an', 'duc', 'ca', 'hanh', 'chau'])
  assert.deepEqual(p.map(s => s.via), ['start', 'parent', 'parent', 'child', 'child'])
  assert.deepEqual(findPath(g, 'an', 'yen')!.map(s => s.via), ['start', 'parent'])
  assert.deepEqual(findPath(g, 'duc', 'yen')!.map(s => s.via), ['start', 'spouse'])
  const lone = buildGraph([...g.nodes.values(), { id: 'x', gender: 'male', familyId: null, birthYear: null, deathYear: null }], [], [])
  assert.equal(findPath(lone, 'x', 'an'), null)
  assert.equal(findPath(g, 'an', 'khong-co'), null)
})

// ── Ràng buộc quan hệ ────────────────────────────────────────────────────────
const codes = (c: ReturnType<typeof checkParentEdge>): string[] => c.map(x => x.code)

test('checkParentEdge: vòng lặp A→B→C→A bị chặn', () => {
  const chain = buildGraph(
    ['a', 'b', 'c'].map(id => ({ id, gender: 'male', familyId: null, birthYear: null, deathYear: null })),
    [{ childId: 'b', parentId: 'a', kind: 'biological' }, { childId: 'c', parentId: 'b', kind: 'biological' }], [])
  const r = checkParentEdge(chain, 'a', 'c', 'biological') // c làm cha của a → vòng
  assert.ok(codes(r).includes('cycle')); assert.equal(resolveConflicts(r, true).status, 'block', 'force không vượt được chặn cứng')
})

test('checkParentEdge: tự nối, trùng cạnh, 3 cha/mẹ ruột bị chặn; con nuôi/kế thì không', () => {
  assert.ok(codes(checkParentEdge(g, 'an', 'an', 'biological')).includes('self'))
  assert.ok(codes(checkParentEdge(g, 'an', 'duc', 'biological')).includes('duplicate'))
  const three = checkParentEdge(g, 'an', 'ca', 'biological')
  assert.ok(codes(three).includes('too_many_parents'))
  assert.equal(resolveConflicts(three, true).status, 'block')
  assert.ok(!codes(checkParentEdge(g, 'an', 'ca', 'adopted')).includes('too_many_parents'))
  assert.ok(!codes(checkParentEdge(g, 'an', 'ca', 'step')).includes('too_many_parents'))
})

test('checkParentEdge: cha nhỏ tuổi hơn con → cần force; sinh sau khi cha/mẹ mất → cần force; có force thì qua', () => {
  // Minh (1995) làm cha của Đức (1975): tuổi sai (và còn vòng? không — Minh không là hậu duệ của Đức)
  const r = resolveConflicts(checkParentEdge(g, 'duc', 'minh', 'adopted'), false)
  assert.equal(r.status, 'confirm'); assert.ok(r.conflicts.some(c => c.code === 'age_gap'))
  assert.equal(resolveConflicts(checkParentEdge(g, 'duc', 'minh', 'adopted'), true).status, 'ok')
  // Cụ Tổ mất 1990; một đứa sinh 1995 làm con → born_after_death
  assert.ok(codes(checkParentEdge(g, 'minh', 'to', 'adopted')).includes('born_after_death'))
})

test('checkParentEdge: 2 cha/mẹ ruột cùng giới chỉ cảnh báo (info), vẫn qua', () => {
  const two = buildGraph(
    [{ id: 'c', gender: 'male', familyId: null, birthYear: 2000, deathYear: null }, { id: 'p1', gender: 'male', familyId: null, birthYear: 1970, deathYear: null }, { id: 'p2', gender: 'male', familyId: null, birthYear: 1972, deathYear: null }],
    [{ childId: 'c', parentId: 'p1', kind: 'biological' }], [])
  const r = resolveConflicts(checkParentEdge(two, 'c', 'p2', 'biological'), false)
  assert.equal(r.status, 'ok'); assert.equal(r.warnings.length, 1)
})

test('checkUnion: trùng/đảo thứ tự/tự cưới bị chặn; trực hệ & anh em ruột cần force; tái hôn hợp lệ', () => {
  assert.ok(codes(checkUnion(g, 'ca', 'lan')).includes('duplicate'))
  assert.ok(codes(checkUnion(g, 'lan', 'ca')).includes('duplicate'), 'đảo thứ tự vẫn là trùng')
  assert.ok(codes(checkUnion(g, 'an', 'an')).includes('self'))
  assert.equal(resolveConflicts(checkUnion(g, 'an', 'to'), false).status, 'confirm')
  assert.equal(resolveConflicts(checkUnion(g, 'ca', 'ba'), false).status, 'confirm')
  assert.equal(resolveConflicts(checkUnion(g, 'ca', 'ba'), true).status, 'ok')
  assert.equal(resolveConflicts(checkUnion(g, 'khoa', 'linh'), false).status, 'confirm', 'anh em cùng cha khác mẹ')
  assert.equal(checkUnion(g, 'minh', 'chau').length, 0, 'người không cùng huyết thống: hợp lệ')
  assert.equal(checkUnion(g, 'ba', 'tu').some(c => c.code === 'kin_siblings'), true)
})

test('normalizePair luôn trả (nhỏ, lớn) theo id', () => {
  assert.deepEqual(normalizePair('b', 'a'), ['a', 'b']); assert.deepEqual(normalizePair('a', 'b'), ['a', 'b'])
})

// ── Hiệu năng trên cây lớn ───────────────────────────────────────────────────
test('cây lớn 2000 người: dựng đồ thị + chọn cây depth 4 + đời dưới 300 ms', () => {
  const big = buildLargeTree(2000, 7)
  assert.ok(big.persons.length >= 1900, `đủ lớn (${big.persons.length})`)
  const t0 = performance.now()
  const bg = toGraph(big)
  const root = defaultRoot(bg)!
  const sel = selectTree(bg, root, 'both', 4, 500)
  computeGenerations(bg)
  const ms = performance.now() - t0
  assert.ok(sel.nodes.length > 0 && sel.nodes.length <= 500)
  assert.ok(ms < 300, `mất ${ms.toFixed(0)} ms`)
})

test('forestRoots/selectForest: nhiều gốc — người chưa nối vẫn hiện; vợ/chồng và hậu duệ không bị tính là gốc riêng', () => {
  const extra = buildGraph(
    [...g.nodes.values(), { id: 'x', gender: 'male', familyId: null, birthYear: 1990, deathYear: null, birthKey: '1990' }, { id: 'y', gender: 'female', familyId: null, birthYear: 1991, deathYear: null, birthKey: '1991' }],
    [...g.parentsOf.values()].flat(), [...g.unions, { id: 'uxy', aId: 'x', bId: 'y', kind: 'marriage', startedAt: null, endedAt: null, endReason: null }])
  const roots = forestRoots(extra)
  assert.ok(['to', 'hoa'].includes(roots[0]), 'cặp Tổ–Hoa (cây lớn nhất) đứng đầu')
  const s = selectForest(extra, roots, 6)
  assert.equal(s.rootIds.length, 2, 'chỉ 2 gốc: cặp Tổ–Hoa (kéo theo con cháu) và cặp x–y'); assert.equal(s.rootIds[1], 'x')
  assert.ok(s.nodes.includes('y') && s.nodes.includes('lan') && s.nodes.includes('an'))
  assert.equal(new Set(s.nodes).size, s.nodes.length)
  const capped = selectForest(extra, roots, 6, 5)
  assert.equal(capped.truncated, true)
})
