import React, {useRef} from 'react';
import {Animated, Pressable, StyleProp, ViewStyle} from 'react-native';

interface PressScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Mức thu nhỏ khi nhấn — 0.96 (mặc định) hợp cho item nhỏ (icon/chip/thẻ trong lưới). */
  scaleTo?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/**
 * Bọc phản hồi nhấn (spring scale-down) dùng chung cho các phần tử có thể bấm
 * ngoài `Card`/`Button` (vốn đã tự có animation riêng) — vd icon thao tác nhanh,
 * thẻ sự kiện, thẻ thành viên. Cùng logic Animated.spring với `Card.tsx` để cảm
 * giác nhấn nhất quán toàn app.
 */
export default function PressScale({
  children,
  onPress,
  style,
  scaleTo = 0.96,
  disabled,
  accessibilityLabel,
}: PressScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    Animated.spring(scale, {toValue: scaleTo, useNativeDriver: true, speed: 50, bounciness: 0}).start();
  };
  const onPressOut = () => {
    Animated.spring(scale, {toValue: 1, useNativeDriver: true, speed: 30, bounciness: 3}).start();
  };

  return (
    <Animated.View style={[{transform: [{scale}]}, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}>
        {children}
      </Pressable>
    </Animated.View>
  );
}
