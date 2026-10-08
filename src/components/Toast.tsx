import React, {useEffect, useRef} from 'react';
import {Animated, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useToastStore, ToastVariant} from '../store/useToastStore';
import {Colors} from '../theme/colors';
import {Radius, Spacing, Elevation} from '../theme/spacing';
import {Duration, Curve, Spring} from '../theme/motion';
import Icon from './Icon';
import {useReducedMotion} from '../hooks/useReducedMotion';

// Bg mỗi variant đã tự mang màu trạng thái (success/error/warning/info) — icon
// giữ trắng để tương phản trên nền màu đó, không ép về cam thương hiệu.
const VARIANT_STYLE: Record<ToastVariant, {bg: string; icon: string}> = {
  success: {bg: Colors.success, icon: 'checkmark'},
  error: {bg: Colors.danger, icon: 'close'},
  warning: {bg: Colors.warning, icon: 'warning'},
  info: {bg: Colors.info, icon: 'information'},
};

// Lỗi/cảnh báo cần đọc lâu hơn thông báo thành công thoáng qua.
const DURATION_MS: Record<ToastVariant, number> = {
  success: 2400,
  info: 2600,
  warning: 3200,
  error: 3800,
};

/**
 * Mount 1 lần ở gốc app (`App.tsx`). Đọc `useToastStore` — gọi `toast.success(...)`
 * từ bất kỳ đâu (`src/store/useToastStore.ts`) để hiện, không cần truyền props.
 */
export default function ToastHost() {
  const item = useToastStore(s => s.toast);
  const hide = useToastStore(s => s.hide);
  const insets = useSafeAreaInsets();

  const translateY = useRef(new Animated.Value(24)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useReducedMotion();

  const dismiss = () => {
    if (timerRef.current) {clearTimeout(timerRef.current);}
    if (reducedMotion) {
      translateY.setValue(24);
      opacity.setValue(0);
      hide();
      return;
    }
    Animated.parallel([
      Animated.timing(translateY, {toValue: 24, duration: Duration.fast, easing: Curve.accelerate, useNativeDriver: true}),
      Animated.timing(opacity, {toValue: 0, duration: Duration.fast, easing: Curve.accelerate, useNativeDriver: true}),
    ]).start(() => hide());
  };

  useEffect(() => {
    if (!item) {return;}
    if (reducedMotion) {
      // Vẫn fade rất nhanh (không tắt hẳn opacity) để không "chớp" đột ngột — chỉ bỏ phần
      // trượt lên (translateY) là chuyển động lớn hơn, đúng thứ prefers-reduced-motion nhắm tới.
      translateY.setValue(0);
      Animated.timing(opacity, {toValue: 1, duration: 100, useNativeDriver: true}).start();
    } else {
      translateY.setValue(24);
      opacity.setValue(0);
      Animated.parallel([
        Animated.spring(translateY, {toValue: 0, useNativeDriver: true, ...Spring.gentle}),
        Animated.timing(opacity, {toValue: 1, duration: Duration.fast, easing: Curve.decelerate, useNativeDriver: true}),
      ]).start();
    }

    if (timerRef.current) {clearTimeout(timerRef.current);}
    timerRef.current = setTimeout(dismiss, DURATION_MS[item.variant]);

    return () => {
      if (timerRef.current) {clearTimeout(timerRef.current);}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  if (!item) {return null;}
  const variantStyle = VARIANT_STYLE[item.variant];

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.wrapper,
          {bottom: insets.bottom + Spacing.lg, opacity, transform: [{translateY}]},
        ]}>
        <Pressable
          style={[styles.toast, {backgroundColor: variantStyle.bg}]}
          onPress={dismiss}
          accessibilityRole="alert">
          <View style={styles.iconCircle}>
            <Icon name={variantStyle.icon} size={14} color={Colors.white} />
          </View>
          <Text style={styles.message} numberOfLines={3}>{item.message}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'stretch',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    paddingVertical: 13,
    paddingHorizontal: 16,
    ...Elevation.high,
  },
  iconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.overlayOnDarkStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  message: {flex: 1, color: Colors.white, fontSize: 14, fontWeight: '600', lineHeight: 19},
});
