import { Request, Response, NextFunction } from 'express'
import { query, queryOne } from '../../config/db'
import { familyTreeEnabledFor, familyTreeMode } from '../../config/features'
import type { ViewerCtx } from './redact'
import { invalidateGraph } from './store'

/** Người xem cây trong 1 dòng họ: quyền cấp dòng họ + các nhánh (gia đình nhỏ) mình thuộc và vai trò ở từng nhánh. */
export interface TreeViewer extends ViewerCtx {
  branchRoles: ReadonlyMap<string, 'admin' | 'member' | 'elder'>
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { treeViewer?: TreeViewer } }
}

/** Cây chưa bật cho dòng họ `:gid` (cờ tắt / ngoài danh sách beta) → 404 như thể route không tồn tại (không lộ tính năng đang phát triển). */
export function treeGate(req: Request, res: Response, next: NextFunction): void {
  if (!familyTreeEnabledFor(req.params.gid)) { res.status(404).json({ success: false, error: 'Không tìm thấy' }); return }
  next()
}

/** Cổng sớm cho route không có `:gid`: cây tắt hẳn → 404 (trước cả đăng nhập). */
export function treeGateAny(_req: Request, res: Response, next: NextFunction): void {
  if (familyTreeMode() === 'off') { res.status(404).json({ success: false, error: 'Không tìm thấy' }); return }
  next()
}

/** Như treeGate nhưng cho route theo gia đình nhỏ `:fid` (kỷ niệm): ở chế độ beta thì tra dòng họ của gia đình. Đặt SAU requireFamilyMember. */
export async function treeGateByFamily(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const mode = familyTreeMode()
    let ok = mode === 'all'
    if (mode === 'beta') {
      const row = await queryOne<{ family_group_id: string | null }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
      ok = familyTreeEnabledFor(row?.family_group_id ?? undefined)
    }
    if (!ok) { res.status(404).json({ success: false, error: 'Không tìm thấy' }); return }
    next()
  } catch (err) { next(err) }
}

/** Chạy SAU requireGroupAccess (đã có req.groupRole). Nạp danh sách nhánh của người gọi trong dòng họ. */
export async function loadTreeViewer(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rows = await query<{ family_id: string; role: 'admin' | 'member' | 'elder' }>(
      `SELECT fm.family_id, fm.role FROM family_members fm
       INNER JOIN families f ON f.id = fm.family_id
       WHERE f.family_group_id = ? AND fm.user_id = ?`,
      [req.params.gid, req.user!.id],
    )
    const branchRoles = new Map(rows.map(r => [r.family_id, r.role] as const))
    req.treeViewer = {
      userId: req.user!.id,
      isGroupAdmin: req.groupRole === 'group_admin',
      branchIds: new Set(branchRoles.keys()),
      branchRoles,
    }
    next()
  } catch (err) { next(err) }
}

/** Sửa được người/quan hệ thuộc nhánh `familyId`? Người không gắn nhánh (null): chỉ group_admin. */
export function canEditBranch(v: TreeViewer, familyId: string | null): boolean {
  if (v.isGroupAdmin) return true
  return familyId !== null && v.branchRoles.get(familyId) === 'admin'
}

// ── Giới hạn tốc độ thao tác GHI (chống nhập hàng loạt/gây tràn; theo người dùng + dòng họ) ─────────────────
interface Bucket { count: number; resetAt: number }
const limitBuckets = new Map<string, Bucket>()
setInterval(() => { const now = Date.now(); for (const [k, b] of limitBuckets) if (b.resetAt < now) limitBuckets.delete(k) }, 10 * 60_000).unref()

/** true = còn trong hạn mức. */
export function withinLimit(key: string, windowMs: number, max: number): boolean {
  const now = Date.now(); const b = limitBuckets.get(key)
  if (!b || b.resetAt < now) { limitBuckets.set(key, { count: 1, resetAt: now + windowMs }); return true }
  b.count += 1
  return b.count <= max
}
export function resetTreeLimits(): void { limitBuckets.clear() }

const WRITE_WINDOW_MS = 10 * 60_000
const WRITE_MAX = 300 // 300 thao tác ghi / 10 phút / người / dòng họ — đủ cho nhập tay nhanh, chặn script

/** Chạy SAU loadTreeViewer. Chỉ đếm request ghi (không phải GET). */
export function treeWriteLimit(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET') { next(); return }
  // Mọi ghi (kể cả bị từ chối giữa chừng) → xoá bộ nhớ đệm đồ thị của dòng họ khi xong, để người vừa sửa không thấy dữ liệu cũ.
  const gid = req.params.gid
  res.on('finish', () => invalidateGraph(gid))
  if (!withinLimit(`w:${req.user!.id}:${req.params.gid}`, WRITE_WINDOW_MS, WRITE_MAX)) {
    res.status(429).json({ success: false, error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.' }); return
  }
  next()
}
