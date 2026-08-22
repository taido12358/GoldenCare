import React, {useEffect} from 'react';
import {DimensionValue, StyleProp, ViewStyle} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {Colors} from '../theme/colors';
import {Radius} from '../theme/spacing';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Khối placeholder nhấp nháy nhẹ (shimmer bằng opacity — rẻ hơn gradient
 * di chuyển, vẫn đủ mượt) dùng thay ActivityIndicator/LoadingScreen khi nội
 * dung load có hình dạng rõ (list, card, dòng text) — người dùng thấy ngay
 * "khung" của nội dung sắp hiện ra thay vì màn trắng/spinner giữa màn hình.
 */
export default function Skeleton({width = '100%', height = 16, radius = Radius.sm, style}: SkeletonProps) {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, {duration: 700}),
        withTiming(0.35, {duration: 700}),
      ),
      -1,
      true,
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({opacity: opacity.value}));

  return (
    <Animated.View
      style={[
        {width, height, borderRadius: radius, backgroundColor: Colors.borderLight},
        animatedStyle,
        style,
      ]}
    />
  );
}
