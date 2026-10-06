import { Request, Response, NextFunction } from 'express'
import { query } from '../../config/db'
import { familyTreeEnabled } from '../../config/features'
import type { ViewerCtx } from './redact'

/** Người xem cây trong 1 dòng họ: quyền cấp dòng họ + các nhánh (gia đình nhỏ) mình thuộc và vai trò ở từng nhánh. */
export interface TreeViewer extends ViewerCtx {
  branchRoles: ReadonlyMap<string, 'admin' | 'member' | 'elder'>
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { treeViewer?: TreeViewer } }
}

/** Cờ FAMILY_TREE_ENABLED tắt → 404 như thể route không tồn tại (không lộ tính năng đang phát triển). */
export function treeGate(_req: Request, res: Response, next: NextFunction): void {
  if (!familyTreeEnabled()) { res.status(404).json({ success: false, error: 'Không tìm thấy' }); return }
  next()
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
