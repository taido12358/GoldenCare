import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import fs from 'fs'
import path from 'path'
import jwt from 'jsonwebtoken'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { mockDb, fresh } from './helpers'

/**
 * TASK-049 — kiểm tra TỰ ĐỘNG cho mọi route cây: quét router.stack nên route mới thêm vào mà thiếu lớp bảo vệ (cờ → đăng nhập →
 * thuộc dòng họ → quyền nhánh → giới hạn tốc độ) hoặc chưa được rà soát sẽ làm test đỏ.
 */
const SECRET = 'user-secret-user-secret-user-secret-acc-0001'
process.env.JWT_SECRET = SECRET
process.env.FAMILY_TREE_ENABLED = '1'

interface Layer { route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: { name: string } }> } }
type Routers = Array<{ name: string; router: express.Router }>

// Danh sách route đã rà soát (thêm route mới → phải thêm vào đây SAU KHI có test A-vs-B/quyền riêng cho nó).
const REVIEWED = [
  'DELETE /:gid/persons/:pid', 'DELETE /:gid/persons/:pid/link-user', 'DELETE /:gid/persons/:pid/parents/:parentId', 'DELETE /:gid/unions/:uid',
  'GET /:gid/claims', 'GET /:gid/export/gedcom', 'GET /:gid/export/tree', 'GET /:gid/me/person', 'GET /:gid/persons', 'GET /:gid/persons/:pid', 'GET /:gid/persons/:pid/history', 'GET /:gid/persons/:pid/invite',
  'GET /:gid/persons/:pid/relation-to/:otherId', 'GET /:gid/persons/:pid/relatives', 'GET /:gid/tree', 'GET /:gid/tree/health', 'GET /:gid/tree/path',
  'PATCH /:gid/persons/:pid', 'PATCH /:gid/persons/:pid/parents/:parentId', 'PATCH /:gid/unions/:uid',
  'POST /:gid/claims/:cid/approve', 'POST /:gid/claims/:cid/reject', 'POST /:gid/persons', 'POST /:gid/persons/sync-calendar', 'POST /:gid/persons/:pid/add-child', 'POST /:gid/persons/:pid/add-parent',
  'POST /:gid/persons/:pid/add-sibling', 'POST /:gid/persons/:pid/add-spouse', 'POST /:gid/persons/:pid/children', 'POST /:gid/persons/:pid/claim',
  'POST /:gid/persons/:pid/parents', 'POST /:gid/persons/:pid/restore', 'POST /:gid/persons/:pid/unions', 'POST /:gid/import/gedcom', 'POST /:gid/persons/bootstrap', 'POST /:gid/persons/import',
  'PUT /:gid/persons/:pid/link-user',
].sort()

const GUARD_CHAIN = ['treeGate', 'requireAuth', 'requireGroupAccess', 'loadTreeViewer', 'treeWriteLimit']

let routers: Routers
let server: Server; let base = ''
before(async () => {
  mockDb((sql, params) => {
    if (/SELECT is_locked FROM users/.test(sql)) return [{ is_locked: 0 }]
    // u-member thuộc một gia đình trong dòng họ (qua được requireGroupAccess); người khác thì không
    if (/FROM families f\s+INNER JOIN family_members fm ON fm\.family_id = f\.id/.test(sql) && params[1] === 'u-member') return [{ id: 'f' }]
    return []
  })
  fresh('src/utils/uploadedFile')
  routers = [
    { name: 'familyTree', router: fresh<{ default: express.Router }>('src/routes/familyTree').default },
    { name: 'familyTreeRelations', router: fresh<{ default: express.Router }>('src/routes/familyTreeRelations').default },
    { name: 'familyTreeClaims', router: fresh<{ default: express.Router }>('src/routes/familyTreeClaims').default },
    { name: 'familyTreeImport', router: fresh<{ default: express.Router }>('src/routes/familyTreeImport').default },
  ]
  const app = express(); app.set('trust proxy', 1); app.use(express.json())
  for (const r of routers) app.use('/v1/family-groups', r.router)
  await new Promise<void>(r => { server = app.listen(0, '127.0.0.1', r) })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/family-groups`
})
after(() => { server.close() })

function listRoutes(): Array<{ key: string; method: string; path: string; chain: string[] }> {
  const out: Array<{ key: string; method: string; path: string; chain: string[] }> = []
  for (const { router } of routers) {
    for (const layer of (router as unknown as { stack: Layer[] }).stack) {
      if (!layer.route) continue
      const method = Object.keys(layer.route.methods).find(m => layer.route!.methods[m])!.toUpperCase()
      out.push({ key: `${method} ${layer.route.path}`, method, path: layer.route.path, chain: layer.route.stack.map(s => s.handle.name) })
    }
  }
  return out
}

test('mọi route cây đều nằm trong danh sách đã rà soát (route mới thêm mà chưa rà soát → test đỏ)', () => {
  const keys = listRoutes().map(r => r.key).sort()
  assert.deepEqual(keys, REVIEWED)
})

test('mọi route cây đều có đủ chuỗi bảo vệ theo đúng thứ tự: cờ → đăng nhập → thuộc dòng họ → quyền nhánh → giới hạn tốc độ', () => {
  for (const r of listRoutes()) {
    assert.ok(r.path.startsWith('/:gid/'), `${r.key} phải nằm dưới /:gid`)
    assert.deepEqual(r.chain.slice(0, GUARD_CHAIN.length), GUARD_CHAIN, `${r.key} thiếu/lệch lớp bảo vệ: ${r.chain.join(', ')}`)
  }
})

const url = (p: string): string => base + p.replace(/:[A-Za-z]+/g, 'x')
const call = (r: { method: string; path: string }, uid: string): Promise<number> => {
  const token = jwt.sign({ id: uid, phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  return fetch(url(r.path), {
    method: r.method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': `10.4.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: r.method === 'GET' || r.method === 'DELETE' ? undefined : '{}',
  }).then(x => x.status)
}

