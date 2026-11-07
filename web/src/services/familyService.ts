import api from './api'

export interface Family {
  id: string; name: string; invite_code: string; created_by: string; storage_used_bytes: number; storage_limit_bytes?: number; subscription_plan?: string
  /** Dòng họ chứa gia đình nhỏ này (ADR-0011) — luôn có từ migration 026. */
  family_group_id?: string
  /** Vai trò cấp dòng họ của người gọi — null nếu chưa từng được gán (vẫn xem được, không quản trị được). */
  group_role?: 'group_admin' | 'group_elder' | 'group_member' | null
}
export interface FamilyMember { id: string; user_id: string; name: string; avatar_url: string | null; role: 'admin' | 'member' | 'elder'; joined_at: string; is_managed?: number; contact_phone?: string | null; phone?: string | null; last_active_at?: string | null; share_health?: boolean }

/** Link ghép ông bà (token nằm ở #fragment, chỉ hiện đúng 1 lần lúc tạo). */
export interface PairingLink { url: string; expires_at: string }
export interface MyFamily extends Family { my_role: 'admin' | 'member' | 'elder' }

export const familyService = {
  getMyFamilies: () => api.get<{ success: boolean; data: { families: MyFamily[] } }>('/families'),
  create: (name: string) => api.post<{ success: boolean; data: { family: Family } }>('/families', { name }),
  getDetail: (id: string) => api.get<{ success: boolean; data: { family: Family } }>(`/families/${id}`),
  getMembers: (id: string) => api.get<{ success: boolean; data: { members: FamilyMember[] } }>(`/families/${id}/members`),
  lookup: (code: string) => api.get<{ success: boolean; data: { type: 'family' | 'group'; name: string; member_count: number } }>(`/families/lookup?code=${encodeURIComponent(code)}`),
  join: (invite_code: string) => api.post<{ success: boolean; data: { family: Family; member_role: string } }>('/families/join', { invite_code }),
  leaveFamily: (fid: string) => api.delete<{ success: boolean; data: { message: string } }>(`/families/${fid}/members/me`),
  updateMemberRole: (fid: string, mid: string, role: string) => api.put<{ success: boolean }>(`/families/${fid}/members/${mid}`, { role }),
  removeMember: (fid: string, mid: string) => api.delete<{ success: boolean }>(`/families/${fid}/members/${mid}`),
  regenerateInviteCode: (fid: string) => api.post<{ success: boolean; data: { invite_code: string } }>(`/families/${fid}/invite-code/regenerate`),

  /** Admin tạo hộ tài khoản ông bà (không cần email/SĐT) + link/QR ghép lần đầu. */
  createElder: (fid: string, body: { name: string; contact_phone?: string }) =>
    api.post<{ success: boolean; data: { elder: { id: string; member_id: string; name: string; contact_phone: string | null }; pairing: PairingLink } }>(`/families/${fid}/elders`, body),
  /** Cấp lại link (thu hồi link cũ); revoke_sessions=true đăng xuất ông bà khỏi máy cũ. */
  reissueElderPairing: (fid: string, uid: string, revoke_sessions: boolean) =>
    api.post<{ success: boolean; data: { pairing: PairingLink } }>(`/families/${fid}/elders/${uid}/pairing`, { revoke_sessions }),

  /** Chỉ admin gọi được — nhắc "cháu nào lâu chưa gửi lời chúc/ghé thăm". */
  getEngagementInsight: (fid: string) =>
    api.get<{ success: boolean; data: { members: EngagementMember[] } }>(`/families/${fid}/engagement-insight`),

  /** Family Dashboard — trạng thái ông bà (sức khỏe, thời gian hoạt động, thuốc hôm nay, sự kiện 7 ngày tới). */
  getDashboard: (fid: string) =>
    api.get<{ success: boolean; data: FamilyDashboard }>(`/families/${fid}/dashboard`),
}

export interface EngagementMember {
  user_id: string
  name: string | null
  avatar_url: string | null
  days_since_active: number | null
  days_since_greeting: number | null
  needs_attention: boolean
}

export interface FamilyDashboard {
  elder: { user_id: string; name: string; last_active_at: string | null; health_status: 'healthy'|'tired'|'call_me'|null; health_status_at: string | null } | null
  medication_today: { total: number; taken: number; pending: number; missed?: number }
  upcoming_event: { title: string; solar_date: string; days_until: number } | null
}
