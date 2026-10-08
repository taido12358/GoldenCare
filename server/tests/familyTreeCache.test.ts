import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

let calls: Array<{ sql: string; params: unknown[] }>
type Store = typeof import('../src/services/familyTree/store')
type Access = typeof import('../src/services/familyTree/access')
let store: Store; let access: Access
const graphQueries = (): number => calls.filter(c => /FROM persons WHERE family_group_id=\? AND deleted_at IS NULL|FROM person_parents pp|FROM person_unions u/.test(c.sql.replace(/\s+/g, ' '))).length

beforeEach(() => {
  process.env.FAMILY_TREE_GRAPH_CACHE_MS = '5000'
  calls = mockDb(() => []).calls
  store = fresh<Store>('src/services/familyTree/store')
  access = fresh<Access>('src/services/familyTree/access')
  store.resetGraphCache()
})

test('đồ thị được giữ ngắn hạn: gọi lại không truy vấn lại; 3 truy vấn cho mỗi lần tải', async () => {
  await store.loadGraphCached('g1'); assert.equal(graphQueries(), 3)
  await store.loadGraphCached('g1'); await store.loadGraphCached('g1'); assert.equal(graphQueries(), 3, 'lần sau dùng bộ nhớ đệm')
  await store.loadGraphCached('g2'); assert.equal(graphQueries(), 6, 'dòng họ khác có đệm riêng')
})

test('nhiều request ĐỒNG THỜI chỉ tải MỘT lần (không dồn dập vào DB)', async () => {
  await Promise.all(Array.from({ length: 20 }, () => store.loadGraphCached('g1')))
  assert.equal(graphQueries(), 3)
})

test('invalidateGraph và hết hạn → tải lại; TTL = 0 thì tắt đệm', async () => {
  await store.loadGraphCached('g1'); store.invalidateGraph('g1'); await store.loadGraphCached('g1'); assert.equal(graphQueries(), 6)
  process.env.FAMILY_TREE_GRAPH_CACHE_MS = '20'; store.resetGraphCache(); calls.length = 0
  await store.loadGraphCached('g1'); await new Promise(r => setTimeout(r, 40)); await store.loadGraphCached('g1'); assert.equal(graphQueries(), 6, 'hết hạn sau TTL')
  process.env.FAMILY_TREE_GRAPH_CACHE_MS = '0'; calls.length = 0
  await store.loadGraphCached('g1'); await store.loadGraphCached('g1'); assert.equal(graphQueries(), 6, 'TTL 0 = không đệm')
})

test('lỗi khi tải không bị giữ trong đệm', async () => {
  let fail = true
  mockDb(sql => { if (fail && /FROM person_parents pp/.test(sql)) throw new Error('db down'); return [] })
  const s = fresh<Store>('src/services/familyTree/store')
  await assert.rejects(s.loadGraphCached('g1'))
  fail = false
  await assert.doesNotReject(s.loadGraphCached('g1'))
})

test('mọi request GHI qua guard (treeWriteLimit) xoá đệm khi xong; GET thì không', async () => {
  const app = express()
  app.use((req, _res, next) => { req.user = { id: 'u1', phone: null, role: 'grandchild' }; next() })
  app.all('/:gid/x', access.treeWriteLimit, (req, res) => { res.json({ ok: true, m: req.method }) })
  const srv: Server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)) })
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`
  try {
    await store.loadGraphCached('g1'); assert.equal(graphQueries(), 3)
    await fetch(`${base}/g1/x`); await store.loadGraphCached('g1'); assert.equal(graphQueries(), 3, 'GET không xoá đệm')
    await fetch(`${base}/g1/x`, { method: 'POST' }); await new Promise(r => setTimeout(r, 30))
    await store.loadGraphCached('g1'); assert.equal(graphQueries(), 6, 'POST xong → tải lại')
    await fetch(`${base}/g2/x`, { method: 'DELETE' }); await new Promise(r => setTimeout(r, 30))
    await store.loadGraphCached('g1'); assert.equal(graphQueries(), 6, 'ghi ở dòng họ khác không đụng đệm dòng họ này')
  } finally { srv.close() }
})
