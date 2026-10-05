import mysql from 'mysql2/promise'
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import dotenv from 'dotenv'

dotenv.config()

// F-027: ledger `schema_migrations` — mỗi migration chỉ chạy 1 lần (trước đây chạy lại TOÀN BỘ mỗi
// lần khởi động container, vd 029 đặt lại dung lượng gói free mỗi lần boot).
// - DB chưa có schema (không tồn tại, hoặc rỗng do Docker tạo sẵn): chạy tất cả rồi ghi ledger.
// - DB đã có schema nhưng chưa có ledger (production hiện tại): chỉ tạo ledger và đánh dấu mọi file
//   hiện có là đã áp dụng, KHÔNG chạy lại.
// - Có ledger: chỉ chạy file chưa có trong ledger.

const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex')

async function migrate() {
  const conn = await mysql.createConnection({
    host:               process.env.DB_HOST     || '127.0.0.1',
    port:               parseInt(process.env.DB_PORT || '3306'),
    user:               process.env.DB_USER     || 'root',
    password:           process.env.DB_PASSWORD || '',
    multipleStatements: true,
    charset:            'utf8mb4',
  })

  const dbName = process.env.DB_NAME || 'golden_memories'
  const migrationsDir = path.join(__dirname, '../../migrations')
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort()
  const read = (f: string): string => fs.readFileSync(path.join(migrationsDir, f), 'utf-8')

  const hasTable = async (name: string): Promise<boolean> => {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=? LIMIT 1', [dbName, name])
    return rows.length > 0
  }
  const createLedger = () => conn.query(`CREATE TABLE IF NOT EXISTS \`${dbName}\`.schema_migrations (
    name VARCHAR(255) PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)
  const record = (f: string, sql: string) =>
    conn.query(`INSERT IGNORE INTO \`${dbName}\`.schema_migrations (name, checksum) VALUES (?, ?)`, [f, sha256(sql)])

  const hasSchema = await hasTable('users')
  const hasLedger = hasSchema && await hasTable('schema_migrations')

  if (!hasSchema) {
    console.log('🔄 Database chưa có schema — chạy tất cả migrations...')
    for (const file of files) {
      const sql = read(file)
      console.log(`   • ${file}`)
      await conn.query(sql)
    }
    await createLedger()
    for (const file of files) await record(file, read(file))
    await conn.end()
    console.log('✅ Migration hoàn tất — database đã sẵn sàng')
    return
  }

  if (!hasLedger) {
    console.log('📋 Khởi tạo ledger schema_migrations — đánh dấu migration hiện có là đã áp dụng (không chạy lại)')
    await createLedger()
    for (const file of files) await record(file, read(file))
    await conn.end()
    console.log('✅ Ledger đã khởi tạo')
    return
  }

  const [appliedRows] = await conn.query<mysql.RowDataPacket[]>(`SELECT name FROM \`${dbName}\`.schema_migrations`)
  const applied = new Set(appliedRows.map(r => r.name as string))
  const pending = files.filter(f => !applied.has(f))
  if (pending.length === 0) {
    console.log('✅ Không có migration mới')
    await conn.end()
    return
  }

  console.log(`🔄 Đang chạy ${pending.length} migration mới...`)
  for (const file of pending) {
    const sql = read(file)
    console.log(`   • ${file}`)
    await conn.query(sql)
    await record(file, sql)
  }
  await conn.end()
  console.log('✅ Migration hoàn tất')
}

migrate().catch(err => {
  console.error('❌ Migration thất bại:', err.message)
  process.exit(1)
})
