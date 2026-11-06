import React, {useRef, useEffect} from 'react';
import {StatusBar} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import type {NavigationContainerRef} from '@react-navigation/native';
import AppNavigator from './src/navigation/AppNavigator';
import type {RootStackParamList} from './src/navigation/AppNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';
import ToastHost from './src/components/Toast';
import {Colors} from './src/theme/colors';
import {useNetworkStatus} from './src/hooks/useNetworkStatus';
import {useFamilyStore} from './src/store/useFamilyStore';
import {useAuthStore} from './src/store/useAuthStore';

export default function App() {
  useNetworkStatus();
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const familyId = useFamilyStore(s => s.familyId);
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);

  // Khi đã đăng nhập nhưng familyId về null trong lúc đang ở Main (bị admin xoá hoặc tự rời)
  // → redirect về Auth/CreateFamily ngay để người dùng có thể tạo hoặc tham gia gia đình mới.
  useEffect(() => {
    if (!isAuthenticated || familyId !== null) {return;}
    const nav = navigationRef.current;
    if (!nav?.isReady()) {return;}
    const state = nav.getState();
    const topRoute = state?.routes?.[state.index ?? 0]?.name;
    if (topRoute === 'Main') {
      nav.reset({
        index: 0,
        routes: [{name: 'Auth', state: {index: 0, routes: [{name: 'CreateFamily'}]}}],
      });
    }
  }, [familyId, isAuthenticated]);

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{flex: 1}}>
        <SafeAreaProvider>
          <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
          <NavigationContainer ref={navigationRef}>
            <AppNavigator />
          </NavigationContainer>
          {/* Mount 1 lần ở gốc — toast.success/error/... gọi được từ bất kỳ màn hình nào */}
          <ToastHost />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
