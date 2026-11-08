import { adminApi } from './adminApi'

export interface AdminOverview {
  users:    { total: number; new_7d: number; active_7d: number; locked: number }
  families: { total: number }
  content:  { memories: number; photos: number; audio: number; greetings: number; events: number; storage_bytes: number }
  health:   { records: number; bmi: number; medications: number; medication_logs: number }
  visits:   { web_today: number; web_7d: number; web_users_7d: number; app_users_7d: number;
              total_18d: number; anon_pct: number; bounce_rate: number }
  plans:    { plan: string; n: number }[]
  /** Số tài khoản demo (id `dd000000-…`) và số người dùng thật; `users.total` đã gồm cả hai. */
  demo?:    { users: number; real_users: number; included: boolean }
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
  /** 1 = tài khoản DEMO (id bắt đầu `dd000000-`) — không phải người dùng thật. */
  is_demo: number
}

export interface AdminUserQuery {
  search?: string; limit?: number; offset?: number
  kind?: '' | 'real' | 'demo'
  role?: '' | 'grandchild' | 'parent' | 'elder'
  locked?: '' | '0' | '1'
  plan?: '' | 'free' | 'basic' | 'premium' | 'family_plus'
  active?: '' | '7d'
  sort?: 'created_at' | 'last_active' | 'name' | 'family_count' | 'role'
  order?: 'asc' | 'desc'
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

export interface AdminUserDetail {
  user: {
    id: string; name: string | null; phone: string | null; email: string | null
    role: string | null; avatar_url: string | null; is_locked: number
    created_at: string; last_active_at: string | null; font_size: string | null
  }
  counts: {
    memories: number; photos: number; greetings: number; events: number
    health_records: number; bmi_records: number
  }
  families: { id: string; name: string; role: string; plan: string | null; joined_at: string }[]
  recent_visits: { platform: string; kind: string; path: string | null; at: string }[]
}

export interface AdminTransaction {
  id: string
  family_id: string
  family_name: string | null
  plan: string
  amount_vnd: number
  payment_method: string | null
  status: 'pending' | 'success' | 'failed'
  gateway_tx_id: string | null
  created_at: string
  completed_at: string | null
}

export interface AdminTransactionStats {
  transactions: AdminTransaction[]
  pagination: { page: number; limit: number; total: number }
  summary: { total_revenue: number; success: number; pending: number; failed: number; total: number }
  revenue_by_plan: { plan: string; n: number; revenue: number }[]
  status_breakdown: { status: string; n: number }[]
  monthly_revenue: { month: string; n: number; revenue: number }[]
}

export interface AdminLoginResult { access_token: string; expires_in: number; admin: { email: string; role: 'admin' | 'viewer' } }

export interface AdminPartnerRequest {
  id: string
  full_name: string
  email: string
  phone: string
  org_name: string
  message: string
  status: 'new' | 'contacted' | 'closed'
  note: string | null
  created_at: string
}

export interface AdminGreetingStats {
  total: number
  today: number
  last_7d: number
  last_30d: number
  total_views: number
  cards_viewed: number
  anon_cards: number
  logged_in_cards: number
  avg_views: number
  templates: { template: string; n: number }[]
  occasions: { occasion: string; n: number }[]
  top_senders: { sender_id: string; sender_name: string; n: number; total_views: number }[]
  series: { date: string; created: number; views: number }[]
}

type Res<T> = { success: boolean; data: T }

export const adminService = {
  login: (email: string, password: string) =>
    adminApi.post<Res<AdminLoginResult>>('/admin/auth/login', { email, password }),
  me: () => adminApi.get<Res<{ admin: { email: string; role: 'admin' | 'viewer' } }>>('/admin/auth/me'),
  getOverview: () => adminApi.get<Res<AdminOverview>>('/admin/overview'),
  getTimeseries: (days = 14) => adminApi.get<Res<{ days: number; series: AdminSeriesPoint[] }>>(`/admin/timeseries?days=${days}`),
  getUsers: (q: AdminUserQuery = {}) =>
    adminApi.get<Res<{ users: AdminUser[]; total: number; demo_total: number }>>('/admin/users', {
      // Bỏ tham số rỗng — server coi giá trị lạ là "không lọc", nhưng gọn URL hơn.
      params: Object.fromEntries(Object.entries({ ...q, offset: q.offset ?? 0 }).filter(([, v]) => v !== '' && v !== undefined)),
    }),
  getUserDetail: (id: string) =>
    adminApi.get<Res<AdminUserDetail>>(`/admin/users/${id}`),
  /** Chỉ hỗ trợ khoá/mở khoá — việc cấp/thu quyền admin đã bị gỡ (admin là tài khoản cố định). */
  setLocked: (id: string, isLocked: boolean) =>
    adminApi.patch<Res<{ user: AdminUser }>>(`/admin/users/${id}`, { is_locked: isLocked }),
  getFamilies: () => adminApi.get<Res<{ families: AdminFamily[] }>>('/admin/families'),
  getGreetingStats: () => adminApi.get<Res<AdminGreetingStats>>('/admin/greeting-cards'),
  getPartnerRequests: (page = 1, status = '') =>
    adminApi.get<Res<{ requests: AdminPartnerRequest[]; pagination: { page: number; limit: number; total: number } }>>(`/admin/partner-requests`, { params: { page, ...(status ? { status } : {}) } }),
  updatePartnerRequest: (id: string, status: AdminPartnerRequest['status'], note?: string) =>
    adminApi.patch<Res<{ request: AdminPartnerRequest }>>(`/admin/partner-requests/${id}`, { status, note }),
  getTransactions: (page = 1, status = '', plan = '') =>
    adminApi.get<Res<AdminTransactionStats>>('/admin/transactions', {
      params: { page, ...(status ? { status } : {}), ...(plan ? { plan } : {}) },
    }),
}
