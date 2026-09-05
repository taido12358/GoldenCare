import api from './api'

export interface Family { id: string; name: string; invite_code: string; created_by: string; storage_used_bytes: number; storage_limit_bytes?: number; subscription_plan?: string }
export interface FamilyMember { id: string; user_id: string; name: string; avatar_url: string | null; role: 'admin' | 'member' | 'elder'; joined_at: string }
export interface MyFamily extends Family { my_role: 'admin' | 'member' | 'elder' }

export const familyService = {
  getMyFamilies: () => api.get<{ success: boolean; data: { families: MyFamily[] } }>('/families'),
  create: (name: string) => api.post<{ success: boolean; data: { family: Family } }>('/families', { name }),
  getDetail: (id: string) => api.get<{ success: boolean; data: { family: Family } }>(`/families/${id}`),
  getMembers: (id: string) => api.get<{ success: boolean; data: { members: FamilyMember[] } }>(`/families/${id}/members`),
  join: (invite_code: string) => api.post<{ success: boolean; data: { family: Family; member_role: string } }>('/families/join', { invite_code }),
  updateMemberRole: (fid: string, mid: string, role: string) => api.put<{ success: boolean }>(`/families/${fid}/members/${mid}`, { role }),
  removeMember: (fid: string, mid: string) => api.delete<{ success: boolean }>(`/families/${fid}/members/${mid}`),
  regenerateInviteCode: (fid: string) => api.post<{ success: boolean; data: { invite_code: string } }>(`/families/${fid}/invite-code/regenerate`),

  /** Chỉ admin gọi được — nhắc "cháu nào lâu chưa gửi lời chúc/ghé thăm". */
  getEngagementInsight: (fid: string) =>
    api.get<{ success: boolean; data: { members: EngagementMember[] } }>(`/families/${fid}/engagement-insight`),
}

export interface EngagementMember {
  user_id: string
  name: string | null
  avatar_url: string | null
  days_since_active: number | null
  days_since_greeting: number | null
  needs_attention: boolean
}
