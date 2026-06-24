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

  const files = ['001_data.sql', '002_sample_users.sql']
  const sql   = files.map(f => fs.readFileSync(path.join(__dirname, '../../seeds', f), 'utf-8')).join('\n')

  console.log('🌱 Đang nạp dữ liệu mẫu...')
  await conn.query(sql)
  await conn.end()
  console.log('✅ Seed hoàn tất')
}

seed().catch(err => {
  console.error('❌ Seed thất bại:', err.message)
  process.exit(1)
})
