import React from 'react';
import {Text, TextProps, TextStyle, StyleProp} from 'react-native';
import {Colors} from '../theme/colors';
import {getTypography, FontSizeScale} from '../theme/typography';
import {useAuthStore} from '../store/useAuthStore';

type TextScale = 'caption' | 'body2' | 'body1' | 'subtitle' | 'title' | 'headline';
type TextColor = keyof typeof Colors;

/** Đọc cỡ chữ người dùng đã chọn (Cài đặt → Cỡ chữ) — dùng khi cần con số thô
 * (vd nhân vào kích thước icon cạnh chữ) thay vì qua component `ElderText`.
 * Fallback theo role khi `font_size` chưa load xong (vd render trước khi store
 * hydrate) — trước đây fallback cứng 'normal' khiến chữ rất nhỏ nếu màn hình
 * Ông/Bà render đúng lúc đó, ngược với việc đăng ký elder luôn gán 'x-large'. */
export function useFontSizeScale(): FontSizeScale {
  return useAuthStore(state => state.user?.font_size || (state.user?.role === 'elder' ? 'x-large' : 'normal'));
}

interface ElderTextProps extends Omit<TextProps, 'style'> {
  children: React.ReactNode;
  scale?: TextScale;
  color?: TextColor;
  style?: StyleProp<TextStyle>;
  bold?: boolean;
}

/**
 * `<Text>` tôn trọng cỡ chữ người dùng chọn ở Cài đặt (`user.font_size`:
 * normal/large/x-large — xem `theme/typography.ts`). Dùng thay `<Text>` thường
 * cho mọi chữ trong luồng Ông/Bà thay vì tự viết `isElder && styles.elderXxx`
 * (cách cũ chỉ có 2 mức cứng, không phản ánh đúng lựa chọn 3 mức của người dùng).
 */
export default function ElderText({
  children,
  scale = 'body1',
  color = 'textPrimary',
  style,
  bold = false,
  ...rest
}: ElderTextProps) {
  const fontSizeScale = useFontSizeScale();
  const typography = getTypography(fontSizeScale);

  return (
    <Text
      {...rest}
      style={[
        {
          fontSize: typography[scale],
          color: (Colors as Record<string, string>)[color],
          fontWeight: bold ? '700' : '400',
        },
        style,
      ]}>
      {children}
    </Text>
  );
}
