/**
 * Tests cho subscriptionExpiry service và webhook transaction logic.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'

// JWT_SECRET cần đặt trước khi bất kỳ module server nào được load
process.env.JWT_SECRET = 'test-jwt-secret-test-jwt-secret-test-00001'
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-test-refresh-secret-001'

type ExpiryMod = typeof import('../src/services/subscriptionExpiry')

// ── Helper: mock db với connection pool cho transaction ───────────────────────

interface ConnCall { method: string; sql?: string; params?: unknown[] }

function mockDbWithPool(
  queryHandler: (sql: string, params: unknown[]) => unknown[],
  opts: { throwOnCommit?: boolean } = {},
): { queryCalls: { sql: string; params: unknown[] }[]; connCalls: ConnCall[] } {
  const queryCalls: { sql: string; params: unknown[] }[] = []
  const connCalls: ConnCall[] = []

  const mockConn = {
    beginTransaction: async () => { connCalls.push({ method: 'beginTransaction' }) },
    execute: async (sql: string, params: unknown[] = []) => {
      connCalls.push({ method: 'execute', sql, params })
      return [queryHandler(sql, params), []]
    },
    commit: async () => {
      if (opts.throwOnCommit) throw new Error('commit failed (simulated)')
      connCalls.push({ method: 'commit' })
    },
    rollback: async () => { connCalls.push({ method: 'rollback' }) },
    release: () => { connCalls.push({ method: 'release' }) },
  }

  const query = async (sql: string, params: unknown[] = []) => { queryCalls.push({ sql, params }); return queryHandler(sql, params) }
  const queryOne = async (sql: string, params: unknown[] = []) => (await query(sql, params))[0] ?? null
  const pool = { getConnection: async () => mockConn }

  const id = require.resolve(path.join(__dirname, '../src/config/db'))
  require.cache[id] = { id, filename: id, loaded: true, exports: { query, queryOne, pool } } as unknown as NodeModule

  // Cũng cần mock PLAN_META / subscription route nếu import chéo
  const subId = require.resolve(path.join(__dirname, '../src/routes/subscription'))
  delete require.cache[subId]

  // Mock notify helper
  const notifyId = require.resolve(path.join(__dirname, '../src/utils/notify'))
  require.cache[notifyId] = { id: notifyId, filename: notifyId, loaded: true, exports: { createNotification: async () => {} } } as unknown as NodeModule

  return { queryCalls, connCalls }
}

function freshExpiry(): ExpiryMod {
  const id = require.resolve(path.join(__dirname, '../src/services/subscriptionExpiry'))
  delete require.cache[id]
  // Cũng xoá sub route để PLAN_META được re-require với db mock mới
  const subId = require.resolve(path.join(__dirname, '../src/routes/subscription'))
  delete require.cache[subId]
  return require(path.join(__dirname, '../src/services/subscriptionExpiry')) as ExpiryMod
}

// ── Tests downgradeExpiredSubscriptions ───────────────────────────────────────

test('không có family hết hạn → trả 0, không dùng connection', async () => {
  const { connCalls } = mockDbWithPool(() => [])
  const { downgradeExpiredSubscriptions } = freshExpiry()
  const n = await downgradeExpiredSubscriptions()
  assert.equal(n, 0)
  assert.equal(connCalls.length, 0, 'không cần transaction khi không có gì để downgrade')
})

test('có family hết hạn → dùng transaction: beginTransaction → 2 execute → commit → release', async () => {
  const { connCalls } = mockDbWithPool(sql => {
    // SELECT expired families
    if (sql.includes('FROM subscriptions WHERE plan') && sql.includes('expires_at < NOW()')) {
      return [{ family_id: 'fam-001' }]
    }
    // SELECT admins để thông báo
    if (sql.includes('FROM family_members')) return [{ user_id: 'user-001' }]
    return []
  })
  const { downgradeExpiredSubscriptions } = freshExpiry()
  const n = await downgradeExpiredSubscriptions()
  assert.equal(n, 1)

  const methods = connCalls.map(c => c.method)
  assert.ok(methods.includes('beginTransaction'), 'phải gọi beginTransaction')
  assert.equal(methods.filter(m => m === 'execute').length, 2, 'phải có đúng 2 execute (UPDATE families + UPDATE subscriptions)')
  assert.ok(methods.includes('commit'), 'phải commit')
  assert.ok(methods.includes('release'), 'phải release dù thành công hay lỗi')
  // Thứ tự: beginTransaction → execute x2 → commit → release
  assert.ok(methods.indexOf('commit') < methods.indexOf('release'))
})

test('DB lỗi khi commit → rollback rồi release, không throw im lặng', async () => {
  const { connCalls } = mockDbWithPool(sql => {
    if (sql.includes('FROM subscriptions WHERE plan')) return [{ family_id: 'fam-002' }]
    return []
  }, { throwOnCommit: true })
  const { downgradeExpiredSubscriptions } = freshExpiry()
  await assert.rejects(() => downgradeExpiredSubscriptions(), /commit failed/)

  const methods = connCalls.map(c => c.method)
  assert.ok(methods.includes('rollback'), 'phải rollback khi commit fail')
  assert.ok(methods.includes('release'), 'phải release dù lỗi')
  assert.ok(methods.indexOf('rollback') < methods.indexOf('release'))
})

test('UPDATE families chạy TRƯỚC UPDATE subscriptions (quan trọng cho logic điều kiện)', async () => {
  const { connCalls } = mockDbWithPool(sql => {
    if (sql.includes('FROM subscriptions WHERE plan')) return [{ family_id: 'fam-003' }]
    return []
  })
  const { downgradeExpiredSubscriptions } = freshExpiry()
  await downgradeExpiredSubscriptions()

  const executes = connCalls.filter(c => c.method === 'execute')
  assert.equal(executes.length, 2)
  assert.ok(executes[0].sql?.includes('UPDATE families'), 'execute đầu tiên phải là UPDATE families')
  assert.ok(executes[1].sql?.includes('UPDATE subscriptions'), 'execute thứ hai phải là UPDATE subscriptions')
})

// ── PayOS Webhook HTTP Tests ────────────────────────────────────────────────────
// Kiểm tra transaction atomicity và các edge case của POST /v1/subscriptions/payos/webhook.

import { before, after } from 'node:test'
import express from 'express'
import type { Server } from 'http'
import type { AddressInfo } from 'net'

// Trạng thái shared giữa các webhook tests (server khởi động 1 lần trong before())
let webhookServer: Server
let webhookBase = ''
let webhookConnCalls: ConnCall[] = []
let webhookQueryCalls: { sql: string; params: unknown[] }[] = []
let webhookVerifyBehavior: 'paid' | 'cancelled' | 'throw' = 'paid'
let webhookClaimRows = 1

before(async () => {
  // Cài mock một lần cho tất cả webhook tests
  // Mock payosService — verifyWebhookData trả về data dựa theo webhookVerifyBehavior
  const payosId = require.resolve(path.join(__dirname, '../src/services/payosService'))
  require.cache[payosId] = {
    id: payosId, filename: payosId, loaded: true,
    exports: {
      verifyWebhookData: (body: { orderCode: string; status?: string; code?: string }) => {
        if (webhookVerifyBehavior === 'throw') throw new Error('Invalid signature')
        return {
          orderCode: body.orderCode,
          status: webhookVerifyBehavior === 'paid' ? 'PAID' : 'CANCELLED',
          code: webhookVerifyBehavior === 'paid' ? '00' : '01',
        }
      },
      createPaymentLink: async () => ({ checkoutUrl: 'https://pay.payos.vn/mock' }),
    },
  } as unknown as NodeModule

  // Mock auth middleware — pass-through (webhook không cần auth)
  const authId = require.resolve(path.join(__dirname, '../src/middleware/auth'))
  require.cache[authId] = {
    id: authId, filename: authId, loaded: true,
    exports: {
      requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
      requireFamilyMember: (req: express.Request, _res: unknown, next: () => void) => {
        req.familyRole = (req.headers['x-test-role'] as 'admin' | 'member' | 'elder' | undefined) ?? 'admin'
        next()
      },
    },
  } as unknown as NodeModule

  // Mock rateLimit — pass-through
  const rlId = require.resolve(path.join(__dirname, '../src/middleware/rateLimit'))
  require.cache[rlId] = {
    id: rlId, filename: rlId, loaded: true,
    exports: { rateLimit: () => (_req: unknown, _res: unknown, next: () => void) => next() },
  } as unknown as NodeModule

  // Mock features
  const featId = require.resolve(path.join(__dirname, '../src/config/features'))
  require.cache[featId] = { id: featId, filename: featId, loaded: true, exports: { PAYMENTS_ENABLED: true } } as unknown as NodeModule

  // Thiết lập DB mock (có pool + connCalls)
  const connCalls: ConnCall[] = []
  const queryCalls: { sql: string; params: unknown[] }[] = []
  webhookConnCalls = connCalls
  webhookQueryCalls = queryCalls

  const mockConn = {
    beginTransaction: async () => { connCalls.push({ method: 'beginTransaction' }) },
    execute: async (sql: string, params: unknown[] = []) => {
      connCalls.push({ method: 'execute', sql, params })
      return [{ affectedRows: sql.includes('UPDATE transactions') ? webhookClaimRows : 1 }, []]
    },
    commit: async () => { connCalls.push({ method: 'commit' }) },
    rollback: async () => { connCalls.push({ method: 'rollback' }) },
    release: () => { connCalls.push({ method: 'release' }) },
  }

  const dbQuery = async (sql: string, params: unknown[] = []) => {
    queryCalls.push({ sql, params })
    // SELECT transaction by gateway_tx_id
    if (sql.includes('FROM transactions WHERE gateway_tx_id=?')) {
      return [{ id: 'tx-webhook-001', family_id: 'fam-webhook-001', plan: 'basic' }]
    }
    if (sql.includes('FROM transactions WHERE id=? AND family_id=?')) {
      return params[0] === 'tx-webhook-001' && params[1] === 'fam-webhook-001'
        ? [{ id: 'tx-webhook-001', plan: 'basic', status: 'pending' }]
        : []
    }
    // SELECT current expiry để calcExpiresAt tính ngày gia hạn
    if (sql.includes('FROM subscriptions') && sql.includes('expires_at')) {
      return [{ expires_at: null }]
    }
    return []
  }
  const dbQueryOne = async (sql: string, params: unknown[] = []) => (await dbQuery(sql, params))[0] ?? null
  const dbPool = { getConnection: async () => mockConn }

  const dbId = require.resolve(path.join(__dirname, '../src/config/db'))
  require.cache[dbId] = { id: dbId, filename: dbId, loaded: true, exports: { query: dbQuery, queryOne: dbQueryOne, pool: dbPool } } as unknown as NodeModule

  // Load subscription route fresh với các mock trên
  const subId = require.resolve(path.join(__dirname, '../src/routes/subscription'))
  delete require.cache[subId]
  const { subscriptionRouter, familySubRouter } = require(path.join(__dirname, '../src/routes/subscription')) as typeof import('../src/routes/subscription')

  const app = express()
  app.use(express.json())
  app.use('/v1/subscriptions', subscriptionRouter)
  app.use('/v1/families', familySubRouter)

  await new Promise<void>(resolve => {
    webhookServer = app.listen(0, '127.0.0.1', resolve)
    webhookBase = '' // sẽ set sau khi server sẵn sàng
  })
  webhookBase = `http://127.0.0.1:${(webhookServer.address() as AddressInfo).port}/v1/subscriptions`
})

after(() => { webhookServer?.close() })

function resetWebhookCalls() {
  webhookConnCalls.length = 0
  webhookQueryCalls.length = 0
  webhookClaimRows = 1
}

async function postWebhook(body: object): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(webhookBase + '/payos/webhook', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: await res.json() as Record<string, unknown> }
}

// ── Webhook tests ─────────────────────────────────────────────────────────────

test('webhook PAID → transaction: beginTransaction → 3 execute → commit → release', async () => {
  resetWebhookCalls()
  webhookVerifyBehavior = 'paid'
  const r = await postWebhook({ orderCode: '12345678', status: 'PAID', code: '00' })
  assert.equal(r.json.error, 0, 'webhook thành công phải trả { error: 0 }')

  const methods = webhookConnCalls.map(c => c.method)
  assert.ok(methods.includes('beginTransaction'), 'phải gọi beginTransaction')
  assert.equal(methods.filter(m => m === 'execute').length, 3, 'phải có đúng 3 execute (UPDATE transactions + subscriptions + families)')
  assert.ok(methods.includes('commit'), 'phải commit')
  assert.ok(methods.includes('release'), 'phải release')
  assert.ok(methods.indexOf('commit') < methods.indexOf('release'), 'commit trước release')
})

test('webhook PAID → thứ tự 3 UPDATEs: transactions → subscriptions → families', async () => {
  resetWebhookCalls()
  webhookVerifyBehavior = 'paid'
  await postWebhook({ orderCode: '12345678', status: 'PAID', code: '00' })

  const executes = webhookConnCalls.filter(c => c.method === 'execute')
  assert.equal(executes.length, 3)
  assert.ok(executes[0].sql?.includes('UPDATE transactions'), 'execute[0] phải UPDATE transactions')
  assert.ok(executes[1].sql?.includes('UPDATE subscriptions'), 'execute[1] phải UPDATE subscriptions')
  assert.ok(executes[2].sql?.includes('UPDATE families'), 'execute[2] phải UPDATE families')
})

test('webhook PAID trùng (giao dịch đã được xử lý) → rollback, không gia hạn lần 2', async () => {
  resetWebhookCalls()
  webhookVerifyBehavior = 'paid'
  webhookClaimRows = 0
  const r = await postWebhook({ orderCode: '12345678', status: 'PAID', code: '00' })
  assert.equal(r.json.error, 0, 'vẫn trả { error: 0 } để PayOS không retry mãi')

  const methods = webhookConnCalls.map(c => c.method)
  assert.equal(methods.filter(m => m === 'execute').length, 1, 'chỉ chạy UPDATE transactions có điều kiện')
  assert.ok(methods.includes('rollback'), 'phải rollback')
  assert.ok(!methods.includes('commit'), 'không được commit')
  assert.ok(methods.includes('release'), 'phải release')
  const claim = webhookConnCalls.find(c => c.method === 'execute')
  assert.ok(claim?.sql?.includes("status='pending'"), 'UPDATE phải có điều kiện status=pending')
})

test('webhook chữ ký sai → { error: -1 }, không chạm DB', async () => {
  resetWebhookCalls()
  webhookVerifyBehavior = 'throw'
  const r = await postWebhook({ orderCode: '99999', status: 'PAID' })
  assert.equal(r.json.error, -1, 'chữ ký sai phải trả { error: -1 }')
  assert.equal(webhookConnCalls.length, 0, 'không được dùng DB connection khi chữ ký sai')
})

test('webhook CANCELLED → không dùng transaction, chỉ UPDATE transactions.status=failed', async () => {
  resetWebhookCalls()
  webhookVerifyBehavior = 'cancelled'
  const r = await postWebhook({ orderCode: '12345678', status: 'CANCELLED' })
  assert.equal(r.json.error, 0)
  assert.equal(webhookConnCalls.length, 0, 'CANCELLED không cần transaction')
  const cancelUpdate = webhookQueryCalls.find(c => c.sql.includes("status='failed'"))
  assert.ok(cancelUpdate, 'phải UPDATE transactions status → failed khi CANCELLED')
})

// ── GET /families/:fid/transactions/:txid (web chờ thanh toán QR) ─────────────

async function getTx(fid: string, txid: string, role?: string): Promise<{ status: number; json: Record<string, unknown> }> {
  const familiesBase = webhookBase.replace('/v1/subscriptions', '/v1/families')
  const res = await fetch(`${familiesBase}/${fid}/transactions/${txid}`, { headers: role ? { 'x-test-role': role } : {} })
  return { status: res.status, json: await res.json() as Record<string, unknown> }
}

test('trạng thái giao dịch: đúng gia đình → 200 kèm status', async () => {
  const r = await getTx('fam-webhook-001', 'tx-webhook-001')
  assert.equal(r.status, 200)
  assert.deepEqual((r.json.data as { transaction: unknown }).transaction, { id: 'tx-webhook-001', plan: 'basic', status: 'pending' })
})

test('trạng thái giao dịch: giao dịch của gia đình khác → 404', async () => {
  const r = await getTx('fam-khac', 'tx-webhook-001')
  assert.equal(r.status, 404)
})

test('trạng thái giao dịch: ông bà (elder) → 403, không lộ thông tin thanh toán', async () => {
  const r = await getTx('fam-webhook-001', 'tx-webhook-001', 'elder')
  assert.equal(r.status, 403)
})
