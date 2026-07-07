import React, {useRef} from 'react';
import {
  Animated,
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import {Colors} from '../theme/colors';
import {Radius, Elevation} from '../theme/spacing';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  style,
  textStyle,
  fullWidth = true,
}: ButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading;

  const onPressIn = () => {
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 50,
      bounciness: 0,
    }).start();
  };

  const onPressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const sizeStyle = sizeStyles[size];
  const variantStyle = variantStyles[variant];
  const hasGlow = !isDisabled && (variant === 'primary' || variant === 'danger');
  const glowRadius = size === 'sm' ? Radius.sm : size === 'lg' ? Radius.lg : Radius.md;

  return (
    <Animated.View
      style={[
        {transform: [{scale}]},
        fullWidth && styles.fullWidth,
        hasGlow && {...Elevation.brand, borderRadius: glowRadius},
        style,
      ]}>
      <Pressable
        style={[
          styles.base,
          sizeStyle.container,
          variantStyle.container,
          isDisabled && styles.disabled,
        ]}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={isDisabled}
        android_ripple={null}>
        {loading ? (
          <ActivityIndicator
            color={variant === 'primary' || variant === 'danger' ? Colors.white : Colors.primary}
            size="small"
          />
        ) : (
          <Text style={[styles.text, sizeStyle.text, variantStyle.text, textStyle]}>
            {title}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  fullWidth: {
    // 'stretch' thay vì width '100%': khi caller truyền thêm marginHorizontal,
    // width 100% + margin làm nút tràn khỏi mép phải màn hình.
    alignSelf: 'stretch',
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

const sizeStyles = {
  sm: StyleSheet.create({
    container: {height: 40, paddingHorizontal: 18, borderRadius: Radius.sm},
    text: {fontSize: 13},
  }),
  md: StyleSheet.create({
    container: {height: 52, paddingHorizontal: 24},
    text: {fontSize: 15},
  }),
  lg: StyleSheet.create({
    container: {height: 60, paddingHorizontal: 28, borderRadius: Radius.lg},
    text: {fontSize: 17},
  }),
};

const variantStyles = {
  primary: StyleSheet.create({
    container: {backgroundColor: Colors.primary},
    text: {color: Colors.white},
  }),
  outline: StyleSheet.create({
    container: {backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.primary},
    text: {color: Colors.primary},
  }),
  ghost: StyleSheet.create({
    container: {backgroundColor: Colors.primarySoft},
    text: {color: Colors.primary},
  }),
  danger: StyleSheet.create({
    container: {backgroundColor: Colors.danger},
    text: {color: Colors.white},
  }),
};
