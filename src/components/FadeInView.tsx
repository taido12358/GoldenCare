import React, {useEffect} from 'react';
import {StyleProp, ViewStyle} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface FadeInViewProps {
  children: React.ReactNode;
  /** Trễ trước khi chạy (ms) — dùng để so le các khối trên cùng màn hình. */
  delay?: number;
  duration?: number;
  /** Khoảng trượt lên (px). 0 = chỉ fade. */
  offset?: number;
  /** true = nảy lò xo (scale 0.6→1) thay vì trượt — hợp với nút tròn/FAB. */
  pop?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Fade-in + trượt lên nhẹ khi mount — chạy hoàn toàn trên UI thread qua
 * Reanimated (worklet) nên mượt kể cả khi JS thread đang bận (gọi API, list dài).
 * Dùng bọc các khối nội dung chính; so le bằng `delay` (60–80ms/khối, tối đa ~5 khối).
 */
export default function FadeInView({
  children,
  delay = 0,
  duration = 320,
  offset = 14,
  pop = false,
  style,
}: FadeInViewProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = pop
      ? withDelay(delay, withSpring(1, {damping: 14, stiffness: 180}))
      : withDelay(delay, withTiming(1, {duration, easing: Easing.out(Easing.cubic)}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delay, duration, pop]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      {translateY: pop ? 0 : (1 - progress.value) * offset},
      {scale: pop ? 0.6 + progress.value * 0.4 : 1},
    ],
  }));

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}
