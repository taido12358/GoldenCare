import React from 'react';
import {Image, ImageStyle, StyleProp} from 'react-native';

interface LogoProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
}

/**
 * Logo dùng chung của app.
 *
 * NGUỒN: `src/assets/brand/logo.png`. File này được đồng bộ từ `web/public/logo.png`
 * bằng lệnh `npm run apply-brand` ở thư mục gốc — nên chỉ cần thay 1 ảnh PNG cho web
 * là logo trong app cũng đổi (sau khi build lại app).
 */
export default function Logo({size = 96, style}: LogoProps) {
  return (
    <Image
      source={require('../assets/brand/logo.png')}
      style={[{width: size, height: size, resizeMode: 'contain'}, style]}
    />
  );
}
