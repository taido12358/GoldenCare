import mysql from 'mysql2/promise'
import fs from 'fs'
import path from 'path'
import dotenv from 'dotenv'

dotenv.config()

async function seed() {
  const conn = await mysql.createConnection({
    host:               process.env.DB_HOST     || '127.0.0.1',
    port:               parseInt(process.env.DB_PORT || '3306'),
    user:               process.env.DB_USER     || 'root',
    password:           process.env.DB_PASSWORD || '',
    database:           process.env.DB_NAME     || 'golden_memories',
    multipleStatements: true,
    charset:            'utf8mb4',
  })

  const sqlFile = path.join(__dirname, '../../seeds/001_data.sql')
  const sql     = fs.readFileSync(sqlFile, 'utf-8')

  console.log('🌱 Đang nạp dữ liệu mẫu...')
  await conn.query(sql)
  await conn.end()
  console.log('✅ Seed hoàn tất')
}

seed().catch(err => {
  console.error('❌ Seed thất bại:', err.message)
  process.exit(1)
})
