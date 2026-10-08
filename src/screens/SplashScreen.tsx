import React, {useEffect, useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import {useAuthStore} from '../store/useAuthStore';
import {useFamilyStore} from '../store/useFamilyStore';
import {loadMyFamily} from '../store/loadFamily';
import {authService} from '../services/authService';
import Logo from '../components/Logo';
import FadeInView from '../components/FadeInView';
import type {RootStackParamList} from '../navigation/AppNavigator';

interface SplashState {
  isLoading: boolean;
  isLoggedIn: boolean;
  hasFamily: boolean;
}

export default function SplashScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {accessToken, hasHydrated, setUser, logout} = useAuthStore();
  const [state, setState] = useState<SplashState>({
    isLoading: true,
    isLoggedIn: false,
    hasFamily: false,
  });

  // Nguyên tắc: CÒN TOKEN LÀ CÒN ĐĂNG NHẬP — chỉ đăng xuất khi người dùng tự bấm,
  // hoặc khi server từ chối cả refresh token (401). Lỗi mạng/timeout/server tạm chết
  // KHÔNG được coi là "chưa đăng nhập" (trước đây mọi lỗi getMe đều văng về màn OTP).
  const checkAuthAndNavigate = useCallback(async () => {
    if (!accessToken) {
      setState({isLoading: false, isLoggedIn: false, hasFamily: false});
      return;
    }

    let isLoggedIn = true;
    try {
      // getMe chỉ để LÀM MỚI hồ sơ (tên, avatar, role...) — không quyết định phiên.
      // Nếu access token hết hạn, interceptor trong apiClient tự refresh rồi retry.
      const meResponse = await authService.getMe();
      if (meResponse.data.success) {
        setUser(meResponse.data.data.user);
      }
    } catch (err: unknown) {
      const status = (err as {response?: {status?: number}})?.response?.status;
      if (status === 401) {
        // Server từ chối cả access lẫn refresh token → phiên thật sự hết, đăng xuất.
        logout();
        isLoggedIn = false;
      }
      // Các lỗi khác (mất mạng, timeout, 5xx...) → vẫn giữ đăng nhập, vào app bình thường.
    }

    if (!isLoggedIn) {
      setState({isLoading: false, isLoggedIn: false, hasFamily: false});
      return;
    }

    // Có gia đình hay chưa: ưu tiên family store đã persist (MMKV) từ phiên trước;
    // nếu rỗng (vd cài lại app / máy khác) thì hỏi server — lỗi mạng thì coi như chưa rõ.
    let hasFamilyGroup = useFamilyStore.getState().familyId !== null;
    if (!hasFamilyGroup) {
      try {
        hasFamilyGroup = await loadMyFamily();
      } catch {
        hasFamilyGroup = false;
      }
    }
    setState({isLoading: false, isLoggedIn: true, hasFamily: hasFamilyGroup});
  }, [accessToken, setUser, logout]);

  const navigateBasedOnState = useCallback(() => {
    if (state.isLoggedIn) {
      if (state.hasFamily) {
        navigation.reset({index: 0, routes: [{name: 'Main'}]});
      } else {
        // Đã đăng nhập nhưng chưa thuộc gia đình → vào luồng Auth tại chọn vai trò.
        navigation.reset({
          index: 0,
          routes: [
            {name: 'Auth', state: {index: 0, routes: [{name: 'RoleSelection'}]}},
          ],
        });
      }
    } else {
      // Chưa đăng nhập → vào luồng Auth tại màn nhập email (SMS chưa có provider production).
      navigation.reset({
        index: 0,
        routes: [
          {name: 'Auth', state: {index: 0, routes: [{name: 'EmailInput'}]}},
        ],
      });
    }
  }, [navigation, state.isLoggedIn, state.hasFamily]);

  // Kiểm tra phiên đăng nhập khi mở app — CHỜ MMKV nạp xong (hasHydrated) rồi mới
  // đọc token, tránh race đọc phải token null lúc store chưa khôi phục.
  useEffect(() => {
    if (!hasHydrated) {
      return;
    }
    checkAuthAndNavigate();
  }, [hasHydrated, checkAuthAndNavigate]);

  // Lưới an toàn: nếu persist không hydrate được (storage hỏng/không tương thích...),
  // sau 3s vẫn cho đi tiếp thay vì treo splash vĩnh viễn — tệ nhất là về màn đăng nhập.
  useEffect(() => {
    if (hasHydrated) {
      return;
    }
    const timer = setTimeout(() => {
      useAuthStore.getState().setHasHydrated(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, [hasHydrated]);

  // Khi đã xác định xong trạng thái, giữ splash tối thiểu 1.2s rồi điều hướng.
  useEffect(() => {
    if (state.isLoading) {
      return;
    }
    const timer = setTimeout(navigateBasedOnState, 1200);
    return () => clearTimeout(timer);
  }, [state.isLoading, navigateBasedOnState]);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={Colors.primaryDark}
      />
      <View style={styles.content}>
        <FadeInView pop duration={280}>
          <View style={styles.logoContainer}>
            <Logo size={96} />
            <Text style={styles.logoText}>GOLDEN MEMORIES</Text>
          </View>
        </FadeInView>

        <FadeInView delay={150}>
          <Text style={styles.tagline}>Trợ lý hiếu thảo</Text>
        </FadeInView>

        <FadeInView delay={300} style={styles.loadingContainer}>
          {state.isLoading ? (
            <>
              <ActivityIndicator
                size="large"
                color={Colors.white}
                style={styles.spinner}
              />
              <Text style={styles.loadingText}>Đang tải...</Text>
            </>
          ) : null}
        </FadeInView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  logoText: {
    fontSize: 32,
    fontWeight: '700',
    color: Colors.white,
    letterSpacing: 3,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 16,
    color: Colors.primaryLight,
    fontWeight: '400',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xxl,
  },
  loadingContainer: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinner: {
    marginBottom: Spacing.sm,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.primaryLight,
  },
});
