import React from 'react';
import {Text, StyleSheet, TextStyle} from 'react-native';
import {Colors} from '../theme/colors';
import {getTypography, FontSizeScale} from '../theme/typography';
import {useAuthStore} from '../store/useAuthStore';

type TextScale = 'caption' | 'body2' | 'body1' | 'subtitle' | 'title' | 'headline';
type TextColor = keyof typeof Colors;

interface ElderTextProps {
  children: React.ReactNode;
  scale?: TextScale;
  color?: TextColor;
  style?: TextStyle;
  bold?: boolean;
}

export default function ElderText({
  children,
  scale = 'body1',
  color = 'textPrimary',
  style,
  bold = false,
}: ElderTextProps) {
  const fontSizeScale: FontSizeScale = useAuthStore(
    state => state.user?.font_size || 'normal',
  );
  const typography = getTypography(fontSizeScale);

  return (
    <Text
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
