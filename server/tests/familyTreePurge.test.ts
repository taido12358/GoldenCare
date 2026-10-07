import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mockDb, fresh } from './helpers'

type Purge = typeof import('../src/services/familyTree/purge')
const norm = (s: string): string => s.replace(/\s+/g, ' ').trim()

test('countFamilyTree chỉ ĐỌC (không câu lệnh ghi nào)', async () => {
  const { calls } = mockDb(sql => (/COUNT\(\*\)/.test(sql) ? [{ n: 3 }] : []))
  fresh('src/services/familyTree/store'); const p = fresh<Purge>('src/services/familyTree/purge')
  const c = await p.countFamilyTree('g1', async (sql, params) => { calls.push({ sql, params }); return [{ n: 3 }] })
  assert.equal(c.persons, 3); assert.equal(c.audit_rows, 3)
  assert.ok(calls.every(x => /^\s*SELECT/i.test(x.sql)), 'chỉ SELECT')
})

test('purgeFamilyTree: khoá dòng họ, xoá bảng con trước bảng persons, MỌI câu đều giới hạn theo family_group_id; có commit', async () => {
  const { calls } = mockDb(sql => (/COUNT\(\*\)/.test(sql) ? [{ n: 2 }] : []))
  fresh('src/services/familyTree/store'); const p = fresh<Purge>('src/services/familyTree/purge')
  const out = await p.purgeFamilyTree('g-target')
  assert.equal(out.persons, 2)
  const writes = calls.map(c => norm(c.sql)).filter(s => /^(DELETE|UPDATE)/i.test(s))
  assert.ok(writes.length >= 8)
  for (const c of calls.filter(x => /^\s*(DELETE|UPDATE)/i.test(x.sql))) assert.ok(c.params.includes('g-target'), c.sql)
  const idx = (re: RegExp): number => writes.findIndex(w => re.test(w))
  assert.ok(idx(/DELETE e FROM calendar_events/) < idx(/DELETE FROM persons/), 'sự kiện trước người')
  assert.ok(idx(/DELETE pp FROM person_parents/) < idx(/DELETE FROM persons/), 'cạnh cha mẹ trước người')
  assert.ok(idx(/DELETE u FROM person_unions/) < idx(/DELETE FROM persons/), 'vợ/chồng trước người')
  assert.ok(calls.some(c => /FOR UPDATE/.test(c.sql)), 'khoá hàng dòng họ')
  // chỉ xoá sự kiện TỰ SINH; sự kiện người dùng tự tạo chỉ gỡ liên kết
  assert.ok(writes.some(w => /DELETE e FROM calendar_events .* e\.auto_generated=1/.test(w)))
  assert.ok(writes.some(w => /UPDATE calendar_events .* SET e\.person_id = NULL .* e\.auto_generated=0/.test(w)))
  assert.ok(!writes.some(w => /DELETE FROM (families|memories|family_groups|users|calendar_events)\b/.test(w)), 'không đụng bảng ngoài cây')
})
