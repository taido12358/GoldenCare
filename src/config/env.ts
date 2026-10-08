import Config from 'react-native-config';

/**
 * Cấu hình runtime đọc từ biến môi trường (.env qua react-native-config).
 * CHỈ chứa giá trị an toàn cho client — KHÔNG để secret backend ở đây
 * (DB, JWT_SECRET, payment keys... chỉ nằm phía server).
 *
 * Mỗi giá trị có fallback hợp lý cho môi trường dev nếu .env chưa cấu hình.
 */
export const ENV = {
  APP_ENV: Config.APP_ENV ?? 'development',
  APP_VERSION: Config.APP_VERSION ?? '1.0.0',

  API_BASE_URL: Config.API_BASE_URL ?? 'https://api.goldenmemories.vn/v1',
  API_TIMEOUT_MS: Number(Config.API_TIMEOUT_MS ?? 15000),

  SENTRY_DSN: Config.SENTRY_DSN ?? '',

  // Web Client ID (OAuth 2.0) từ Google Cloud Console — PHẢI trùng GOOGLE_CLIENT_ID
  // phía server để server xác minh được idToken. Để trống = ẩn nút đăng nhập Google.
  GOOGLE_WEB_CLIENT_ID: Config.GOOGLE_WEB_CLIENT_ID ?? '',
} as const;

export const isProduction = ENV.APP_ENV === 'production';
export const isDev = ENV.APP_ENV === 'development';
