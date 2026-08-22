import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleProp, ViewStyle} from 'react-native';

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
 * Fade-in + trượt lên nhẹ khi mount — chỉ animate opacity/transform với
 * useNativeDriver (chạy trên UI thread, không đụng layout) nên không tốn hiệu năng.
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
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(pop ? 0 : offset)).current;
  const scale = useRef(new Animated.Value(pop ? 0.6 : 1)).current;

  useEffect(() => {
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: pop ? 200 : duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const move = pop
      ? Animated.spring(scale, {
          toValue: 1,
          delay,
          speed: 18,
          bounciness: 9,
          useNativeDriver: true,
        })
      : Animated.timing(translateY, {
          toValue: 0,
          duration,
          delay,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
    Animated.parallel([fade, move]).start();
  }, [opacity, translateY, scale, delay, duration, pop]);

  return (
    <Animated.View style={[{opacity, transform: [{translateY}, {scale}]}, style]}>
      {children}
    </Animated.View>
  );
}
