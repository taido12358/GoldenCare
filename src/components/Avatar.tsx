import React from 'react';
import {View, Text, Image, StyleSheet, ViewStyle, ImageStyle} from 'react-native';
import {Colors} from '../theme/colors';

interface AvatarProps {
  uri?: string | null;
  name: string;
  size?: number;
  style?: ViewStyle;
}

export default function Avatar({uri, name, size = 48, style}: AvatarProps) {
  const initials = name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const fontSize = size * 0.4;

  if (uri) {
    return (
      <Image
        source={{uri}}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: size >= 40 ? 1 : 0,
          },
          style as ImageStyle,
        ] as ImageStyle[]}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: Colors.primaryLight,
        },
        style,
      ]}>
      <Text
        style={[
          styles.initials,
          {fontSize, color: Colors.primaryDark},
        ]}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.border,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.white,
  },
  initials: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
