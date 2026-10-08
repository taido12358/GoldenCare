import { query, queryOne } from '../../config/db'
import { createNotification } from '../../utils/notify'

/** Liên kết người trên cây ↔ tài khoản (TASK-042): các thao tác DB dùng chung. */

/** Một gia đình (nhánh) của user trong dòng họ — dùng làm `family_id` cho thông báo (cột NOT NULL). */
export async function familyOfUserInGroup(userId: string, gid: string): Promise<string | null> {
  const row = await queryOne<{ family_id: string }>(
    `SELECT fm.family_id FROM family_members fm INNER JOIN families f ON f.id = fm.family_id
     WHERE f.family_group_id = ? AND fm.user_id = ? ORDER BY fm.joined_at LIMIT 1`, [gid, userId])
  return row?.family_id ?? null
}

/** Gửi thông báo trong app (best-effort, bỏ qua người không thuộc nhánh nào trong dòng họ). */
export async function notifyInGroup(userIds: string[], gid: string, title: string, body: string, data: Record<string, unknown>): Promise<void> {
  for (const userId of new Set(userIds)) {
    const familyId = await familyOfUserInGroup(userId, gid)
    if (!familyId) continue
    await createNotification({ userId, familyId, type: 'tree_claim', title, body, data })
  }
}

/** Quản trị cần được báo khi có yêu cầu nhận nút: group_admin + quản trị nhánh của người đó. */
export async function claimApprovers(gid: string, personFamilyId: string | null): Promise<string[]> {
  const groupAdmins = await query<{ user_id: string }>("SELECT user_id FROM group_members WHERE group_id=? AND role='group_admin'", [gid])
  const ids = groupAdmins.map(r => r.user_id)
  if (personFamilyId) {
    const branchAdmins = await query<{ user_id: string }>("SELECT user_id FROM family_members WHERE family_id=? AND role='admin'", [personFamilyId])
    ids.push(...branchAdmins.map(r => r.user_id))
  }
  return [...new Set(ids)]
}

/** User còn quyền xem dòng họ không (có row group_members hoặc thuộc 1 family trong dòng họ)? */
export async function hasGroupAccess(userId: string, gid: string): Promise<boolean> {
  if (await queryOne('SELECT id FROM group_members WHERE group_id=? AND user_id=?', [gid, userId])) return true
  return !!(await queryOne(
    `SELECT f.id FROM families f INNER JOIN family_members fm ON fm.family_id = f.id
     WHERE f.family_group_id = ? AND fm.user_id = ? LIMIT 1`, [gid, userId]))
}

/**
 * Người rời gia đình/bị gỡ: nếu không còn quyền vào dòng họ của gia đình đó thì gỡ `persons.user_id` ở dòng họ ấy
 * (GIỮ nút — người vẫn thuộc cây). Best-effort: lỗi không được làm hỏng thao tác rời gia đình.
 */
export async function unlinkIfNoGroupAccess(userId: string, familyId: string): Promise<void> {
  try {
    const fam = await queryOne<{ family_group_id: string | null }>('SELECT family_group_id FROM families WHERE id=?', [familyId])
    const gid = fam?.family_group_id
    if (!gid) return
    if (await hasGroupAccess(userId, gid)) return
    await query('UPDATE persons SET user_id=NULL WHERE family_group_id=? AND user_id=?', [gid, userId])
    await query("UPDATE person_claims pc INNER JOIN persons p ON p.id = pc.person_id SET pc.status='rejected', pc.decided_at=NOW() WHERE pc.user_id=? AND pc.status='pending' AND p.family_group_id=?", [userId, gid])
  } catch { /* nuốt lỗi — xem docstring */ }
}
