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
  elder_count: number;
  memory_count: number;
  event_count: number;
}

// Thống kê so sánh nhánh (ADR-0013) — chỉ group_admin xem được (server trả 403 nếu không phải).
export interface GroupStatsTotals {
  family_count: number;
  member_count: number;
  elder_count: number;
  memory_count: number;
  event_count: number;
}

export interface GroupStatsBranch {
  id: string;
  name: string;
  member_count: number;
  elder_count: number;
  memory_count: number;
  event_count: number;
}

export type GroupRole = 'group_admin' | 'group_elder' | 'group_member';

// ── "Ông bà cả họ hôm nay thế nào" (ADR-0012) — cùng shape với GET /families/:fid/members/:uid/today,
// gói theo từng ông bà kèm family_id/family_name (nhánh nào). Xem server/src/services/todaySummary.ts.
export interface MedicationLogSummary {
  id: string;
  medication_id: string;
  scheduled_time: string;
  status: 'pending' | 'taken' | 'skipped' | 'missed';
  taken_at: string | null;
  medication_name: string;
  dosage: string | null;
  photo_url: string | null;
}

export interface ElderTodaySummary {
  family_id: string;
  family_name: string;
  date: string;
  person: {id: string; name: string | null; role: string};
  medications: {
    total: number;
    taken: number;
    missed: number;
    next: (MedicationLogSummary & {is_overdue: boolean}) | null;
    logs: MedicationLogSummary[];
  };
  water: {ml: number; goal_ml: number};
  steps: {steps: number; goal: number} | null;
  events: Array<{
    id: string;
    title: string;
    event_type: string;
    solar_date: string;
    days_until: number;
    lunar_day: number | null;
    lunar_month: number | null;
    is_holiday: boolean;
    category_icon: string | null;
  }>;
  unread_greetings: number | null;
}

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

  // "Ông bà cả họ hôm nay thế nào" (ADR-0012) — gồm TẤT CẢ ông bà người gọi xem được trong dòng họ,
  // kể cả nhánh của chính mình (1 danh sách duy nhất, không chỉ nhánh khác).
  getEldersToday: (groupId: string, date?: string) =>
    apiClient.get<{success: boolean; data: {date: string; elders: ElderTodaySummary[]}}>(
      `/family-groups/${groupId}/elders/today`,
      {params: date ? {date} : undefined},
    ),

  getStats: (groupId: string) =>
    apiClient.get<{
      success: boolean;
      data: {totals: GroupStatsTotals; branches: GroupStatsBranch[]};
    }>(`/family-groups/${groupId}/stats`),

  joinByGroupCode: (invite_code: string) =>
    apiClient.post<{
      success: boolean;
      data: {family: import('./familyService').Family; member_role: string};
    }>('/family-groups/join', {invite_code}),
};
