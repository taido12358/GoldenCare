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
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

const OTP_LENGTH = 6;
const INITIAL_COUNTDOWN = 300;
const MAX_ATTEMPTS = 3;

interface OTPVerifyParams {
  phone: string;
  // Optional — khớp với route type ở AuthStackParamList (mặc định INITIAL_COUNTDOWN).
  expiresInSeconds?: number;
}

export default function OTPVerifyScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const route = useRoute<RouteProp<Record<string, OTPVerifyParams>, string>>();
  const {login} = useAuthStore();
  const {phone, expiresInSeconds} = route.params;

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
  // Ref để handleOtpChange luôn gọi verifyOtp mới nhất, tránh stale closure.
  const verifyOtpRef = useRef<(code: string) => void>(() => {});

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCountdown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Lock timer (after 3 failed attempts)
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
      Animated.timing(shakeAnimation, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: -10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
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

      // Auto-focus next input
      if (digit && index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      // Auto-submit when all 6 digits are filled
      if (newOtp.every(d => d !== '')) {
        const fullOtp = newOtp.join('');
        // Dùng ref để luôn gọi phiên bản verifyOtp mới nhất, tránh stale closure.
        setTimeout(() => verifyOtpRef.current(fullOtp), 300);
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

  const verifyOtp = useCallback(
    async (otpCode: string) => {
      if (isLocked || isVerifying) {
        return;
      }

      setIsVerifying(true);
      setError(null);

      try {
        const response = await authService.verifyOtp(phone, otpCode);
        if (response.data.success) {
          const data = response.data.data;
          login(
            {
              id: data.user.id,
              phone: data.user.phone,
              name: data.user.name,
              email: null,
              avatar_url: data.user.avatar_url ?? null,
              role: data.user.role,
              font_size: data.user.font_size ?? (data.user.role === 'elder' ? 'x-large' : 'normal'),
            },
            data.access_token,
            data.refresh_token,
          );

          if (data.is_new_user) {
            navigation.reset({
              index: 0,
              routes: [{name: 'RoleSelection'}],
            });
          } else {
            // Người dùng cũ: nạp gia đình từ server (có thể đang cài lại app).
            const hasFamily = await loadMyFamily();
            if (hasFamily) {
              // 'Main' nằm ở RootStack — reset trên navigator cha để xoá luồng Auth.
              navigation.getParent<RootScreenNavigationProp>()?.reset({
                index: 0,
                routes: [{name: 'Main'}],
              });
            } else {
              // Có tài khoản nhưng chưa thuộc nhóm nào → tạo/tham gia nhóm.
              navigation.reset({
                index: 0,
                routes: [{name: 'RoleSelection'}],
              });
            }
          }
        }
      } catch (err: unknown) {
        // Bug thật: nhánh else trước đây đọc sai tên field (data.message thay vì data.error —
        // server dùng {success, error}, xem convention chung ở utils/errorMessage.ts) nên các
        // thông điệp cụ thể của server bị mất, chỉ còn "Có lỗi xảy ra..." chung chung. Dùng
        // getFriendlyErrorMessage cho nhánh này; giữ nguyên logic đếm số lần thử sai (400) và mã
        // hết hạn (410) vì đó là UX chủ đích riêng của client, không phải bug.
        const axiosErr = err as {response?: {status?: number}};
        if (axiosErr?.response?.status === 410) {
          // Code expired
          setError('Mã xác nhận đã hết hạn. Vui lòng yêu cầu mã mới.');
        } else if (axiosErr?.response?.status === 400) {
          const newAttempts = attempts + 1;
          setAttempts(newAttempts);
          triggerShake();
          setOtp(Array(OTP_LENGTH).fill(''));

          if (newAttempts >= MAX_ATTEMPTS) {
            setIsLocked(true);
            setLockTimer(60);
            setError(
              'Bạn đã nhập sai quá 3 lần. Vui lòng thử lại sau 60 giây.',
            );
          } else {
            setError(
              `Mã xác nhận không đúng. Còn ${MAX_ATTEMPTS - newAttempts} lần thử.`,
            );
          }

          // Refocus first input
          inputRefs.current[0]?.focus();
        } else {
          setError(getFriendlyErrorMessage(err, 'Có lỗi xảy ra. Vui lòng thử lại.'));
        }
      } finally {
        setIsVerifying(false);
      }
    },
    [isLocked, isVerifying, phone, login, navigation, attempts, triggerShake],
  );
  // Cập nhật ref mỗi khi verifyOtp thay đổi để handleOtpChange luôn gọi đúng phiên bản.
  verifyOtpRef.current = verifyOtp;

  const handleResend = useCallback(async () => {
    // isResending chặn bấm trùng trong lúc request đang bay — trước đây không có cờ
    // này, chỉ chặn theo countdown/isLocked/isVerifying (không phải trạng thái của
    // chính request gửi lại), nên bấm 2 lần liên tiếp lúc countdown vừa về 0 sẽ bắn
    // 2 request gửi OTP giống hệt nhau.
    if (countdown > 0 || isLocked || isVerifying || isResending) {
      return;
    }

    setError(null);
    setIsResending(true);

    try {
      const response = await authService.requestOtp(phone);
      if (response.data.success) {
        setCountdown(response.data.data.expires_in_seconds || INITIAL_COUNTDOWN);
        setOtp(Array(OTP_LENGTH).fill(''));
        inputRefs.current[0]?.focus();
      }
    } catch (err: unknown) {
      // Rate limiter (middleware/rateLimit.ts) trả lỗi 429 dạng {error: string}, khác
      // với field "message" các lỗi 400/410 ở trên dùng — đọc đúng field mới hiện được
      // thông điệp cooldown thật từ server thay vì rơi về câu chung chung.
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
  }, [countdown, isLocked, isVerifying, isResending, phone]);

  const formatCountdown = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const allDigitsFilled = otp.every(d => d !== '');

  const formatPhoneDisplay = (raw: string): string => {
    if (raw.length === 10) {
      return `${raw.slice(0, 4)} ${raw.slice(4, 7)} ${raw.slice(7)}`;
    }
    return raw;
  };

  return (
    <SafeAreaView style={styles.safe}>
      <FadeInView style={styles.container}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Sửa SĐT</Text>
        </TouchableOpacity>

        <FadeInView delay={60} pop style={styles.iconWrap}>
          <View style={styles.iconCircle}>
            <Icon name="shield-checkmark-outline" color={Colors.primary} size={30} style={styles.iconEmoji} />
          </View>
        </FadeInView>

        <Text style={styles.title}>Xác nhận mã OTP</Text>
        <Text style={styles.subtitle}>
          Mã gồm 6 số đã gửi đến{'\n'}
          <Text style={styles.phoneText}>{formatPhoneDisplay(phone)}</Text>
        </Text>

        <Animated.View
          style={[
            styles.otpRow,
            {transform: [{translateX: shakeAnimation}]},
          ]}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={ref => {
                inputRefs.current[index] = ref;
              }}
              style={[styles.otpInput, isLocked && styles.otpInputLocked]}
              value={digit}
              onChangeText={text => handleOtpChange(index, text)}
              onKeyPress={({nativeEvent}) =>
                handleKeyPress(index, nativeEvent.key)
              }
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
            <TouchableOpacity
              onPress={handleResend}
              disabled={isLocked || isVerifying || isResending}>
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
            <Text style={styles.lockedText}>
              Vui lòng đợi {lockTimer} giây
            </Text>
          </View>
        ) : (
          <View style={styles.buttonContainer}>
            <Button
              title="Xác nhận tài khoản →"
              onPress={() => verifyOtp(otp.join(''))}
              disabled={!allDigitsFilled || isLocked}
              loading={isVerifying}
              variant="primary"
            />
          </View>
        )}

        <Text style={styles.securityNote}>
          <Icon name="lock-closed-outline" color={Colors.textMuted} size={12} /> Bảo mật thông tin tài khoản của bạn
        </Text>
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
  iconWrap: {alignItems: 'center', marginBottom: Spacing.lg},
  iconCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.primaryLight,
  },
  iconEmoji: {fontSize: 30},
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  phoneText: {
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
  securityNote: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
