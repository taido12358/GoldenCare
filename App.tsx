import React from 'react';
import {StatusBar} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import AppNavigator from './src/navigation/AppNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';
import ToastHost from './src/components/Toast';
import {Colors} from './src/theme/colors';

export default function App() {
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
