import api from './api'

export interface User {
  id: string; name: string | null; phone: string | null
  email?: string | null; avatar_url?: string | null
  birth_date?: string | null
  role: 'grandchild' | 'elder' | null
  font_size: 'normal' | 'large' | 'x-large'
  /** Quản trị hệ thống (khác admin của 1 gia đình) — thấy trang /admin, có mọi quyền thao tác */
  is_admin?: boolean
  /** Chỉ xem báo cáo/thống kê hệ thống — thấy trang /admin nhưng KHÔNG khoá tài khoản/cấp quyền */
  can_view_reports?: boolean
}

/** Cờ tính năng đăng nhập công khai từ server (GET /auth/config). */
export interface AuthConfig {
  sms_login_enabled: boolean
  email_login_enabled: boolean
  google_login_enabled: boolean
  payments_enabled: boolean
}

export const authService = {
  getConfig: () => api.get<{ success: boolean; data: AuthConfig }>('/auth/config'),

  requestOtp: (phone: string) =>
    api.post<{ success: boolean; data: { expires_in_seconds: number; message: string } }>('/auth/otp/request', { phone }),

  verifyOtp: (phone: string, otp_code: string) =>
    api.post<{ success: boolean; data: { access_token: string; refresh_token: string; is_new_user: boolean; user: User } }>(
      '/auth/otp/verify', { phone, otp_code },
    ),

  /** Đăng nhập Google — `credential` là ID token JWT lấy từ nút Google Identity Services. */
  loginWithGoogle: (credential: string) =>
    api.post<{ success: boolean; data: { access_token: string; refresh_token: string; is_new_user: boolean; user: User } }>(
      '/auth/google', { credential },
    ),

  /** Gửi mã OTP + link xác nhận tới email. */
  requestEmailOtp: (email: string) =>
    api.post<{ success: boolean; data: { expires_in_seconds: number; message: string } }>('/auth/email/request', { email }),

  /** Xác thực email bằng mã OTP người dùng nhập. */
  verifyEmailOtp: (email: string, otp_code: string) =>
    api.post<{ success: boolean; data: { access_token: string; refresh_token: string; is_new_user: boolean; user: User } }>(
      '/auth/email/verify', { email, otp_code },
    ),

  /** Xác thực email bằng token trong magic link (không cần nhập mã). */
  verifyEmailLink: (token: string) =>
    api.post<{ success: boolean; data: { access_token: string; refresh_token: string; is_new_user: boolean; user: User } }>(
      '/auth/email/verify-link', { token },
    ),

  updateProfile: (data: { name: string; role: 'grandchild' | 'elder'; font_size: string; avatar_url?: string; birth_date?: string | null }) =>
    api.put<{ success: boolean; data: { user: User } }>('/auth/profile', data),

  /** Xoá (ẩn danh) tài khoản của chính mình — server yêu cầu xác nhận 'DELETE'. */
  deleteAccount: () => api.delete<{ success: boolean }>('/auth/me', { data: { confirm: 'DELETE' } }),

  getMe: () => api.get<{ success: boolean; data: { user: User } }>('/auth/me'),

  logout: () => api.post<{ success: boolean }>('/auth/logout'),
}
