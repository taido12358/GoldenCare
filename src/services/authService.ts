import apiClient from './apiClient';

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
    phone: string;
    name: string | null;
    role: 'grandchild' | 'elder' | null;
  };
}

export interface ProfileResponse {
  user: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    avatar_url: string | null;
    role: 'grandchild' | 'elder';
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

  updateProfile: (data: {
    name: string;
    role: 'grandchild' | 'elder';
    font_size: string;
    avatar_url?: string;
  }) => apiClient.put<{success: boolean; data: ProfileResponse}>('/auth/profile', data),

  getMe: () => apiClient.get<{success: boolean; data: ProfileResponse}>('/auth/me'),

  refreshToken: (refresh_token: string) =>
    apiClient.post<{success: boolean; data: {access_token: string}}>('/auth/token/refresh', {
      refresh_token,
    }),

  logout: () => apiClient.post<{success: boolean}>('/auth/logout'),
};
