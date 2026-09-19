import api from './api'

// ── Quản trị hệ thống (chỉ user có is_admin) ─────────────────────────────────

export interface AdminOverview {
  users:    { total: number; new_7d: number; active_7d: number; locked: number; admins: number }
  families: { total: number }
  content:  { memories: number; photos: number; greetings: number; events: number; storage_bytes: number }
  visits:   { web_today: number; web_7d: number; web_users_7d: number; app_users_7d: number }
  plans:    { plan: string; n: number }[]
}

export interface AdminSeriesPoint {
  date: string
  new_users: number
  web_visits: number
  app_visits: number
  active_users: number
}

export interface AdminUser {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  role: string | null
  avatar_url: string | null
  is_admin: number
  is_locked: number
  can_view_reports: number
  created_at: string
  last_active_at: string | null
  family_count: number
}

export interface AdminFamily {
  id: string
  name: string
  created_at: string
  member_count: number
  plan: string | null
  storage_used_bytes: number | null
  storage_limit_bytes: number | null
  // Tín hiệu THẬT để biết gia đình có đang trả phí hay không — xem ghi chú ở admin.ts route.
  // `plan` không đủ: plan='free' vừa là trạng thái mặc định (chưa từng trả tiền) vừa là ID nội bộ
  // của gói "Basic" 129.000đ/tháng khi đã thanh toán thật.
  expires_at: string | null
}

export const adminService = {
  getOverview: () =>
    api.get<{ success: boolean; data: AdminOverview }>('/admin/overview'),

  getTimeseries: (days = 14) =>
    api.get<{ success: boolean; data: { days: number; series: AdminSeriesPoint[] } }>(`/admin/timeseries?days=${days}`),

  getUsers: (search = '') =>
    api.get<{ success: boolean; data: { users: AdminUser[]; total: number } }>(
      `/admin/users?search=${encodeURIComponent(search)}`),

  updateUser: (id: string, data: { is_locked?: boolean; is_admin?: boolean; can_view_reports?: boolean }) =>
    api.patch<{ success: boolean; data: { user: AdminUser } }>(`/admin/users/${id}`, data),

  getFamilies: () =>
    api.get<{ success: boolean; data: { families: AdminFamily[] } }>('/admin/families'),
}

/** Ghi 1 lượt truy cập web (gọi 1 lần mỗi phiên trình duyệt, không cần đăng nhập). */
export function trackWebVisit(path: string): void {
  const KEY = 'gm-visit-tracked'
  if (sessionStorage.getItem(KEY)) return
  sessionStorage.setItem(KEY, '1')
  api.post('/track/visit', { platform: 'web', path }).catch(() => { /* thống kê — lỗi thì bỏ qua */ })
}
