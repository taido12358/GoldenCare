import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import Icon from './Icon';

interface ScreenHeaderProps {
  title: string;
  /** Mặc định gọi navigation.goBack() — truyền riêng khi cần hành vi khác (vd quay về màn cụ thể). */
  onBack?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Chế độ Ông/Bà: nút to hơn (≥56dp) + chữ to hơn theo Rule 05. */
  isElder?: boolean;
  /** Hành động bên phải (vd nút "+ Tạo sự kiện", icon tìm kiếm) — thay cho spacer trống mặc định. */
  right?: React.ReactNode;
}

/**
 * Header có nút quay lại — dùng cho các màn con trong stack có `headerShown: false`.
 * Thiếu component này thì màn đó chỉ thoát được bằng nút back hệ thống/vuốt, không có
 * điểm chạm rõ ràng trên giao diện (vi phạm Rule 05 mục 6 với màn Ông/Bà, và gây cảm
 * giác "kẹt màn hình" ở người dùng thường).
 */
export default function ScreenHeader({title, onBack, style, isElder, right}: ScreenHeaderProps) {
  const navigation = useNavigation();

  return (
    <View style={[styles.header, style]}>
      <TouchableOpacity
        style={[styles.backButton, isElder && styles.elderBackButton]}
        activeOpacity={0.7}
        onPress={onBack ?? (() => navigation.goBack())}
        accessibilityLabel="Quay lại"
        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
        <Icon name="chevron-back" size={isElder ? 32 : 26} color={Colors.textPrimary} />
      </TouchableOpacity>
      <Text style={[styles.title, isElder && styles.elderTitle]} numberOfLines={1}>
        {title}
      </Text>
      {right ?? <View style={[styles.spacer, isElder && styles.elderSpacer]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.xs,
  },
  elderBackButton: {
    width: 56,
    height: 56,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  elderTitle: {
    fontSize: 26,
  },
  spacer: {
    width: 40,
  },
  elderSpacer: {
    width: 56,
  },
});
