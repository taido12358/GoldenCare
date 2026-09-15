import React from 'react';
import {StatusBar} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import AppNavigator from './src/navigation/AppNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';
import ToastHost from './src/components/Toast';
import {Colors} from './src/theme/colors';
import {useNetworkStatus} from './src/hooks/useNetworkStatus';

export default function App() {
  // Mount 1 lần ở gốc — tự gửi lại hàng đợi offline (ảnh/kỷ niệm chờ đăng) khi có mạng
  // trở lại hoặc khi mở lại app, theo đúng cách ToastHost được mount ở gốc.
  useNetworkStatus();

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{flex: 1}}>
        <SafeAreaProvider>
          <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
          <NavigationContainer>
            <AppNavigator />
          </NavigationContainer>
          {/* Mount 1 lần ở gốc — toast.success/error/... gọi được từ bất kỳ màn hình nào */}
          <ToastHost />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
