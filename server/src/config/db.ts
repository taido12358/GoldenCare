import mysql from 'mysql2/promise'
import dotenv from 'dotenv'
import { logger } from '../utils/logger'

dotenv.config()

export const pool = mysql.createPool({
  host:             process.env.DB_HOST     || '127.0.0.1',
  port:             parseInt(process.env.DB_PORT || '3306'),
  user:             process.env.DB_USER     || 'root',
  password:         process.env.DB_PASSWORD || '',
  database:         process.env.DB_NAME     || 'golden_memories',
  waitForConnections: true,
  connectionLimit:  10,
  charset:          'utf8mb4',
  timezone:         '+07:00',
})

// Ngưỡng cảnh báo câu SQL chậm (ms) — chỉ để phát hiện điểm nóng thật trong traffic
// thật thay vì đoán, chưa phải APM đầy đủ. Đặt qua .env nếu cần chỉnh mà không sửa code.
const SLOW_QUERY_MS = Number(process.env.SLOW_QUERY_MS || 200)

/** Rút gọn câu SQL nhiều dòng/khoảng trắng thành 1 dòng ngắn để log không bị tràn. */
function truncateSql(sql: string): string {
  const oneLine = sql.replace(/\s+/g, ' ').trim()
  return oneLine.length > 200 ? `${oneLine.slice(0, 200)}…` : oneLine
}

export async function query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
  const start = Date.now()
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [rows] = await pool.execute(sql, params as any)
    const durationMs = Date.now() - start
    if (durationMs > SLOW_QUERY_MS) {
      logger.warn(`[SLOW QUERY] ${durationMs}ms — ${truncateSql(sql)}`)
    }
    return rows as T[]
  } catch (err) {
    logger.error(`[QUERY ERROR] ${Date.now() - start}ms — ${truncateSql(sql)}`, err)
    throw err
  }
}

export async function queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
  const rows = await query<T>(sql, params)
  return rows[0] ?? null
}
