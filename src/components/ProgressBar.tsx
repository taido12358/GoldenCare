import React from 'react';
import {View, StyleSheet, ViewStyle} from 'react-native';
import {Colors} from '../theme/colors';

interface ProgressBarProps {
  progress: number;
  color?: string;
  backgroundColor?: string;
  height?: number;
  style?: ViewStyle;
}

export default function ProgressBar({
  progress,
  color,
  backgroundColor = Colors.border,
  height = 8,
  style,
}: ProgressBarProps) {
  const clampedProgress = Math.min(Math.max(progress, 0), 1);

  const barColor =
    color ||
    (clampedProgress >= 0.8
      ? Colors.danger
      : clampedProgress >= 0.5
        ? Colors.warning
        : Colors.success);

  return (
    <View style={[styles.container, {height, backgroundColor}, style]}>
      <View
        style={[
          styles.fill,
          {
            width: `${clampedProgress * 100}%`,
            backgroundColor: barColor,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
