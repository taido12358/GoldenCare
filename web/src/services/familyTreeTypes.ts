/** Kiểu dữ liệu cây gia phả (GET /family-groups/:gid/tree) — tách riêng, không phụ thuộc axios, để code thuần (bản đồ dòng họ) và unit test dùng chung. */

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
  /** nhiều gốc khi xem toàn dòng họ theo chiều con cháu (người chưa nối với nhau) */
  root_ids?: string[]
  total_persons: number
  persons: TreePerson[]
  parents: TreeParentEdge[]
  unions: TreeUnionEdge[]
  /** người còn họ hàng chưa tải (mở rộng bằng cách gọi lại /tree với root = người đó) */
  expandable: string[]
  truncated: boolean
}
