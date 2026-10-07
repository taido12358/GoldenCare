/**
 * Xoá TOÀN BỘ dữ liệu cây dòng họ của MỘT dòng họ (đường lui TASK-051: người dùng yêu cầu xoá / gỡ tính năng cho dòng họ).
 * Không đụng gia đình, thành viên, kỷ niệm, sự kiện do người dùng tự tạo. Bao gồm: sự kiện Lịch TỰ SINH từ cây (giỗ/sinh nhật),
 * liên kết kỷ niệm↔người, quan hệ cha mẹ–con, vợ/chồng, yêu cầu nhận nút, người, và nhật ký sửa cây của dòng họ đó.
 * Chạy trong 1 giao dịch (lỗi → không xoá gì). CLI: src/scripts/purgeFamilyTree.ts (mặc định chỉ ĐẾM, cần xác nhận + file sao lưu mới xoá).
 */
import type { PoolConnection } from 'mysql2/promise'
import { withTx } from './store'

export interface PurgeCounts { persons: number; parents: number; unions: number; claims: number; memory_links: number; auto_events: number; audit_rows: number }

type Exec = (sql: string, params: unknown[]) => Promise<unknown[]>
const execOn = (conn: PoolConnection): Exec => async (sql, params) => (await conn.execute(sql, params as never))[0] as unknown[]
const n = async (run: Exec, sql: string, gid: string): Promise<number> => Number(((await run(sql, [gid])) as Array<{ n: number }>)[0]?.n ?? 0)

const COUNTS: Record<keyof PurgeCounts, string> = {
  persons: 'SELECT COUNT(*) AS n FROM persons WHERE family_group_id=?',
  parents: 'SELECT COUNT(*) AS n FROM person_parents pp INNER JOIN persons c ON c.id = pp.child_id WHERE c.family_group_id=?',
  unions: 'SELECT COUNT(*) AS n FROM person_unions u INNER JOIN persons a ON a.id = u.person_a_id WHERE a.family_group_id=?',
  claims: 'SELECT COUNT(*) AS n FROM person_claims pc INNER JOIN persons p ON p.id = pc.person_id WHERE p.family_group_id=?',
  memory_links: 'SELECT COUNT(*) AS n FROM memory_persons mp INNER JOIN persons p ON p.id = mp.person_id WHERE p.family_group_id=?',
  auto_events: 'SELECT COUNT(*) AS n FROM calendar_events e INNER JOIN persons p ON p.id = e.person_id WHERE p.family_group_id=? AND e.auto_generated=1',
  audit_rows: 'SELECT COUNT(*) AS n FROM person_audit_log WHERE family_group_id=?',
}

async function countAll(run: Exec, gid: string): Promise<PurgeCounts> {
  const out = {} as PurgeCounts
  for (const k of Object.keys(COUNTS) as Array<keyof PurgeCounts>) out[k] = await n(run, COUNTS[k], gid)
  return out
}

/** Chỉ đếm những gì SẼ bị xoá (không ghi gì). */
export async function countFamilyTree(gid: string, run: Exec): Promise<PurgeCounts> { return countAll(run, gid) }

/** Xoá thật. Trả số lượng đã xoá (đếm trước khi xoá, trong cùng giao dịch dưới khoá hàng dòng họ). */
export async function purgeFamilyTree(gid: string): Promise<PurgeCounts> {
  return withTx(async conn => {
    const run = execOn(conn)
    await run('SELECT id FROM family_groups WHERE id=? FOR UPDATE', [gid])
    const counts = await countAll(run, gid)
    // Thứ tự: bảng con trước (không dựa hoàn toàn vào ON DELETE CASCADE để số liệu và thứ tự rõ ràng)
    await run('DELETE e FROM calendar_events e INNER JOIN persons p ON p.id = e.person_id WHERE p.family_group_id=? AND e.auto_generated=1', [gid])
    // Sự kiện do người dùng tự tạo mà từng gắn với người: chỉ gỡ liên kết (FK SET NULL cũng làm vậy), không xoá
    await run('UPDATE calendar_events e INNER JOIN persons p ON p.id = e.person_id SET e.person_id = NULL WHERE p.family_group_id=? AND e.auto_generated=0', [gid])
    await run('DELETE mp FROM memory_persons mp INNER JOIN persons p ON p.id = mp.person_id WHERE p.family_group_id=?', [gid])
    await run('DELETE pc FROM person_claims pc INNER JOIN persons p ON p.id = pc.person_id WHERE p.family_group_id=?', [gid])
    await run('DELETE u FROM person_unions u INNER JOIN persons a ON a.id = u.person_a_id WHERE a.family_group_id=?', [gid])
    await run('DELETE pp FROM person_parents pp INNER JOIN persons c ON c.id = pp.child_id WHERE c.family_group_id=?', [gid])
    await run('DELETE FROM persons WHERE family_group_id=?', [gid])
    await run('DELETE FROM person_audit_log WHERE family_group_id=?', [gid])
    return counts
  })
}
