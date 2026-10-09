import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import path from 'path'

process.env.JWT_SECRET = 'user-secret-user-secret-user-secret-freeplan-01'
process.env.PAYMENTS_ENABLED = '1' // gói giới hạn thật (không phải chế độ beta)

// ── Chặn tái phát lỗi "gia đình free tự thành Basic sau mỗi lần deploy" ─────────────────────────────────────────
// Migration chạy lại MỖI LẦN API khởi động. Từng có 2 câu lệnh làm hỏng gói free: 015 đặt mặc định dung lượng 2GB và
// 029 nâng mọi "free có >= 2GB" thành 'basic'. Test này canh để không ai thêm lại câu UPDATE dữ liệu như vậy.
const MIGRATIONS = path.join(__dirname, '../migrations')
const sqlOf = (f: string): string => fs.readFileSync(path.join(MIGRATIONS, f), 'utf8').replace(/--.*$/gm, '')

test('không migration nào được nâng subscriptions.plan tự động (chạy lại mỗi lần khởi động)', () => {
  for (const f of fs.readdirSync(MIGRATIONS).filter(n => n.endsWith('.sql'))) {
    const sql = sqlOf(f)
    assert.ok(!/UPDATE\s+subscriptions\s+SET\s+plan\s*=/i.test(sql), `${f}: có UPDATE subscriptions SET plan=… chạy lại mỗi lần khởi động`)
    assert.ok(!/UPDATE\s+subscriptions\s+SET\s+storage_limit_bytes\s*=[^;]*WHERE\s+plan\s*=\s*'free'/i.test(sql), `${f}: ghi đè dung lượng mọi gia đình free mỗi lần khởi động`)
  }
})

test('mặc định dung lượng subscription mới là 500MB (gói free), không còn 2GB', () => {
  assert.match(sqlOf('047_free_plan_defaults.sql'), /storage_limit_bytes\s+BIGINT\s+DEFAULT\s+524288000/i)
  assert.ok(!/DEFAULT\s+2147483648/i.test(sqlOf('015_sync_plan_pricing.sql')), '015 không được đặt lại mặc định 2GB')
})

test('mọi nơi tạo subscription đều ghi tường minh plan free + dung lượng free', () => {
  for (const f of ['routes/family.ts', 'routes/familyGroups.ts', 'routes/subscription.ts']) {
    const src = fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')
    assert.ok(!/INSERT INTO subscriptions \(id, family_id\) VALUES/.test(src), `${f}: INSERT INTO subscriptions thiếu plan/storage_limit_bytes`)
    assert.match(src, /INSERT INTO subscriptions \(id, family_id, plan, storage_limit_bytes\)/)
  }
})

// ── addMemberWithinLimit: hạn mức + chèn trong 1 giao dịch ───────────────────────────────────────────────────
interface Conn { log: string[]; beginTransaction(): Promise<void>; commit(): Promise<void>; rollback(): Promise<void>; release(): void; execute(sql: string, p?: unknown[]): Promise<unknown[]> }
function setupDb(plan: string, count: number): Conn {
  const conn: Conn = {
    log: [],
    beginTransaction: async () => { conn.log.push('begin') },
    commit: async () => { conn.log.push('commit') },
    rollback: async () => { conn.log.push('rollback') },
    release: () => { conn.log.push('release') },
    execute: async (sql: string) => {
      conn.log.push(sql.replace(/\s+/g, ' ').slice(0, 90))
      if (/SELECT plan FROM subscriptions/.test(sql)) return [[{ plan }], []]
      if (/COUNT\(\*\) AS n FROM family_members/.test(sql)) return [[{ n: count }], []]
      return [[], []]
    },
  }
  const id = require.resolve(path.join(__dirname, '../src/config/db'))
  require.cache[id] = { id, filename: id, loaded: true, exports: { query: async () => [], queryOne: async () => null, pool: { getConnection: async () => conn } } } as unknown as NodeModule
  return conn
}
function fakeRes(): { status: number | null; body: Record<string, unknown> | null; res: { status(c: number): unknown; json(b: Record<string, unknown>): unknown } } {
  const out = { status: null as number | null, body: null as Record<string, unknown> | null, res: null as never }
  const res = { status(c: number) { out.status = c; return res }, json(b: Record<string, unknown>) { out.body = b; return res } }
  out.res = res as never
  return out
}
function loadFamily(): { addMemberWithinLimit: (res: unknown, fid: string, work: (c: unknown) => Promise<void>) => Promise<boolean> } {
  const id = require.resolve(path.join(__dirname, '../src/routes/family'))
  delete require.cache[id]
  return require(id)
}

test('gói Free (tối đa 1) đã có 1 người → 400 MEMBER_LIMIT, hoàn tác, không chạy bước thêm', async () => {
  const conn = setupDb('free', 1)
  const r = fakeRes(); let worked = false
  const ok = await loadFamily().addMemberWithinLimit(r.res, 'fam', async () => { worked = true })
  assert.equal(ok, false)
  assert.equal(r.status, 400)
  assert.equal(r.body?.code, 'MEMBER_LIMIT')
  assert.match(String(r.body?.error), /Miễn phí.*tối đa 1 thành viên/)
  assert.equal(worked, false)
  assert.ok(conn.log.includes('rollback') && !conn.log.includes('commit'))
  assert.ok(conn.log.some(l => /FOR UPDATE/.test(l)), 'phải khoá dòng families trước khi đếm')
  assert.equal(conn.log[conn.log.length - 1], 'release')
})

test('gói Basic (3) mới có 2 → còn chỗ: chạy bước thêm trong giao dịch rồi commit', async () => {
  const conn = setupDb('basic', 2)
  const r = fakeRes(); let worked = false
  const ok = await loadFamily().addMemberWithinLimit(r.res, 'fam', async () => { worked = true })
  assert.equal(ok, true)
  assert.equal(worked, true)
  assert.equal(r.status, null)
  assert.deepEqual(conn.log.filter(l => ['begin', 'commit', 'rollback'].includes(l)), ['begin', 'commit'])
})

test('bước thêm lỗi → hoàn tác giao dịch, ném lỗi lên, luôn trả kết nối', async () => {
  const conn = setupDb('premium', 1)
  const r = fakeRes()
  await assert.rejects(loadFamily().addMemberWithinLimit(r.res, 'fam', async () => { throw new Error('boom') }), /boom/)
  assert.ok(conn.log.includes('rollback') && !conn.log.includes('commit'))
  assert.equal(conn.log[conn.log.length - 1], 'release')
})
