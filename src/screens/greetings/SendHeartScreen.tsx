import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {greetingService} from '../../services/greetingService';
import {toast} from '../../store/useToastStore';
import type {HomeStackParamList} from '../../navigation/AppNavigator';
import Button from '../../components/Button';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useReducedMotion} from '../../hooks/useReducedMotion';

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');

interface ConfettiParticle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  delay: number;
  duration: number;
}

interface FloatingHeartItem {
  id: number;
  startX: number;
  startY: number;
  scale: number;
  delay: number;
}

const CONFETTI_COLORS = [
  Colors.primary,
  Colors.secondary,
  Colors.danger,
  Colors.success,
  Colors.warning,
  Colors.info,
];

function ConfettiAnimation({active}: {active: boolean}) {
  const particles = useRef<ConfettiParticle[]>([]);

  if (particles.current.length === 0 && active) {
    for (let i = 0; i < 50; i++) {
      particles.current.push({
        id: i,
        x: Math.random() * SCREEN_WIDTH,
        y: -20 - Math.random() * 100,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        size: 4 + Math.random() * 8,
        delay: Math.random() * 500,
        duration: 1500 + Math.random() * 1500,
      });
    }
  }

  if (!active) {return null;}

  return (
    <View style={styles.confettiContainer} pointerEvents="none">
      {particles.current.map(particle => (
        <ConfettiPiece key={particle.id} particle={particle} />
      ))}
    </View>
  );
}

function ConfettiPiece({particle}: {particle: ConfettiParticle}) {
  const translateY = useRef(new Animated.Value(particle.y)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_HEIGHT + 50,
        duration: particle.duration,
        delay: particle.delay,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: particle.duration * 0.3,
          delay: particle.delay,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: particle.duration * 0.7,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(rotate, {
        toValue: Math.random() * 720 - 360,
        duration: particle.duration,
        delay: particle.delay,
        useNativeDriver: true,
      }),
    ]);

    return () => animation.stop();
  // particle là stable object từ ref array — chỉ cần chạy 1 lần khi mount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={[
        styles.confettiPiece,
        {
          left: particle.x,
          width: particle.size,
          height: particle.size * 1.5,
          backgroundColor: particle.color,
          opacity,
          transform: [{translateY}, {rotate: rotate.interpolate({
            inputRange: [0, 360],
            outputRange: ['0deg', '360deg'],
          })}],
        },
      ]}
    />
  );
}

function HeartBurstAnimation({active, onComplete}: {active: boolean; onComplete: () => void}) {
  const hearts = useRef<FloatingHeartItem[]>([]);

  if (hearts.current.length === 0 && active) {
    for (let i = 0; i < 15; i++) {
      const angle = (Math.PI * 2 * i) / 15;
      const distance = 80 + Math.random() * 120;
      hearts.current.push({
        id: i,
        startX: Math.cos(angle) * distance,
        startY: Math.sin(angle) * distance,
        scale: 0.6 + Math.random() * 0.8,
        delay: Math.random() * 200,
      });
    }
  }

  if (!active) {return null;}

  return (
    <View style={styles.heartBurstContainer} pointerEvents="none">
      {hearts.current.map(heart => (
        <BurstHeart
          key={heart.id}
          heart={heart}
          onComplete={heart.id === hearts.current.length - 1 ? onComplete : undefined}
        />
      ))}
    </View>
  );
}

function BurstHeart({heart, onComplete}: {heart: FloatingHeartItem; onComplete?: () => void}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(heart.scale)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: heart.startX,
        duration: 1000,
        delay: heart.delay,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: heart.startY - 50,
        duration: 1000,
        delay: heart.delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 600,
        delay: heart.delay + 400,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0,
        duration: 1000,
        delay: heart.delay,
        useNativeDriver: true,
      }),
    ]).start(() => onComplete?.());
  }, [translateX, translateY, opacity, scale, heart, onComplete]);

  return (
    <Animated.Text
      style={[
        styles.burstHeart,
        {opacity, transform: [{translateX}, {translateY}, {scale}]},
      ]}>
      ❤️
    </Animated.Text>
  );
}

