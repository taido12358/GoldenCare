# Đăng nhập Google cho app di động (React Native)

> Backend (`POST /v1/auth/google`) và `authService.loginWithGoogle(idToken)` **đã sẵn sàng**.
> Phần còn lại cần **cấu hình native + cài thư viện** — KHÔNG build/test được trong môi trường
> chat nên phải làm & kiểm trên máy có Android SDK / Xcode của bạn.

Cùng `GOOGLE_CLIENT_ID` với web (một OAuth Client trên Google Cloud Console).

---

## 1. Cài thư viện

```bash
# ở thư mục root app (GoldenCareApp)
npm install @react-native-google-signin/google-signin
cd ios && pod install && cd ..   # chỉ macOS/iOS
```

## 2. Tạo OAuth Client ID trên Google Cloud Console

Cần **3 loại** client trong cùng 1 project (https://console.cloud.google.com/apis/credentials):
- **Web application** → lấy `webClientId` (DÙNG trong app + chính là `GOOGLE_CLIENT_ID` của server).
- **Android** → điền package name (`com.goldencareapp` — xem `android/app/build.gradle` `applicationId`) + **SHA-1**:
  ```bash
  cd android && ./gradlew signingReport   # copy SHA-1 của variant debug (và release khi phát hành)
  ```
- **iOS** → điền Bundle ID (xem Xcode). Lấy `iOS URL scheme` (reversed client id) để thêm vào Info.plist.

## 3. Cấu hình native

**Android** — thường tự động sau khi cài. Nếu cần, đảm bảo `android/build.gradle` có Google Maven
(mặc định RN 0.76 đã có). Không cần `google-services.json` nếu chỉ dùng ID token (không dùng Firebase).

**iOS** — thêm URL scheme vào `ios/GoldenCareApp/Info.plist`:
```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>com.googleusercontent.apps.XXXX-YYYY</string> <!-- reversed iOS client id -->
    </array>
  </dict>
</array>
```

## 4. Tạo component nút — `src/screens/onboarding/GoogleSignInButton.tsx`

```tsx
import React, {useState} from 'react';
import {TouchableOpacity, Text, StyleSheet, Alert} from 'react-native';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {useNavigation} from '@react-navigation/native';
import type {
  AuthScreenNavigationProp,
  RootScreenNavigationProp,
} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {authService} from '../../services/authService';
import {useAuthStore} from '../../store/useAuthStore';
import {loadMyFamily} from '../../store/loadFamily';

// Cấu hình 1 lần. webClientId PHẢI trùng GOOGLE_CLIENT_ID của server.
GoogleSignin.configure({
  webClientId: 'DÁN_WEB_CLIENT_ID.apps.googleusercontent.com',
});

export default function GoogleSignInButton() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const {login} = useAuthStore();
  const [loading, setLoading] = useState(false);

  const onPress = async () => {
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices();
      const info = await GoogleSignin.signIn();
      // Tuỳ version thư viện: idToken nằm ở info.data?.idToken (v13+) hoặc info.idToken.
      const idToken =
        (info as {data?: {idToken?: string}}).data?.idToken ??
        (info as {idToken?: string}).idToken;
      if (!idToken) {
        throw new Error('Không lấy được idToken');
      }
      const res = await authService.loginWithGoogle(idToken);
      const data = res.data.data;
      login(
        {
          id: data.user.id,
          phone: data.user.phone,
          name: data.user.name,
          email: data.user.email ?? null,
          avatar_url: data.user.avatar_url ?? null,
          birth_date: data.user.birth_date ?? null,
          role: data.user.role,
          font_size: data.user.role === 'elder' ? 'x-large' : 'normal',
        },
        data.access_token,
        data.refresh_token,
      );
      if (data.is_new_user) {
        navigation.reset({index: 0, routes: [{name: 'RoleSelection'}]});
      } else {
        const hasFamily = await loadMyFamily();
        const parent = navigation.getParent<RootScreenNavigationProp>();
        if (hasFamily && parent) {
          parent.reset({index: 0, routes: [{name: 'Main'}]});
        } else {
          navigation.reset({index: 0, routes: [{name: 'RoleSelection'}]});
        }
      }
    } catch (e: unknown) {
      const err = e as {code?: string};
      if (err?.code === statusCodes.SIGN_IN_CANCELLED) {
        return; // người dùng tự huỷ — không báo lỗi
      }
      Alert.alert('Lỗi', 'Đăng nhập Google thất bại. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableOpacity
      style={styles.btn}
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.7}>
      <Text style={styles.txt}>
        {loading ? 'Đang đăng nhập...' : 'Đăng nhập với Google'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: Spacing.md,
  },
  txt: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
});
```

## 5. Gắn nút vào `PhoneInputScreen.tsx`

Thêm import + đặt `<GoogleSignInButton />` ngay dưới nút "Đăng nhập bằng email":
```tsx
import GoogleSignInButton from './GoogleSignInButton';
// ...
<TouchableOpacity style={styles.emailLinkButton} onPress={() => navigation.navigate('EmailInput')}>
  <Text style={styles.emailLinkText}>✉️  Đăng nhập bằng email</Text>
</TouchableOpacity>

<GoogleSignInButton />
```

## 6. Kiểm thử
`npm run android` (hoặc `ios`) trên thiết bị/emulator có Google Play → bấm nút → chọn tài khoản →
app gọi `/auth/google`, đăng nhập, vào Main. Nếu lỗi `DEVELOPER_ERROR` → sai SHA-1 hoặc webClientId.

> **Vì sao không wire sẵn trong repo:** import `@react-native-google-signin/google-signin` khi
> chưa cài sẽ làm Metro/tsc gãy build. Sau khi bạn hoàn tất bước 1–3, tạo file ở bước 4 và sửa
> bước 5 là nút chạy — không cần đổi gì ở backend/service (đã có sẵn).
