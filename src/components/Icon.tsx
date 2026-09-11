import React from 'react';
import {StyleProp, TextStyle} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {Colors} from '../theme/colors';

interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/**
 * Icon dùng chung cho toàn app — mặc định màu cam thương hiệu (Colors.primary)
 * thay cho emoji nhiều màu. Bộ Ionicons: xem tên tại https://ionic.io/ionicons.
 */
export default function Icon({name, size = 22, color = Colors.primary, style}: IconProps) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}
