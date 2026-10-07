import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

type Features = typeof import('../src/config/features')
type Access = typeof import('../src/services/familyTree/access')
const saved = { e: process.env.FAMILY_TREE_ENABLED, l: process.env.FAMILY_TREE_GROUP_ALLOWLIST, n: process.env.NODE_ENV }
let f: Features

beforeEach(() => { delete process.env.FAMILY_TREE_ENABLED; delete process.env.FAMILY_TREE_GROUP_ALLOWLIST; f = fresh<Features>('src/config/features') })
afterEach(() => {
  for (const [k, v] of [['FAMILY_TREE_ENABLED', saved.e], ['FAMILY_TREE_GROUP_ALLOWLIST', saved.l], ['NODE_ENV', saved.n]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
})

test('production, không đặt cờ, danh sách trống → TẮT; có danh sách → beta (chỉ dòng họ trong danh sách)', () => {
  process.env.NODE_ENV = 'production'
  assert.equal(f.familyTreeMode(), 'off'); assert.equal(f.familyTreeEnabled(), false); assert.equal(f.familyTreeEnabledFor('g1'), false)
  process.env.FAMILY_TREE_GROUP_ALLOWLIST = ' g1 , g2,,'
  assert.equal(f.familyTreeMode(), 'beta'); assert.equal(f.familyTreeEnabled(), true)
  assert.equal(f.familyTreeEnabledFor('g1'), true); assert.equal(f.familyTreeEnabledFor('g2'), true)
  assert.equal(f.familyTreeEnabledFor('g3'), false); assert.equal(f.familyTreeEnabledFor(undefined), false)
})

test('=1 bật cho mọi dòng họ; =0 là công tắc khẩn: tắt cả khi có danh sách', () => {
  process.env.NODE_ENV = 'production'; process.env.FAMILY_TREE_GROUP_ALLOWLIST = 'g1'
  process.env.FAMILY_TREE_ENABLED = '1'; assert.equal(f.familyTreeMode(), 'all'); assert.equal(f.familyTreeEnabledFor('zzz'), true)
  process.env.FAMILY_TREE_ENABLED = '0'; assert.equal(f.familyTreeMode(), 'off'); assert.equal(f.familyTreeEnabledFor('g1'), false); assert.equal(f.familyTreeEnabled(), false)
})

test('dev/test: mặc định bật cho mọi dòng họ', () => {
  process.env.NODE_ENV = 'test'
  assert.equal(f.familyTreeMode(), 'all'); assert.equal(f.familyTreeEnabledFor('bất kỳ'), true)
})

async function status(app: express.Express, path: string): Promise<number> {
  const srv: Server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)) })
  try { return (await fetch(`http://127.0.0.1:${(srv.address() as AddressInfo).port}${path}`)).status } finally { srv.close() }
}

test('treeGate theo :gid — beta: dòng họ trong danh sách qua, dòng họ khác 404', async () => {
  process.env.NODE_ENV = 'production'; process.env.FAMILY_TREE_GROUP_ALLOWLIST = 'g1'
  mockDb(() => [])
  const a = fresh<Access>('src/services/familyTree/access')
  const app = express(); app.get('/:gid/x', a.treeGate, (_q, r) => { r.json({ ok: true }) })
  assert.equal(await status(app, '/g1/x'), 200); assert.equal(await status(app, '/g2/x'), 404)
})

test('treeGateByFamily — beta: tra dòng họ của gia đình; tắt hẳn 404 không cần DB; lỗi DB → 500 (không bật nhầm)', async () => {
  process.env.NODE_ENV = 'production'; process.env.FAMILY_TREE_GROUP_ALLOWLIST = 'g1'
  mockDb((_sql, params) => (params[0] === 'f-in' ? [{ family_group_id: 'g1' }] : params[0] === 'f-out' ? [{ family_group_id: 'g2' }] : []))
  const a = fresh<Access>('src/services/familyTree/access')
  const app = express(); app.get('/:fid/x', a.treeGateAny, a.treeGateByFamily, (_q, r) => { r.json({ ok: true }) })
  assert.equal(await status(app, '/f-in/x'), 200); assert.equal(await status(app, '/f-out/x'), 404); assert.equal(await status(app, '/f-none/x'), 404)
  mockDb(() => { throw new Error('db down') })
  const b = fresh<Access>('src/services/familyTree/access')
  const app2 = express(); app2.get('/:fid/x', b.treeGateByFamily, (_q, r) => { r.json({ ok: true }) }); app2.use((_e: Error, _q: express.Request, r: express.Response, _n: express.NextFunction) => { r.status(500).json({}) })
  assert.equal(await status(app2, '/f-in/x'), 500)
  process.env.FAMILY_TREE_ENABLED = '0'
  assert.equal(await status(app, '/f-in/x'), 404)
})
