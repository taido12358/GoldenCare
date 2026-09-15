import React, {useEffect, useRef} from 'react';
import {Animated, View, StyleSheet, ViewStyle} from 'react-native';
import {Colors} from '../theme/colors';

interface ProgressBarProps {
  progress: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: ViewStyle;
  animated?: boolean;
}

export default function ProgressBar({
  progress,
  color,
  trackColor = Colors.border,
  height = 8,
  style,
  animated = true,
}: ProgressBarProps) {
  const clamp = Math.min(Math.max(progress, 0), 1);
  const widthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (animated) {
      Animated.spring(widthAnim, {
        toValue: clamp,
        useNativeDriver: true,
        speed: 12,
        bounciness: 0,
      }).start();
    } else {
      widthAnim.setValue(clamp);
    }
  }, [clamp, animated, widthAnim]);

  const fillColor =
    color ||
    (clamp >= 1
      ? Colors.success
      : clamp >= 0.8
        ? Colors.primary
        : clamp >= 0.5
          ? Colors.secondary
          : Colors.danger);

  return (
    <View
      style={[
        styles.track,
        {height, backgroundColor: trackColor, borderRadius: height / 2},
        style,
      ]}>
      <Animated.View
        style={[
          styles.fill,
          {
            transform: [{scaleX: widthAnim}],
            backgroundColor: fillColor,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    overflow: 'hidden',
  },
  // `width: '100%'` cố định + animate `transform: scaleX` (thay vì animate `width`) — width
  // không chạy được trên native driver (buộc tính lại layout mỗi frame trên JS thread), còn
  // scaleX là transform thuần nên chạy hẳn trên UI thread, mượt hơn nhiều trên máy yếu.
  fill: {
    width: '100%',
    height: '100%',
    transformOrigin: 'left',
  },
});
