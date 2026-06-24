import mysql from 'mysql2/promise'
import fs from 'fs'
import path from 'path'
import dotenv from 'dotenv'

dotenv.config()

async function migrate() {
  // Kết nối không chọn database trước để có thể chạy CREATE DATABASE
  const conn = await mysql.createConnection({
    host:               process.env.DB_HOST     || '127.0.0.1',
    port:               parseInt(process.env.DB_PORT || '3306'),
    user:               process.env.DB_USER     || 'root',
    password:           process.env.DB_PASSWORD || '',
    multipleStatements: true,
    charset:            'utf8mb4',
  })

  const sqlFile = path.join(__dirname, '../../migrations/001_init.sql')
  const sql     = fs.readFileSync(sqlFile, 'utf-8')

  console.log('🔄 Đang chạy migration...')
  await conn.query(sql)
  await conn.end()
  console.log('✅ Migration hoàn tất — database golden_memories đã sẵn sàng')
}

migrate().catch(err => {
  console.error('❌ Migration thất bại:', err.message)
  process.exit(1)
})
