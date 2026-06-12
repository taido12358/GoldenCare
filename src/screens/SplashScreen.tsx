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
import type {RootStackParamList} from '../navigation/AppNavigator';

interface SplashState {
  isLoading: boolean;
  isLoggedIn: boolean;
  hasFamily: boolean;
}

export default function SplashScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {accessToken, refreshToken, login, logout} = useAuthStore();
  const [state, setState] = useState<SplashState>({
    isLoading: true,
    isLoggedIn: false,
    hasFamily: false,
  });

  const checkAuthAndNavigate = useCallback(async () => {
    try {
      const token = accessToken;
      if (!token) {
        setState({isLoading: false, isLoggedIn: false, hasFamily: false});
        return;
      }

      // Phiên đăng nhập DEV (không có backend): bỏ qua kiểm tra server, dùng
      // luôn dữ liệu đã persist để vào thẳng app.
      if (__DEV__ && token === 'dev-access-token') {
        const hasFamilyGroup = useFamilyStore.getState().familyId !== null;
        setState({isLoading: false, isLoggedIn: true, hasFamily: hasFamilyGroup});
        return;
      }

      const meResponse = await authService.getMe();
      if (meResponse.data.success) {
        const user = meResponse.data.data.user;
        login(
          {
            id: user.id,
            phone: user.phone,
            name: user.name,
            email: user.email,
            avatar_url: user.avatar_url,
            role: user.role,
            font_size: user.font_size,
          },
          accessToken,
          refreshToken ?? '',
        );

        // Có gia đình hay chưa: ưu tiên family store đã persist (MMKV) từ phiên trước;
        // nếu rỗng (vd cài lại app / máy khác) thì hỏi server.
        let hasFamilyGroup = useFamilyStore.getState().familyId !== null;
        if (!hasFamilyGroup) {
          hasFamilyGroup = await loadMyFamily();
        }
        setState({isLoading: false, isLoggedIn: true, hasFamily: hasFamilyGroup});
      } else {
        logout();
        setState({isLoading: false, isLoggedIn: false, hasFamily: false});
      }
    } catch (err: unknown) {
      const axiosError = err as {response?: {status?: number}};
      if (axiosError?.response?.status === 401) {
        logout();
      }
      setState({isLoading: false, isLoggedIn: false, hasFamily: false});
    }
  }, [accessToken, refreshToken, login, logout]);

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
      // Chưa đăng nhập → vào luồng Auth tại màn nhập số điện thoại.
      navigation.reset({
        index: 0,
        routes: [
          {name: 'Auth', state: {index: 0, routes: [{name: 'PhoneInput'}]}},
        ],
      });
    }
  }, [navigation, state.isLoggedIn, state.hasFamily]);

  // Kiểm tra phiên đăng nhập một lần khi mở app.
  useEffect(() => {
    checkAuthAndNavigate();
  }, [checkAuthAndNavigate]);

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
        <View style={styles.logoContainer}>
          <Text style={styles.logoEmoji}>🌸</Text>
          <Text style={styles.logoText}>GOLDEN MEMORIES</Text>
        </View>

        <Text style={styles.tagline}>Trợ lý hiếu thảo</Text>

        <View style={styles.loadingContainer}>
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
        </View>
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
  logoEmoji: {
    fontSize: 80,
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
