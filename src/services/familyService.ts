import apiClient from './apiClient';

export interface Family {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  storage_used_bytes: number;
  storage_limit_bytes?: number;
  subscription_plan?: string;
  // ADR-0011 (mô hình gia đình 2 cấp) — dòng họ chứa gia đình nhỏ này.
  family_group_id?: string;
  // Vai trò của người gọi CẤP DÒNG HỌ (không phải cấp gia đình nhỏ) — null nếu chưa từng được gán
  // (vẫn xem được thông tin dòng họ, chỉ không có quyền quản trị, xem familyGroupService.ts).
  group_role?: 'group_admin' | 'group_elder' | 'group_member' | null;
}

export interface FamilyMember {
  id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  role: 'admin' | 'member' | 'elder';
  joined_at: string;
}

export interface MyFamily extends Family {
  my_role: 'admin' | 'member' | 'elder';
}

export const familyService = {
  getMyFamilies: () =>
    apiClient.get<{success: boolean; data: {families: MyFamily[]}}>('/families'),

  create: (name: string) =>
    apiClient.post<{success: boolean; data: {family: Family}}>('/families', {name}),

  getDetail: (familyId: string) =>
    apiClient.get<{success: boolean; data: {family: Family}}>(`/families/${familyId}`),

  getMembers: (familyId: string) =>
    apiClient.get<{success: boolean; data: {members: FamilyMember[]}}>(
      `/families/${familyId}/members`,
    ),

  join: (invite_code: string) =>
    apiClient.post<{success: boolean; data: {family: Family; member_role: string}}>(
      '/families/join',
      {invite_code},
    ),

  updateMemberRole: (familyId: string, memberId: string, role: string) =>
    apiClient.put<{success: boolean}>(`/families/${familyId}/members/${memberId}`, {role}),

  removeMember: (familyId: string, memberId: string) =>
    apiClient.delete<{success: boolean}>(`/families/${familyId}/members/${memberId}`),

  leaveFamily: (familyId: string) =>
    apiClient.delete<{success: boolean; data: {message: string}}>(`/families/${familyId}/members/me`),

  registerPushToken: (familyId: string, token: string, platform: 'android' | 'ios') =>
    apiClient.post<{success: boolean}>(`/families/${familyId}/push-tokens`, {
      token,
      platform,
    }),

  /** Chỉ admin gọi được — nhắc "cháu nào lâu chưa gửi lời chúc/ghé thăm". */
  getEngagementInsight: (familyId: string) =>
    apiClient.get<{success: boolean; data: {members: EngagementMember[]}}>(
      `/families/${familyId}/engagement-insight`,
    ),
};

export interface EngagementMember {
  user_id: string;
  name: string | null;
  avatar_url: string | null;
  days_since_active: number | null;
  days_since_greeting: number | null;
  needs_attention: boolean;
}
