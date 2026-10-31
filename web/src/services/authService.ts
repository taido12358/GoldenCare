import api from './api'

/** Vai trò người dùng. 'parent' (Bố mẹ) có quyền giống 'grandchild' — chỉ 'elder' bị giới hạn. */
export type UserRole = 'grandchild' | 'parent' | 'elder'

export interface User {
  id: string; name: string | null; phone: string | null
  email?: string | null; avatar_url?: string | null
  birth_date?: string | null
  role: UserRole | null
  font_size: 'normal' | 'large' | 'x-large' | 'xx-large'
  /** Tài khoản ông bà do con cháu tạo hộ (ghép QR) — ADR-0010 */
  is_managed?: boolean
  /** Cho gia đình xem thông tin sức khỏe (thuốc, nước, lần mở cuối). health_consent_at=null: chưa được hỏi. */
  share_health?: boolean
  health_consent_at?: string | null
  /** Phạm vi chia sẻ (ADR-0012): 'family' (mặc định, chỉ nhánh mình) hoặc 'group' (cả dòng họ). */
  health_share_scope?: 'family' | 'group'
  /** Snapshot chỉ số BMI mới nhất — cập nhật mỗi lần tính BMI. */
  weight_kg?: number | null
  height_cm?: number | null
  bmi?: number | null
  bmi_category?: string | null
  tdee_kcal?: number | null
  bmi_updated_at?: string | null
  gender?: 'male' | 'female' | null
  /** Ảnh header (ảnh bìa) của riêng người dùng: ảnh có sẵn / xoay theo ảnh kỷ niệm / một ảnh đã chọn. */
  header_mode?: 'default' | 'memories' | 'custom'
  header_preset?: string | null
  header_photo_url?: string | null
}

/** Cờ tính năng đăng nhập công khai từ server (GET /auth/config). */
export interface AuthConfig {
  sms_login_enabled: boolean
  email_login_enabled: boolean
  google_login_enabled: boolean
  payments_enabled: boolean
  /** Tính năng AI hệ thống đã bật (ẩn/hiện nút AI). */
  ai?: { photo_suggest: boolean; greeting_draft: boolean; digest: boolean; prescription_scan?: boolean }
  /** Cây dòng họ (ADR-0016) đã mở cho môi trường này. */
  family_tree?: boolean
  /** true = thử nghiệm có kiểm soát: chỉ một số dòng họ được mở (dòng họ khác nhận 404). */
  family_tree_beta?: boolean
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

  /** Ông bà mở link/QR do con cháu tạo: đổi token 1 lần lấy phiên đăng nhập (không cần email/mật khẩu). */
  redeemPairing: (token: string) =>
    api.post<{ success: boolean; data: { access_token: string; refresh_token: string; is_new_user: boolean; user: User } }>(
      '/auth/pair/redeem', { token },
    ),

  /** Tự bật/tắt chia sẻ thông tin sức khỏe với gia đình (ghi lại thời điểm đồng ý). `scope` (ADR-0012):
   * 'family' (chỉ nhánh mình) hoặc 'group' (cả dòng họ) — không truyền thì giữ nguyên giá trị hiện tại. */
  setHealthSharing: (share: boolean, scope?: 'family' | 'group') =>
    api.put<{ success: boolean; data: { share_health: boolean; health_consent_at: string; health_share_scope: 'family' | 'group' } }>(
      '/auth/me/health-sharing', scope ? { share, scope } : { share },
    ),

  updateProfile: (data: { name?: string; role?: UserRole; font_size?: string; avatar_url?: string; birth_date?: string | null; header_mode?: 'default' | 'memories' | 'custom'; header_preset?: string | null; header_photo_url?: string | null }) =>
    api.put<{ success: boolean; data: { user: User } }>('/auth/profile', data),

  /** Xoá (ẩn danh) tài khoản của chính mình — server yêu cầu xác nhận 'DELETE'. */
  deleteAccount: () => api.delete<{ success: boolean }>('/auth/me', { data: { confirm: 'DELETE' } }),

  getMe: () => api.get<{ success: boolean; data: { user: User } }>('/auth/me'),

  logout: () => api.post<{ success: boolean }>('/auth/logout'),
}
