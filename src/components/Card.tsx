import React, {useRef} from 'react';
import {Animated, Pressable, View, StyleSheet, ViewStyle, StyleProp} from 'react-native';
import {Colors} from '../theme/colors';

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
      borderRadius: 16,
      borderWidth: 1,
      borderColor: Colors.border,
    },
  }).card,
  low: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: 16,
      shadowColor: Colors.shadow,
      shadowOffset: {width: 0, height: 2},
      shadowOpacity: 1,
      shadowRadius: 8,
      elevation: 3,
    },
  }).card,
  mid: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: 18,
      shadowColor: Colors.shadowMd,
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 1,
      shadowRadius: 12,
      elevation: 5,
    },
  }).card,
  high: StyleSheet.create({
    card: {
      backgroundColor: Colors.surface,
      borderRadius: 20,
      shadowColor: Colors.shadowLg,
      shadowOffset: {width: 0, height: 6},
      shadowOpacity: 1,
      shadowRadius: 20,
      elevation: 8,
    },
  }).card,
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
  },
});
