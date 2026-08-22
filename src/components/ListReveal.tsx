import React from 'react';
import {StyleProp, ViewStyle} from 'react-native';
import Animated, {FadeInDown, FadeOutUp, LinearTransition} from 'react-native-reanimated';

interface ListRevealProps {
  children: React.ReactNode;
  /** Vị trí trong danh sách — dùng để so le hiệu ứng vào (tối đa so le ~8 item đầu). */
  index?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Bọc từng item trong FlatList/`.map()` để có: vào so le (fade + trượt lên),
 * ra mượt khi bị xoá, và tự xếp lại vị trí mượt khi danh sách thay đổi
 * (thêm/xoá/lọc) — toàn bộ chạy trên UI thread qua Reanimated.
 */
export default function ListReveal({children, index = 0, style}: ListRevealProps) {
  const staggerDelay = Math.min(index, 8) * 50;

  return (
    <Animated.View
      entering={FadeInDown.delay(staggerDelay).springify().damping(16).mass(0.6)}
      exiting={FadeOutUp.duration(180)}
      layout={LinearTransition.springify().damping(18)}
      style={style}>
      {children}
    </Animated.View>
  );
}
