import apiClient from './apiClient';

// Dòng họ (ADR-0011) — chứa nhiều gia đình nhỏ (Family, xem familyService.ts).
export interface FamilyGroup {
  id: string;
  name: string;
  invite_code: string;
  subscription_plan?: string;
  storage_quota_bytes?: number;
  subscription_owner_id?: string | null;
  created_at: string;
}

export interface GroupFamilySummary {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  member_count: number;
}

export type GroupRole = 'group_admin' | 'group_elder' | 'group_member';

export const familyGroupService = {
  create: (name: string) =>
    apiClient.post<{
      success: boolean;
      data: {group_role: GroupRole; family_group: FamilyGroup};
    }>('/family-groups', {name}),

  getDetail: (groupId: string) =>
    apiClient.get<{
      success: boolean;
      data: {
        family_group: FamilyGroup;
        group_role: GroupRole | null;
        family_count: number;
        member_count: number;
      };
    }>(`/family-groups/${groupId}`),

  // Bắt buộc phân trang (ADR-0011): dòng họ lớn có thể vài trăm người, không load hết 1 lần.
  getFamilies: (groupId: string, page = 1, limit = 20, search?: string) =>
    apiClient.get<{
      success: boolean;
      data: {
        families: GroupFamilySummary[];
        pagination: {page: number; limit: number; total: number};
      };
    }>(`/family-groups/${groupId}/families`, {params: {page, limit, search}}),

  // Chỉ group_admin gọi được (server trả 403 nếu không phải) — tạo 1 nhánh (gia đình nhỏ) mới.
  createFamilyInGroup: (groupId: string, name: string) =>
    apiClient.post<{success: boolean; data: {family: GroupFamilySummary}}>(
      `/family-groups/${groupId}/families`,
      {name},
    ),
};
