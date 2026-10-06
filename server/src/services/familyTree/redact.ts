import { formatPartialDate } from './persons'

/**
 * Chính sách hiển thị tối thiểu (D-TREE-3): người ĐANG SỐNG chỉ hiện tên/ảnh/quan hệ cho cả dòng họ; ngày sinh đầy đủ,
 * âm lịch, tiểu sử chỉ hiện với chính chủ, quản trị dòng họ hoặc thành viên cùng nhánh. Người đã mất hiện đầy đủ
 * trong dòng họ (trừ khi `visibility` hạn chế). Hàm thuần — dùng chung cho mọi route trả dữ liệu người.
 */
export interface PersonRowDb {
  id: string; family_group_id: string; family_id: string | null; user_id: string | null
  family_name: string; given_name: string; display_name: string; alias_names: unknown
  gender: string; avatar_url: string | null
  birth_date: string | null; birth_precision: string; birth_lunar_day: number | null; birth_lunar_month: number | null; birth_lunar_is_leap: number
  is_deceased: number
  death_date: string | null; death_precision: string; death_lunar_day: number | null; death_lunar_month: number | null; death_lunar_is_leap: number
  burial_place: string | null; bio: string | null; visibility: string
  created_at?: unknown; updated_at?: unknown; deleted_at?: unknown
}

export interface ViewerCtx { userId: string; isGroupAdmin: boolean; branchIds: ReadonlySet<string> }

/** Danh sách cột SELECT chuẩn (alias bảng `p`) — ngày lấy dạng chuỗi để tránh lệch múi giờ của JS Date. */
export const PERSON_COLUMNS = `p.id, p.family_group_id, p.family_id, p.user_id, p.family_name, p.given_name, p.display_name, p.alias_names,
  p.gender, p.avatar_url, DATE_FORMAT(p.birth_date,'%Y-%m-%d') AS birth_date, p.birth_precision, p.birth_lunar_day, p.birth_lunar_month,
  p.birth_lunar_is_leap, p.is_deceased, DATE_FORMAT(p.death_date,'%Y-%m-%d') AS death_date, p.death_precision, p.death_lunar_day,
  p.death_lunar_month, p.death_lunar_is_leap, p.burial_place, p.bio, p.visibility, p.created_at, p.updated_at, p.deleted_at`

export function isPrivileged(p: Pick<PersonRowDb, 'user_id' | 'family_id'>, v: ViewerCtx): boolean {
  return v.isGroupAdmin || (p.user_id !== null && p.user_id === v.userId) || (p.family_id !== null && v.branchIds.has(p.family_id))
}

function parseAliases(a: unknown): string[] {
  if (Array.isArray(a)) return a.filter((x): x is string => typeof x === 'string')
  if (typeof a === 'string') {
    try { const j: unknown = JSON.parse(a); return Array.isArray(j) ? j.filter((x): x is string => typeof x === 'string') : [] } catch { return [] }
  }
  return []
}

export interface PersonView {
  id: string; family_id: string | null; family_name: string; given_name: string; display_name: string; alias_names: string[]
  gender: string; avatar_url: string | null
  birth_date: string | null; birth_lunar_day: number | null; birth_lunar_month: number | null; birth_lunar_is_leap: boolean
  is_deceased: boolean
  death_date: string | null; death_lunar_day: number | null; death_lunar_month: number | null; death_lunar_is_leap: boolean
  burial_place: string | null; bio: string | null; visibility: string
  has_account: boolean; is_me: boolean; deleted: boolean; redacted: boolean
}

export function redactPerson(p: PersonRowDb, v: ViewerCtx): PersonView {
  const privileged = isPrivileged(p, v)
  const restricted = !privileged && (!p.is_deceased || p.visibility !== 'group')
  const birth = formatPartialDate(p.birth_date, p.birth_precision)
  return {
    id: p.id, family_id: p.family_id, family_name: p.family_name, given_name: p.given_name, display_name: p.display_name,
    alias_names: restricted ? [] : parseAliases(p.alias_names),
    gender: p.gender, avatar_url: p.avatar_url,
    birth_date: restricted && birth ? birth.slice(0, 4) : birth,
    birth_lunar_day: restricted ? null : p.birth_lunar_day, birth_lunar_month: restricted ? null : p.birth_lunar_month,
    birth_lunar_is_leap: !restricted && !!p.birth_lunar_is_leap,
    is_deceased: !!p.is_deceased,
    death_date: formatPartialDate(p.death_date, p.death_precision),
    death_lunar_day: p.death_lunar_day, death_lunar_month: p.death_lunar_month, death_lunar_is_leap: !!p.death_lunar_is_leap,
    burial_place: restricted ? null : p.burial_place,
    bio: restricted ? null : p.bio,
    visibility: p.visibility,
    has_account: p.user_id !== null, is_me: p.user_id !== null && p.user_id === v.userId, deleted: p.deleted_at != null, redacted: restricted,
  }
}