export default function SendHeartScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<HomeStackParamList, 'SendHeart'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'SendHeart'>>();
  const {elderId, elderName, steps = 0, stepGoal = 3000, goalType = 'đi bộ'} = route.params;
  const {familyId} = useFamilyStore();

  const [isSending, setIsSending] = useState<boolean>(false);
  const [sent, setSent] = useState<boolean>(false);
  const [showConfetti, setShowConfetti] = useState<boolean>(false);
  const reducedMotion = useReducedMotion();

  const heartScale = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef<Animated.CompositeAnimation | null>(null);

  const startPulse = useCallback(() => {
    pulseAnim.current = Animated.loop(
      Animated.sequence([
        Animated.timing(heartScale, {
          toValue: 1.15,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(heartScale, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnim.current.start();
  }, [heartScale]);

  useEffect(() => {
    startPulse();
    return () => {
      pulseAnim.current?.stop();
    };
  }, [startPulse]);

  const handleSendHeart = useCallback(async () => {
    if (isSending || sent || !familyId) {return;}

    try {
      setIsSending(true);

      await greetingService.sendGreeting(familyId, {
        receiver_id: elderId,
        content: `Một trái tim nhỏ, một niềm vui to cho ${elderName}! ❤️`,
        occasion: 'goal_achieved',
      });

      setSent(true);
      // Pháo giấy/tim bay là hiệu ứng toàn màn hình, quy mô lớn — đúng loại chuyển động
      // "Giảm chuyển động" của hệ điều hành nhắm tới nên bỏ qua khi cờ này bật, khác với
      // hiệu ứng nhỏ cục bộ (nhịp đập trái tim bên dưới) vẫn giữ nguyên.
      if (!reducedMotion) {setShowConfetti(true);}

      pulseAnim.current?.stop();
      Animated.sequence([
        Animated.timing(heartScale, {
          toValue: 1.4,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(heartScale, {
          toValue: 0.9,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.spring(heartScale, {
          toValue: 1,
          friction: 3,
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        toast.success(`Đã gửi tim! ${elderName} sẽ nhận được thông báo và thấy thật vui! ❤️`);
        navigation.goBack();
      }, 1500);
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể gửi tim'));
    } finally {
      setIsSending(false);
    }
  }, [isSending, sent, familyId, elderId, elderName, heartScale, navigation, reducedMotion]);

  const stepPercent = stepGoal > 0 ? Math.min(100, Math.round((steps / stepGoal) * 100)) : 0;

  return (
    <View style={styles.container}>
      <ConfettiAnimation active={showConfetti} />
      <HeartBurstAnimation
        active={sent && !reducedMotion}
        onComplete={() => {}}
      />

      <View style={styles.content}>
        <Icon name="sparkles-outline" size={64} color={Colors.primary} style={styles.celebrationEmoji} />
        <Text style={styles.celebrationTitle}>TUYỆT VỜI!</Text>

        <View style={styles.elderRow}>
          <Text style={styles.elderEmoji}>👴</Text>
          <Text style={styles.elderMessage}>
            {elderName} vừa hoàn thành{'\n'}
            mục tiêu {goalType} hôm nay!
          </Text>
        </View>

        <View style={styles.stepsCard}>
          <Icon name="walk-outline" size={40} color={Colors.primary} style={styles.stepIcon} />
          <Text style={styles.stepCount}>
            {steps.toLocaleString('vi-VN')} / {stepGoal.toLocaleString('vi-VN')} bước
          </Text>
          <View style={styles.progressBar}>
            <View
              style={[styles.progressFill, {width: `${stepPercent}%`}]}
            />
          </View>
          <Text style={styles.progressPercent}>
            {stepPercent}% hoàn thành
          </Text>
        </View>

        <TouchableOpacity
          style={styles.heartButtonOuter}
          onPress={handleSendHeart}
          disabled={isSending || sent}
          activeOpacity={0.7}>
          <Animated.View
            style={[
              styles.heartButton,
              {transform: [{scale: heartScale}]},
              sent && styles.heartButtonSent,
            ]}>
            {isSending ? (
              <ActivityIndicator size="large" color={Colors.white} />
            ) : (
              <Icon name={sent ? 'heart' : 'heart-outline'} size={40} color={Colors.white} />
            )}
          </Animated.View>
        </TouchableOpacity>

        <Text style={styles.heartLabel}>
          {sent ? 'Đã gửi tim!' : 'Thả tim'}
        </Text>

        <Text style={styles.footerMessage}>
          "Một trái tim nhỏ,{'\n'}
          một niềm vui to cho {elderName}!"
        </Text>

        {sent && (
          <Button
            title="QUAY LẠI"
            variant="outline"
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
  },
  celebrationEmoji: {
    marginBottom: Spacing.sm,
  },
  celebrationTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.primary,
    marginBottom: Spacing.lg,
    letterSpacing: 2,
  },
  elderRow: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  elderEmoji: {
    fontSize: 56,
    marginBottom: Spacing.sm,
  },
  elderMessage: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: 28,
  },
  stepsCard: {
    backgroundColor: Colors.background,
    borderRadius: 16,
    padding: Spacing.lg,
    width: '100%',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  stepIcon: {
    marginBottom: Spacing.sm,
  },
  stepCount: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  progressBar: {
    width: '100%',
    height: 10,
    backgroundColor: Colors.border,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: 5,
  },
  progressPercent: {
    fontSize: 14,
    color: Colors.success,
    fontWeight: '600',
  },
  heartButtonOuter: {
    marginBottom: Spacing.sm,
  },
  heartButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: Colors.danger,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  heartButtonSent: {
    backgroundColor: Colors.secondary,
    shadowColor: Colors.secondary,
  },
  heartLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  footerMessage: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    fontStyle: 'italic',
    marginBottom: Spacing.lg,
  },
  backButton: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  confettiContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  confettiPiece: {
    position: 'absolute',
    top: 0,
    borderRadius: 2,
  },
  heartBurstContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  burstHeart: {
    position: 'absolute',
    fontSize: 24,
  },
});
