import React from 'react';
import {View, Text, StyleSheet, ViewStyle} from 'react-native';
import {Colors} from '../theme/colors';
import {Radius, Spacing} from '../theme/spacing';

interface BadgeProps {
  label: string;
  variant?: 'warning' | 'danger' | 'success' | 'info' | 'neutral' | 'brand';
  style?: ViewStyle;
}

/**
 * Nhãn pill nhỏ dùng cho trạng thái/đếm ngược (vd "Còn 3 ngày", "Phổ biến nhất",
 * "Sinh nhật"). Màu lấy thẳng từ theme/colors.ts — không tự thêm hex mới.
 */
export default function Badge({label, variant = 'neutral', style}: BadgeProps) {
  const tone = toneStyles[variant];
  return (
    <View style={[styles.base, tone.container, style]}>
      <Text style={[styles.text, tone.text]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

const toneStyles = {
  warning: StyleSheet.create({
    container: {backgroundColor: Colors.warningLight},
    text: {color: Colors.secondaryDark},
  }),
  danger: StyleSheet.create({
    container: {backgroundColor: Colors.dangerLight},
    text: {color: Colors.danger},
  }),
  success: StyleSheet.create({
    container: {backgroundColor: Colors.successLight},
    text: {color: Colors.success},
  }),
  info: StyleSheet.create({
    container: {backgroundColor: Colors.infoLight},
    text: {color: Colors.info},
  }),
  brand: StyleSheet.create({
    container: {backgroundColor: Colors.primaryLight},
    text: {color: Colors.primaryDark},
  }),
  neutral: StyleSheet.create({
    container: {backgroundColor: Colors.backgroundAlt},
    text: {color: Colors.textSecondary},
  }),
};
