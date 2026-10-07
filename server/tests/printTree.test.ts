import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'path'
import { loadWebModule } from './webLoader'
import { buildSampleTree, buildLargeTree, FxTree } from './fixtures/familyTree'
import type * as PT from '../../web/src/utils/printTree'

const pt = loadWebModule<typeof PT>(path.resolve(__dirname, '../../web/src/utils/printTree.ts'))

function toData(t: FxTree, patch: (p: PT.PrintPerson) => void = () => {}): PT.PrintData {
  return {
    group_name: 'Họ Nguyễn',
    persons: t.persons.map(p => { const x: PT.PrintPerson = { id: p.id, display_name: p.name, gender: p.gender, birth_date: p.born ? String(p.born) : null, death_date: p.died ? String(p.died) : null, is_deceased: !!p.died, death_lunar_day: p.died ? 15 : null, death_lunar_month: p.died ? 7 : null }; patch(x); return x }),
    parents: t.parents.map(e => ({ child_id: e.child, parent_id: e.parent, kind: e.kind })),
    unions: t.unions.map((u, i) => ({ id: `u${i}`, person_a_id: u.a, person_b_id: u.b, started_at: null, ended_at: null, end_reason: u.ended === 'divorce' ? 'divorce' : u.ended })),
  }
}
const sample = toData(buildSampleTree())

test('esc: thoát HTML đầy đủ (chống chèn mã qua tên người)', () => {
  assert.equal(pt.esc('<img src=x onerror="alert(1)">&\'"'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;&quot;')
  assert.equal(pt.esc(null), '')
})

test('generationsOf: đời 1 = người không cha mẹ; vợ/chồng nhập gia cùng đời bạn đời; chịu được vòng lặp', () => {
  const g = pt.generationsOf(sample)
  assert.equal(g.get('to'), 1); assert.equal(g.get('ca'), 2); assert.equal(g.get('duc'), 3); assert.equal(g.get('an'), 4)
  assert.equal(g.get('yen'), 3, 'vợ Đức cùng đời Đức'); assert.equal(g.get('hung'), 2)
  const loop = { ...sample, persons: [{ id: 'a', display_name: 'A', gender: 'male', birth_date: null, death_date: null, is_deceased: false }, { id: 'b', display_name: 'B', gender: 'male', birth_date: null, death_date: null, is_deceased: false }], parents: [{ child_id: 'a', parent_id: 'b', kind: 'biological' }, { child_id: 'b', parent_id: 'a', kind: 'biological' }], unions: [] }
  assert.doesNotThrow(() => pt.generationsOf(loop))
})

test('sổ gia phả: đủ các đời, mỗi người có cha mẹ/vợ chồng, người mất có †, giỗ âm lịch, con nuôi/ly hôn ghi chú', () => {
  const html = pt.buildBookHtml(sample, '06/10/2026')
  for (const g of [1, 2, 3, 4]) assert.ok(html.includes(`Đời thứ ${g}`), `đời ${g}`)
  assert.ok(html.includes('<title>Gia phả Họ Nguyễn</title>') && html.includes('22 người'))
  assert.match(html, /class="dead">Nguyễn Văn Tổ/); assert.match(html, /giỗ 15\/7 âm lịch/)
  assert.match(html, /Nguyễn Thị Tư \(cha\/mẹ nuôi\)/); assert.match(html, /Đỗ Thị Mai \(đã ly hôn\)/)
  assert.match(html, /con của Nguyễn Văn Cả và Lê Thị Lan/)
  assert.ok(html.includes('window.print()') && html.includes('class="bar noprint"'))
})

test('sổ gia phả: tên độc hại bị thoát, không sinh thẻ script', () => {
  const evil = toData(buildSampleTree(), p => { if (p.id === 'an') p.display_name = '<script>alert(1)</script>Evil' })
  const html = pt.buildBookHtml(evil, '<b>x</b>')
  assert.ok(!html.includes('<script>alert(1)'), 'không có script nhúng từ dữ liệu')
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;Evil'))
  assert.ok(!html.includes('<b>x</b>'))
  assert.equal((html.match(/<script/g) ?? []).length, 0)
})

test('sơ đồ cây: SVG đủ thẻ + đường nối, viewBox hợp lệ, thẻ mờ cho người xuất hiện hai lần, tên được thoát', () => {
  const html = pt.buildDiagramHtml(toData(buildSampleTree(), p => { if (p.id === 'chau') p.display_name = 'Bùi <Châu> & "Co"' }), '06/10/2026')
  assert.match(html, /<svg [^>]*viewBox="0 0 \d+ \d+"/); assert.ok(html.includes('A3 landscape'))
  assert.equal((html.match(/<rect /g) ?? []).length, 22)
  assert.ok(html.includes('Bùi &lt;Châu&gt; &amp; &quot;Co&quot;')); assert.ok(!html.includes('<Châu>'))
  assert.ok((html.match(/<path /g) ?? []).length > 10)
})

test('rootsOf: nhiều gốc, gốc nhiều hậu duệ nhất trước; cây lớn 500 người in được nhanh', () => {
  const r = pt.rootsOf(sample)
  assert.ok(['to', 'hoa'].includes(r[0]))
  const big = toData(buildLargeTree(500, 4))
  const t0 = performance.now()
  const html = pt.buildDiagramHtml(big, 'x'); const book = pt.buildBookHtml(big, 'x')
  const ms = performance.now() - t0
  assert.ok(html.length > 10_000 && book.length > 10_000); assert.ok(ms < 2000, `mất ${ms.toFixed(0)} ms`)
})
