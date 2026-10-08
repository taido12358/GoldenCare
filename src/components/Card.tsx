import React, {useRef} from 'react';
import {Animated, Pressable, View, StyleSheet, ViewStyle, StyleProp} from 'react-native';
import {Colors} from '../theme/colors';
import {Radius, Elevation} from '../theme/spacing';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  elevation?: 'flat' | 'low' | 'mid' | 'high';
  padding?: number;
}

export default function Card({
  children,
  style,
  onPress,
  elevation = 'low',
  padding = 16,
}: CardProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    if (!onPress) {return;}
    Animated.spring(scale, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 50,
      bounciness: 0,
    }).start();
  };

  const onPressOut = () => {
    if (!onPress) {return;}
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 3,
    }).start();
  };

  const content = (
    <View style={[styles.card, elevationStyles[elevation], {padding}, style]}>
      {children}
    </View>
  );

  if (onPress) {
    return (
      <Animated.View style={{transform: [{scale}]}}>
        <Pressable
          onPress={onPress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          android_ripple={{color: Colors.borderLight, borderless: false}}>
          {content}
        </Pressable>
      </Animated.View>
    );
  }

  return content;
}

const elevationStyles = {
  flat: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: Radius.lg,
      borderWidth: 1,
      borderColor: Colors.border,
    },
  }).card,
  low: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: Radius.lg,
      ...Elevation.low,
    },
  }).card,
  mid: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: Radius.xl,
      ...Elevation.mid,
    },
  }).card,
  high: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: Radius.xl,
      ...Elevation.high,
    },
  }).card,
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
  },
});
