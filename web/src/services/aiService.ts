import api from './api'

export interface AiFeatureFlags { photo_suggest: boolean; greeting_draft: boolean; digest: boolean; prescription_scan?: boolean }

export interface AiSettings {
  ai_enabled: boolean
  ai_enabled_at: string | null
  /** Chỉ quản trị gia đình đổi được. */
  can_manage: boolean
  /** Hệ thống đã cấu hình AI (khoá + công tắc tổng) chưa. */
  available: boolean
  features: AiFeatureFlags
}

export const aiService = {
  getSettings: (fid: string) =>
    api.get<{ success: boolean; data: AiSettings }>(`/families/${fid}/ai-settings`),
  setEnabled: (fid: string, ai_enabled: boolean) =>
    api.put<{ success: boolean; data: { ai_enabled: boolean } }>(`/families/${fid}/ai-settings`, { ai_enabled }),
}
