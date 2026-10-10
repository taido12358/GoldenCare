import { adminApi } from './adminApi'

export interface AdminOverview {
  users:    { total: number; new_7d: number; active_7d: number; locked: number }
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
  is_locked: number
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
  // Tín hiệu THẬT để biết gia đình có đang trả phí hay không: `plan` không đủ vì plan='free' vừa là
  // mặc định (chưa từng trả tiền) vừa là ID nội bộ của gói Basic đã thanh toán — xem admin.ts (server).
  expires_at: string | null
}

export interface AdminLoginResult { access_token: string; expires_in: number; admin: { email: string; role: 'admin' | 'viewer' } }

type Res<T> = { success: boolean; data: T }

export const adminService = {
  login: (email: string, password: string) =>
    adminApi.post<Res<AdminLoginResult>>('/admin/auth/login', { email, password }),
  me: () => adminApi.get<Res<{ admin: { email: string; role: 'admin' | 'viewer' } }>>('/admin/auth/me'),
  getOverview: () => adminApi.get<Res<AdminOverview>>('/admin/overview'),
  getTimeseries: (days = 14) => adminApi.get<Res<{ days: number; series: AdminSeriesPoint[] }>>(`/admin/timeseries?days=${days}`),
  getUsers: (search = '', limit = 20, offset = 0) =>
    adminApi.get<Res<{ users: AdminUser[]; total: number }>>(`/admin/users?search=${encodeURIComponent(search)}&limit=${limit}&offset=${offset}`),
  /** Chỉ hỗ trợ khoá/mở khoá — việc cấp/thu quyền admin đã bị gỡ (admin là tài khoản cố định). */
  setLocked: (id: string, isLocked: boolean) =>
    adminApi.patch<Res<{ user: AdminUser }>>(`/admin/users/${id}`, { is_locked: isLocked }),
  getFamilies: () => adminApi.get<Res<{ families: AdminFamily[] }>>('/admin/families'),
}
