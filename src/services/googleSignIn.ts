import {GoogleSignin} from '@react-native-google-signin/google-signin';
import {ENV} from '../config/env';

/**
 * Đăng nhập Google trên app (native), song song với web (Google Identity Services).
 * Luồng: GoogleSignin.signIn() → lấy idToken → gửi lên POST /auth/google (field
 * `credential`) — server xác minh bằng đúng GOOGLE_CLIENT_ID nên webClientId ở đây
 * PHẢI là Web Client ID trùng với server, không phải Android Client ID.
 */

export const isGoogleSignInAvailable = ENV.GOOGLE_WEB_CLIENT_ID.length > 0;

let configured = false;

function ensureConfigured(): void {
  if (configured) {
    return;
  }
  GoogleSignin.configure({webClientId: ENV.GOOGLE_WEB_CLIENT_ID});
  configured = true;
}

/**
 * Mở hộp thoại chọn tài khoản Google và trả về idToken.
 * Trả về null khi người dùng tự huỷ (không coi là lỗi).
 */
export async function signInWithGoogle(): Promise<string | null> {
  if (!isGoogleSignInAvailable) {
    throw new Error(
      'Chưa cấu hình GOOGLE_WEB_CLIENT_ID trong .env — xem hướng dẫn trong .env.example',
    );
  }
  ensureConfigured();

  await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});

  // Đăng xuất phiên Google cũ trước để luôn hiện hộp thoại chọn tài khoản
  // (tránh tự đăng nhập lại tài khoản trước đó khi người dùng muốn đổi).
  await GoogleSignin.signOut().catch(() => undefined);

  const result = await GoogleSignin.signIn();
  if (result.type === 'cancelled') {
    return null;
  }

  const idToken = result.data?.idToken;
  if (!idToken) {
    throw new Error('Google không trả về idToken. Kiểm tra lại webClientId.');
  }
  return idToken;
}
