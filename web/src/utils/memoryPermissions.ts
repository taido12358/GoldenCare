/**
 * Quyền trên kỷ niệm (TASK-053/054/055) — QUY TẮC DUY NHẤT cho giao diện, khớp 1-1 với server (server/src/routes/memory.ts).
 * Hàm thuần để test được (server/tests/memoryPermissionsWeb.test.ts). Server luôn kiểm lại; đây chỉ để ẩn/hiện nút đúng.
 */
export interface PermUser { id: string; role?: string | null }
export interface PermFamily { id: string; my_role?: string | null }
export interface PermMemory { family_id?: string; created_by: { id: string } }
export interface PermPhoto { uploaded_by?: { id: string } | null }
export interface PermComment { user: { id: string } }

/** "Là ông bà" = vai trò TÀI KHOẢN `elder` HOẶC vai trò TRONG GIA ĐÌNH `elder` (giống isElderActor ở server). */
export function isElderActor(user: PermUser | null | undefined, family: PermFamily | null | undefined): boolean {
  return user?.role === 'elder' || family?.my_role === 'elder'
}

/** Kỷ niệm thuộc đúng gia đình đang chọn (kỷ niệm phạm vi dòng họ của nhánh khác chỉ xem, không sửa/xoá). */
function sameFamily(memory: PermMemory, family: PermFamily): boolean { return memory.family_id === family.id }

/** Ô viết bình luận: chỉ Con cháu / Bố mẹ. Ông bà đọc được bình luận và vẫn thả cảm xúc được. */
export function canComment(user: PermUser | null | undefined, family: PermFamily | null | undefined): boolean {
  return !!user && !!family && !isElderActor(user, family)
}

/** Sửa kỷ niệm: người tạo hoặc quản trị gia đình (cùng gia đình). */
export function canEditMemory(user: PermUser | null | undefined, family: PermFamily | null | undefined, memory: PermMemory): boolean {
  return !!user && !!family && sameFamily(memory, family) && (memory.created_by.id === user.id || family.my_role === 'admin')
}

/** Xoá kỷ niệm: như quyền sửa, NHƯNG không hiện cho ông bà (tránh bấm nhầm — con cháu xoá hộ). Server vẫn cho ông bà xoá kỷ niệm của chính mình. */
export function canDeleteMemory(user: PermUser | null | undefined, family: PermFamily | null | undefined, memory: PermMemory): boolean {
  return canEditMemory(user, family, memory) && !isElderActor(user, family)
}

/** Xoá ảnh: người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình; không hiện cho ông bà. (Mọi thành viên vẫn THÊM ảnh được.) */
export function canDeletePhoto(user: PermUser | null | undefined, family: PermFamily | null | undefined, memory: PermMemory, photo: PermPhoto): boolean {
  if (!user || !family || !sameFamily(memory, family) || isElderActor(user, family)) return false
  return photo.uploaded_by?.id === user.id || memory.created_by.id === user.id || family.my_role === 'admin'
}

/** Xoá bình luận: người viết, hoặc quản trị gia đình (kiểm duyệt). */
export function canDeleteComment(user: PermUser | null | undefined, family: PermFamily | null | undefined, comment: PermComment): boolean {
  if (!user || !family) return false
  return comment.user.id === user.id || family.my_role === 'admin'
}
