import api from './api'
import type { Family } from './familyService'

/**
 * Dòng họ (ADR-0011) — chứa nhiều gia đình nhỏ (Family). Billing đặt ở cấp này.
 * subscription_plan/storage_quota_bytes/subscription_owner_id là optional (không phải luôn có) vì
 * server tự bỏ 3 field này khỏi response khi người gọi là elder (hideGroupBillingIfElder, rule bất
 * biến #2) — bug thật từng crash FamilyGroupPage.tsx do interface cũ khai required, tsc không bắt
 * được. Giữ optional để tsc tự chặn code mới lỡ truy cập không kiểm tra undefined.
 */
export interface FamilyGroup {
  id: string
  name: string
  invite_code: string
  subscription_plan?: 'free' | 'premium' | 'family_plus'
  storage_quota_bytes?: number
  subscription_owner_id?: string | null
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
  elder_count: number
  memory_count: number
  event_count: number
}

export interface Pagination { page: number; limit: number; total: number }

export interface GroupStatsTotals {
  family_count: number
  member_count: number
  elder_count: number
  memory_count: number
  event_count: number
}

export interface GroupStatsBranch {
  id: string
  name: string
  member_count: number
  elder_count: number
  memory_count: number
  event_count: number
}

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

  getStats: (gid: string) =>
    api.get<{ success: boolean; data: { totals: GroupStatsTotals; branches: GroupStatsBranch[] } }>(`/family-groups/${gid}/stats`),

  joinByGroupCode: (invite_code: string) =>
    api.post<{ success: boolean; data: { family: Family; member_role: string } }>('/family-groups/join', { invite_code }),
}
