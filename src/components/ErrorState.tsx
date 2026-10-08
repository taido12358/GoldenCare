import React, {useCallback, useState} from 'react';
import {View, Text, TouchableOpacity, StyleSheet, ViewStyle, ActivityIndicator} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing, Radius, Elevation} from '../theme/spacing';
import Icon from './Icon';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
  style?: ViewStyle;
}

export default function ErrorState({
  message = 'Có lỗi xảy ra. Vui lòng thử lại.',
  onRetry,
  style,
}: ErrorStateProps) {
  // Chặn bấm "Thử lại" liên tục — trước đây nút này không có guard nào, phụ thuộc
  // hoàn toàn vào việc onRetry của caller có tự chặn lặp gọi hay không (nhiều nơi
  // không có, vd TimelineScreen.fetchMemories/ElderHomeScreen.fetchData). Guard ở
  // đây là lớp bảo vệ chung cho mọi màn dùng ErrorState, không thay thế cho việc tự
  // thêm cờ in-flight ở từng hàm fetch cụ thể.
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = useCallback(async () => {
    if (isRetrying || !onRetry) {return;}
    setIsRetrying(true);
    try {
      await onRetry();
    } finally {
      setIsRetrying(false);
    }
  }, [isRetrying, onRetry]);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconWrap}>
        <Icon name="alert-circle-outline" size={44} color={Colors.danger} />
      </View>
      <Text style={styles.title}>Rất tiếc!</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry && (
        <TouchableOpacity
          style={[styles.retryButton, isRetrying && styles.retryButtonDisabled]}
          onPress={handleRetry}
          disabled={isRetrying}
          activeOpacity={0.8}>
          {isRetrying ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <Text style={styles.retryText}>Thử lại</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  icon: {
    fontSize: 44,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    letterSpacing: 0.2,
  },
  message: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  retryButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 52,
    minWidth: 96,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    ...Elevation.brand,
  },
  retryButtonDisabled: {
    opacity: 0.7,
  },
  retryText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
