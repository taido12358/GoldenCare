/**
 * Thay module `config/db` bằng bản giả TRƯỚC khi nạp module cần test — không cần MySQL thật.
 * Gọi mockDb() rồi mới nạp module đích bằng fresh() (require lười, không import tĩnh ở đầu file test).
 */
import path from 'path'

export interface Call { sql: string; params: unknown[] }

export function mockDb(handler: (sql: string, params: unknown[]) => unknown[]): { calls: Call[] } {
  const calls: Call[] = []
  const query = async (sql: string, params: unknown[] = []) => { calls.push({ sql, params }); return handler(sql, params) }
  const queryOne = async (sql: string, params: unknown[] = []) => (await query(sql, params))[0] ?? null
  const id = require.resolve(path.join(__dirname, '../src/config/db'))
  require.cache[id] = { id, filename: id, loaded: true, exports: { query, queryOne, pool: {} } } as unknown as NodeModule
  return { calls }
}

/** Xoá cache của module đích để lần require kế tiếp nhận db giả mới. */
export function fresh<T>(relPath: string): T {
  const id = require.resolve(path.join(__dirname, '..', relPath))
  delete require.cache[id]
  return require(id) as T
}
