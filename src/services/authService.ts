import apiClient from './apiClient';

/** Vai trò người dùng. 'parent' (Bố mẹ) có quyền giống 'grandchild' — chỉ 'elder' bị giới hạn. */
export type UserRole = 'grandchild' | 'parent' | 'elder';

export interface RequestOtpResponse {
  expires_in_seconds: number;
  message: string;
}

export interface VerifyOtpResponse {
  access_token: string;
  refresh_token: string;
  is_new_user: boolean;
  user: {
    id: string;
    phone: string | null;
    name: string | null;
    email?: string | null;
    avatar_url?: string | null;
    birth_date?: string | null;
    role: UserRole | null;
    font_size?: 'normal' | 'large' | 'x-large';
  };
}

export interface ProfileResponse {
  user: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    avatar_url: string | null;
    birth_date: string | null;
    role: UserRole;
    font_size: 'normal' | 'large' | 'x-large';
  };
}

export const authService = {
  requestOtp: (phone: string) =>
    apiClient.post<{success: boolean; data: RequestOtpResponse}>('/auth/otp/request', {phone}),

  verifyOtp: (phone: string, otp_code: string) =>
    apiClient.post<{success: boolean; data: VerifyOtpResponse}>('/auth/otp/verify', {
      phone,
      otp_code,
    }),

  // Đăng nhập bằng OTP qua email (song song SĐT+OTP). Trên mobile chỉ dùng nhập mã,
  // không dùng magic link.
  requestEmailOtp: (email: string) =>
    apiClient.post<{success: boolean; data: RequestOtpResponse}>('/auth/email/request', {
      email,
    }),

  verifyEmailOtp: (email: string, otp_code: string) =>
    apiClient.post<{success: boolean; data: VerifyOtpResponse}>('/auth/email/verify', {
      email,
      otp_code,
    }),

  // Đăng nhập Google: `idToken` lấy từ @react-native-google-signin/google-signin
  // (GoogleSignin.signIn()). Backend xác minh tại POST /auth/google (field `credential`).
  loginWithGoogle: (idToken: string) =>
    apiClient.post<{success: boolean; data: VerifyOtpResponse}>('/auth/google', {
      credential: idToken,
    }),

  updateProfile: (data: {
    name: string;
    role: UserRole;
    font_size: string;
    avatar_url?: string;
    birth_date?: string | null;
  }) => apiClient.put<{success: boolean; data: ProfileResponse}>('/auth/profile', data),

  getMe: () => apiClient.get<{success: boolean; data: ProfileResponse}>('/auth/me'),

  refreshToken: (refresh_token: string) =>
    apiClient.post<{success: boolean; data: {access_token: string}}>('/auth/token/refresh', {
      refresh_token,
    }),

  logout: () => apiClient.post<{success: boolean}>('/auth/logout'),

  // Chia sẻ sức khỏe với gia đình (ADR-0010) / dòng họ (ADR-0012) — chỉ đặt cho CHÍNH MÌNH.
  // scope: 'family' (mặc định, chỉ nhánh mình) hoặc 'group' (cả dòng họ) — không gửi thì server giữ
  // nguyên giá trị hiện tại, chỉ đổi share.
  setHealthSharing: (share: boolean, scope?: 'family' | 'group') =>
    apiClient.put<{
      success: boolean;
      data: {share_health: boolean; health_consent_at: string; health_share_scope: 'family' | 'group'};
    }>('/auth/me/health-sharing', scope ? {share, scope} : {share}),
};