test('người ngoài dòng họ: MỌI route trả 403 (không đọc/ghi/xoá/khôi phục/duyệt được, không phân biệt có tồn tại hay không)', async () => {
  for (const r of listRoutes()) assert.equal(await call(r, 'u-outsider'), 403, r.key)
})

test('chưa đăng nhập: MỌI route trả 401', async () => {
  for (const r of listRoutes()) {
    const status = await fetch(url(r.path), { method: r.method, headers: { 'Content-Type': 'application/json' }, body: r.method === 'GET' || r.method === 'DELETE' ? undefined : '{}' }).then(x => x.status)
    assert.equal(status, 401, r.key)
  }
})

test('cờ FAMILY_TREE_ENABLED tắt: MỌI route trả 404 (kể cả khi đã đăng nhập)', async () => {
  process.env.FAMILY_TREE_ENABLED = '0'
  try { for (const r of listRoutes()) assert.equal(await call(r, 'u-outsider'), 404, r.key) } finally { process.env.FAMILY_TREE_ENABLED = '1' }
})

test('quản trị hệ thống (/v1/admin) không có route nào đọc dữ liệu người trên cây', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../src/routes/admin.ts'), 'utf8')
  assert.ok(!/\bpersons\b|person_parents|person_unions|person_claims|person_audit_log/.test(src), 'admin.ts không được truy vấn bảng cây')
})

test('log ứng dụng không ghi tên/ngày sinh người trên cây (chỉ nhật ký person_audit_log trong DB)', () => {
  for (const f of ['familyTree.ts', 'familyTreeRelations.ts', 'familyTreeClaims.ts']) {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/routes', f), 'utf8')
    assert.ok(!/logger\.(info|warn|error|debug)\(/.test(src), `${f} không được ghi logger với dữ liệu người`)
    assert.ok(!/console\.(log|info|warn|error)\(/.test(src), `${f} không dùng console`)
  }
})

test('giới hạn tốc độ thao tác ghi: vượt 300 lần/10 phút/người/dòng họ → 429; đọc (GET) không bị đếm', async () => {
  const { resetTreeLimits } = require('../src/services/familyTree/access') as typeof import('../src/services/familyTree/access')
  resetTreeLimits()
  const token = jwt.sign({ id: 'u-member', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
  const post = (): Promise<number> => fetch(`${base}/gA/persons`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Forwarded-For': '10.5.5.5' }, body: '{}' }).then(r => r.status)
  for (let i = 0; i < 300; i++) assert.equal(await post(), 400, `lần ${i + 1} (dữ liệu rỗng → 400, chưa chạm giới hạn)`)
  assert.equal(await post(), 429)
  const get = await fetch(`${base}/gA/persons`, { headers: { Authorization: `Bearer ${token}`, 'X-Forwarded-For': '10.5.5.5' } }).then(r => r.status)
  assert.equal(get, 200, 'đọc không bị giới hạn bởi bộ đếm ghi')
  resetTreeLimits()
})

test('router kỷ niệm/sự kiện ↔ người (memoryPersons): mọi route có cờ → đăng nhập → thành viên gia đình; người ngoài 403, cờ tắt 404', async () => {
  const router = fresh<{ default: express.Router }>('src/routes/memoryPersons').default
  const app = express(); app.use(express.json()); app.use('/v1/families', router)
  const srv: Server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)) })
  try {
    const b = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/v1/families`
    const token = jwt.sign({ id: 'u-outsider', phone: null, role: 'grandchild' }, SECRET, { expiresIn: '1h' })
    const layers = (router as unknown as { stack: Layer[] }).stack.filter(l => l.route)
    assert.deepEqual(layers.map(l => `${Object.keys(l.route!.methods)[0].toUpperCase()} ${l.route!.path}`).sort(),
      ['GET /:fid/memories/:mid/persons', 'GET /:fid/persons/:pid/events', 'GET /:fid/persons/:pid/memories', 'PUT /:fid/memories/:mid/persons'])
    for (const l of layers) {
      assert.deepEqual(l.route!.stack.slice(0, 4).map(s => s.handle.name), ['treeGateAny', 'requireAuth', 'requireFamilyMember', 'treeGateByFamily'], l.route!.path)
      const method = Object.keys(l.route!.methods)[0].toUpperCase()
      const u = b + l.route!.path.replace(/:[A-Za-z]+/g, 'x')
      const call = (): Promise<number> => fetch(u, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: method === 'PUT' ? '{}' : undefined }).then(r => r.status)
      assert.equal(await call(), 403, `${method} ${l.route!.path}`)
      process.env.FAMILY_TREE_ENABLED = '0'
      try { assert.equal(await call(), 404) } finally { process.env.FAMILY_TREE_ENABLED = '1' }
    }
  } finally { srv.close() }
})
