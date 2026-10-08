import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Animated,
} from 'react-native';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import type {
  AuthScreenNavigationProp,
  RootScreenNavigationProp,
} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import {authService} from '../../services/authService';
import {useAuthStore} from '../../store/useAuthStore';
import {loadMyFamily} from '../../store/loadFamily';

const OTP_LENGTH = 6;
const INITIAL_COUNTDOWN = 300;
const MAX_ATTEMPTS = 3;

interface EmailOTPParams {
  email: string;
  expiresInSeconds?: number;
}

export default function EmailOTPVerifyScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const route = useRoute<RouteProp<Record<string, EmailOTPParams>, string>>();
  const {login} = useAuthStore();
  const {email, expiresInSeconds} = route.params;

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [countdown, setCountdown] = useState(expiresInSeconds || INITIAL_COUNTDOWN);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lockTimer, setLockTimer] = useState(0);
  const [isResending, setIsResending] = useState(false);

  const inputRefs = useRef<(TextInput | null)[]>([]);
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const verifyRef = useRef<(code: string) => void>(() => {});

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }
    const timer = setInterval(() => setCountdown(p => (p > 0 ? p - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    if (!isLocked || lockTimer <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setLockTimer(prev => {
        if (prev <= 1) {
          setIsLocked(false);
          setAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isLocked, lockTimer]);

  const triggerShake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnimation, {toValue: 10, duration: 50, useNativeDriver: true}),
      Animated.timing(shakeAnimation, {toValue: -10, duration: 50, useNativeDriver: true}),
      Animated.timing(shakeAnimation, {toValue: 10, duration: 50, useNativeDriver: true}),
      Animated.timing(shakeAnimation, {toValue: 0, duration: 50, useNativeDriver: true}),
    ]).start();
  }, [shakeAnimation]);

  const handleOtpChange = useCallback(
    (index: number, value: string) => {
      if (isLocked || isVerifying) {
        return;
      }
      const digit = value.replace(/\D/g, '').slice(-1);
      const newOtp = [...otp];
      newOtp[index] = digit;
      setOtp(newOtp);
      setError(null);
      if (digit && index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }
      if (newOtp.every(d => d !== '')) {
        const full = newOtp.join('');
        setTimeout(() => verifyRef.current(full), 300);
      }
    },
    [otp, isLocked, isVerifying],
  );

  const handleKeyPress = useCallback(
    (index: number, key: string) => {
      if (key === 'Backspace' && !otp[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    },
    [otp],
  );

  const verify = useCallback(
    async (otpCode: string) => {
      if (isLocked || isVerifying) {
        return;
      }
      setIsVerifying(true);
      setError(null);
      try {
        const response = await authService.verifyEmailOtp(email, otpCode);
        if (response.data.success) {
          const data = response.data.data;
          login(
            {
              id: data.user.id,
              phone: data.user.phone,
              name: data.user.name,
              email: data.user.email ?? email,
              avatar_url: data.user.avatar_url ?? null,
              birth_date: data.user.birth_date ?? null,
              role: data.user.role,
              font_size: data.user.role === 'elder' ? 'x-large' : 'normal',
            },
            data.access_token,
            data.refresh_token,
          );

          if (data.is_new_user) {
            navigation.reset({index: 0, routes: [{name: 'RoleSelection'}]});
          } else {
            const hasFamily = await loadMyFamily();
            if (hasFamily) {
              navigation.getParent<RootScreenNavigationProp>()?.reset({
                index: 0,
                routes: [{name: 'Main'}],
              });
            } else {
              navigation.reset({index: 0, routes: [{name: 'RoleSelection'}]});
            }
          }
        }
      } catch (err: unknown) {
        const axiosErr = err as {response?: {status?: number; data?: {error?: string}}};
        if (axiosErr?.response?.status === 400) {
          const newAttempts = attempts + 1;
          setAttempts(newAttempts);
          triggerShake();
          setOtp(Array(OTP_LENGTH).fill(''));
          if (newAttempts >= MAX_ATTEMPTS) {
            setIsLocked(true);
            setLockTimer(60);
            setError('Bạn đã nhập sai quá 3 lần. Vui lòng thử lại sau 60 giây.');
          } else {
            setError(`Mã không đúng. Còn ${MAX_ATTEMPTS - newAttempts} lần thử.`);
          }
          inputRefs.current[0]?.focus();
        } else {
          setError(axiosErr?.response?.data?.error || 'Có lỗi xảy ra. Vui lòng thử lại.');
        }
      } finally {
        setIsVerifying(false);
      }
    },
    [isLocked, isVerifying, email, login, navigation, attempts, triggerShake],
  );
  verifyRef.current = verify;

  const handleResend = useCallback(async () => {
    // isResending chặn bấm trùng trong lúc request đang bay — xem ghi chú tương tự
    // ở OTPVerifyScreen.tsx (bản SĐT).
    if (countdown > 0 || isLocked || isVerifying || isResending) {
      return;
    }
    setError(null);
    setIsResending(true);
    try {
      const response = await authService.requestEmailOtp(email);
      if (response.data.success) {
        setCountdown(response.data.data.expires_in_seconds || INITIAL_COUNTDOWN);
        setOtp(Array(OTP_LENGTH).fill(''));
        inputRefs.current[0]?.focus();
      }
    } catch (err: unknown) {
      const axiosErr = err as {response?: {status?: number; data?: {error?: string}}};
      if (axiosErr?.response?.status === 429) {
        setError(
          axiosErr.response.data?.error ||
            'Bạn đã yêu cầu gửi lại mã quá nhiều lần. Vui lòng thử lại sau ít phút.',
        );
      } else {
        setError('Không thể gửi lại mã. Vui lòng thử lại sau.');
      }
    } finally {
      setIsResending(false);
    }
  }, [countdown, isLocked, isVerifying, isResending, email]);

  const formatCountdown = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const allDigitsFilled = otp.every(d => d !== '');

  return (
    <SafeAreaView style={styles.safe}>
      <FadeInView style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Sửa email</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Nhập mã xác nhận</Text>
        <Text style={styles.subtitle}>
          Mã gồm 6 số đã gửi đến{'\n'}
          <Text style={styles.emailText}>{email}</Text>
        </Text>

        <Animated.View
          style={[styles.otpRow, {transform: [{translateX: shakeAnimation}]}]}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={ref => {
                inputRefs.current[index] = ref;
              }}
              style={[styles.otpInput, isLocked && styles.otpInputLocked]}
              value={digit}
              onChangeText={text => handleOtpChange(index, text)}
              onKeyPress={({nativeEvent}) => handleKeyPress(index, nativeEvent.key)}
              keyboardType="numeric"
              maxLength={1}
              editable={!isLocked && !isVerifying}
              selectTextOnFocus
              caretHidden
            />
          ))}
        </Animated.View>

        {error !== null && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.resendContainer}>
          {countdown > 0 ? (
            <Text style={styles.resendDisabled}>
              Chưa nhận được mã? Gửi lại ({formatCountdown(countdown)})
            </Text>
          ) : (
            <TouchableOpacity onPress={handleResend} disabled={isLocked || isVerifying || isResending}>
              <Text
                style={[
                  styles.resendActive,
                  (isLocked || isVerifying || isResending) && styles.resendDisabled,
                ]}>
                {isResending ? 'Đang gửi lại...' : 'Gửi lại mã xác nhận'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {isLocked && lockTimer > 0 ? (
          <View style={styles.lockedContainer}>
            <Text style={styles.lockedText}>Vui lòng đợi {lockTimer} giây</Text>
          </View>
        ) : (
          <View style={styles.buttonContainer}>
            <Button
              title="XÁC NHẬN"
              onPress={() => verify(otp.join(''))}
              disabled={!allDigitsFilled || isLocked}
              loading={isVerifying}
              variant="primary"
            />
          </View>
        )}
      </FadeInView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  backText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '500',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  emailText: {
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  otpInput: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.white,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  otpInputLocked: {
    backgroundColor: Colors.background,
    borderColor: Colors.textLight,
  },
  errorContainer: {
    backgroundColor: Colors.danger + '15',
    padding: Spacing.md,
    borderRadius: 8,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  resendContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  resendDisabled: {
    fontSize: 14,
    color: Colors.textLight,
  },
  resendActive: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  lockedContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  lockedText: {
    fontSize: 14,
    color: Colors.danger,
    fontWeight: '500',
  },
  buttonContainer: {
    marginTop: Spacing.sm,
  },
});
