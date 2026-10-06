import api from './api'

/** Cây dòng họ (ADR-0016). Tất cả route nằm dưới /family-groups/:gid và chỉ hoạt động khi cờ `family_tree` bật. */

/** Người trên cây như server trả (đã che dữ liệu người đang sống theo quyền người xem). */
export interface TreePerson {
  id: string
  family_id: string | null
  family_name: string
  given_name: string
  display_name: string
  alias_names: string[]
  gender: 'male' | 'female' | 'unknown' | string
  avatar_url: string | null
  /** 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | null */
  birth_date: string | null
  birth_lunar_day: number | null
  birth_lunar_month: number | null
  birth_lunar_is_leap: boolean
  is_deceased: boolean
  death_date: string | null
  death_lunar_day: number | null
  death_lunar_month: number | null
  death_lunar_is_leap: boolean
  burial_place: string | null
  bio: string | null
  visibility: string
  has_account: boolean
  is_me: boolean
  deleted: boolean
  /** true = một số trường đã bị ẩn với người xem này */
  redacted: boolean
  /** đời tuyệt đối (0 = đời đầu của dòng họ) — chỉ có trong /tree */
  generation?: number
  can_edit?: boolean
}

export interface TreeParentEdge { child_id: string; parent_id: string; kind: 'biological' | 'adopted' | 'step' | string }
export interface TreeUnionEdge { id: string; person_a_id: string; person_b_id: string; kind: string; started_at: string | null; ended_at: string | null; end_reason: string | null }

export interface TreeData {
  root_id: string | null
  total_persons: number
  persons: TreePerson[]
  parents: TreeParentEdge[]
  unions: TreeUnionEdge[]
  /** người còn họ hàng chưa tải (mở rộng bằng cách gọi lại /tree với root = người đó) */
  expandable: string[]
  truncated: boolean
}

export type TreeDirection = 'descendants' | 'ancestors' | 'both'

export interface KinshipResult {
  status: 'ok' | 'self' | 'insufficient' | 'unrelated'
  term: string | null
  side: 'noi' | 'ngoai' | 'thong_gia' | null
  relation: string
  degree: number
  explanation: string
  missing: string[]
}
export interface RelationTo {
  a: { id: string; display_name: string }
  b: { id: string; display_name: string }
  order: 'rank' | 'age'
  a_calls_b: KinshipResult
  b_calls_a: KinshipResult
}

export interface MyTreePerson { person_id: string | null; display_name: string | null; pending_claims: string[] }

const base = (gid: string): string => `/family-groups/${gid}`

export const familyTreeService = {
  getTree: (gid: string, params: { root?: string; direction?: TreeDirection; depth?: number } = {}) =>
    api.get<{ success: boolean; data: TreeData }>(`${base(gid)}/tree`, { params }),

  searchPersons: (gid: string, search: string, limit = 8) =>
    api.get<{ success: boolean; data: { persons: TreePerson[]; total: number } }>(`${base(gid)}/persons`, { params: { search, limit } }),

  getPerson: (gid: string, pid: string) =>
    api.get<{ success: boolean; data: TreePerson }>(`${base(gid)}/persons/${pid}`),

  getMyPerson: (gid: string) =>
    api.get<{ success: boolean; data: MyTreePerson }>(`${base(gid)}/me/person`),

  relationTo: (gid: string, pid: string, otherId: string, order?: 'rank' | 'age') =>
    api.get<{ success: boolean; data: RelationTo }>(`${base(gid)}/persons/${pid}/relation-to/${otherId}`, { params: { order } }),

  /** Chỉ group_admin: tạo nút cho thành viên chưa có nút. */
  bootstrap: (gid: string) =>
    api.post<{ success: boolean; data: { created: number; candidates: number; skipped: number; linked_total: number } }>(`${base(gid)}/persons/bootstrap`),
}

/** Gộp dữ liệu cây mới tải (mở rộng nhánh) vào dữ liệu hiện có — không trùng người/cạnh. */
export function mergeTree(a: TreeData, b: TreeData): TreeData {
  const persons = new Map(a.persons.map(p => [p.id, p] as const))
  for (const p of b.persons) persons.set(p.id, p)
  const pk = (e: TreeParentEdge): string => `${e.child_id}|${e.parent_id}`
  const parents = new Map(a.parents.map(e => [pk(e), e] as const))
  for (const e of b.parents) parents.set(pk(e), e)
  const unions = new Map(a.unions.map(u => [u.id, u] as const))
  for (const u of b.unions) unions.set(u.id, u)
  return {
    root_id: a.root_id ?? b.root_id,
    total_persons: Math.max(a.total_persons, b.total_persons),
    persons: [...persons.values()], parents: [...parents.values()], unions: [...unions.values()],
    expandable: [...new Set([...a.expandable, ...b.expandable])],
    truncated: a.truncated || b.truncated,
  }
}

/** Năm hiển thị từ ngày không đầy đủ. */
export const yearOf = (d: string | null | undefined): string | null => (d ? d.slice(0, 4) : null)

/** "1950 – 2005", "sinh 1950", "mất 2005"… (dùng chữ, không chỉ màu/biểu tượng). */
export function lifeSpan(p: Pick<TreePerson, 'birth_date' | 'death_date' | 'is_deceased'>): string {
  const b = yearOf(p.birth_date); const d = yearOf(p.death_date)
  if (b && d) return `${b} – ${d}`
  if (b && p.is_deceased) return `${b} – ?`
  if (b) return `sinh ${b}`
  if (d) return `mất ${d}`
  return p.is_deceased ? 'đã mất' : ''
}
