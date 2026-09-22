import api from './api'

/** Dòng họ (ADR-0011) — chứa nhiều gia đình nhỏ (Family). Billing đặt ở cấp này. */
export interface FamilyGroup {
  id: string
  name: string
  invite_code: string
  subscription_plan: 'free' | 'premium' | 'family_plus'
  storage_quota_bytes: number
  subscription_owner_id: string | null
  created_at: string
}

export type GroupRole = 'group_admin' | 'group_elder' | 'group_member'

/** Gia đình nhỏ (nhánh) như trả về bởi GET /family-groups/:gid/families — nhẹ hơn Family đầy đủ. */
export interface FamilyBranch {
  id: string
  name: string
  invite_code: string
  created_by: string
  created_at: string
  member_count: number
}

export interface Pagination { page: number; limit: number; total: number }

export const familyGroupService = {
  create: (name: string) =>
    api.post<{ success: boolean; data: { group_role: 'group_admin'; family_group: FamilyGroup } }>('/family-groups', { name }),

  getDetail: (gid: string) =>
    api.get<{ success: boolean; data: { family_group: FamilyGroup; group_role: GroupRole | null; family_count: number; member_count: number } }>(`/family-groups/${gid}`),

  getFamilies: (gid: string, page = 1, limit = 20, search?: string) =>
    api.get<{ success: boolean; data: { families: FamilyBranch[]; pagination: Pagination } }>(
      `/family-groups/${gid}/families`, { params: { page, limit, search: search || undefined } }),

  createFamily: (gid: string, name: string) =>
    api.post<{ success: boolean; data: { family: { id: string; name: string; invite_code: string } } }>(`/family-groups/${gid}/families`, { name }),
}
