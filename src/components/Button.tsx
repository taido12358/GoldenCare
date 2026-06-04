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

  return (
    <Animated.View
      style={[
        {transform: [{scale}]},
        fullWidth && styles.fullWidth,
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
    borderRadius: 14,
    overflow: 'hidden',
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

const sizeStyles = {
  sm: StyleSheet.create({
    container: {height: 38, paddingHorizontal: 16, borderRadius: 10},
    text: {fontSize: 13},
  }),
  md: StyleSheet.create({
    container: {height: 52, paddingHorizontal: 24},
    text: {fontSize: 15},
  }),
  lg: StyleSheet.create({
    container: {height: 60, paddingHorizontal: 28, borderRadius: 16},
    text: {fontSize: 17},
  }),
};

const variantStyles = {
  primary: StyleSheet.create({
    container: {backgroundColor: Colors.primary},
    text: {color: Colors.white},
  }),
  outline: StyleSheet.create({
    container: {backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.primary},
    text: {color: Colors.primary},
  }),
  ghost: StyleSheet.create({
    container: {backgroundColor: Colors.tintBlue},
    text: {color: Colors.primary},
  }),
  danger: StyleSheet.create({
    container: {backgroundColor: Colors.danger},
    text: {color: Colors.white},
  }),
};
