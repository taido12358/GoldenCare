import React, {useEffect, useRef} from 'react';
import {Animated, View, Text, StyleSheet} from 'react-native';
import {Colors} from '../theme/colors';

interface LoadingScreenProps {
  message?: string;
}

export default function LoadingScreen({message = 'Đang tải...'}: LoadingScreenProps) {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {toValue: 1, duration: 700, useNativeDriver: true}),
        Animated.timing(pulse, {toValue: 0.4, duration: 700, useNativeDriver: true}),
      ]),
    ).start();
  }, [pulse]);

  return (
    <View style={styles.container}>
      <View style={styles.dotsRow}>
        {[0, 1, 2].map(i => (
          <AnimatedDot key={i} delay={i * 150} />
        ))}
      </View>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

function AnimatedDot({delay}: {delay: number}) {
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(translateY, {toValue: -8, duration: 300, useNativeDriver: true}),
        Animated.timing(translateY, {toValue: 0, duration: 300, useNativeDriver: true}),
        Animated.delay(600),
      ]),
    ).start();
  }, [delay, translateY]);

  return (
    <Animated.View
      style={[styles.dot, {transform: [{translateY}]}]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    gap: 16,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    height: 32,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  message: {
    fontSize: 15,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
});
