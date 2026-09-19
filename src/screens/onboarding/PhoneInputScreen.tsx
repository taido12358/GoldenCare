import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {
  AuthScreenNavigationProp,
  RootScreenNavigationProp,
} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import {authService} from '../../services/authService';
import {signInWithGoogle, isGoogleSignInAvailable} from '../../services/googleSignIn';
import {useAuthStore} from '../../store/useAuthStore';
import {loadMyFamily} from '../../store/loadFamily';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import Icon from '../../components/Icon';

const VALID_VIETNAM_PREFIXES = [
  '03', '05', '07', '08', '09',
];


function formatPhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 4) {
    return digits;
  }
  if (digits.length <= 7) {
    return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  }
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

function isValidVietnamPhone(digits: string): boolean {
  if (digits.length !== 10) {
    return false;
  }
  const prefix = digits.slice(0, 2);
  return VALID_VIETNAM_PREFIXES.includes(prefix);
}

export default function PhoneInputScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const login = useAuthStore(s => s.login);
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawDigits = phone.replace(/\D/g, '');
  const isValid = isValidVietnamPhone(rawDigits);
  const isDisabled = !isValid || isSubmitting;

  const handlePhoneChange = useCallback((text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 10);
    setPhone(formatPhoneNumber(digits));
    setError(null);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (isDisabled) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await authService.requestOtp(rawDigits);
      if (response.data.success) {
        navigation.navigate('OTPVerify', {
          phone: rawDigits,
          expiresInSeconds: response.data.data.expires_in_seconds,
        });
      } else {
        setError('Không thể gửi mã xác nhận. Vui lòng thử lại.');
      }
    } catch (err: unknown) {
      // Bug thật: nhánh else trước đây đọc sai tên field (data.message thay vì data.error — server
      // dùng {success, error}, xem convention chung ở utils/errorMessage.ts) nên các thông điệp cụ
      // thể của server (vd "Số điện thoại không hợp lệ") bị mất, chỉ còn "Có lỗi xảy ra..." chung
      // chung. Dùng getFriendlyErrorMessage đã import sẵn trong file này (đang dùng đúng cho nhánh
      // Google login bên dưới) thay vì tự đọc field sai.
      const axiosErr = err as {response?: {status?: number}};
      if (axiosErr?.response?.status === 429) {
        setError('Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.');
      } else {
        setError(getFriendlyErrorMessage(err, 'Có lỗi xảy ra. Vui lòng thử lại.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [rawDigits, isDisabled, navigation]);

  // Đăng nhập Google: lấy idToken native → đổi lấy phiên ở server → vào app
  // theo cùng luồng với OTP (người mới → chọn vai trò; người cũ → nạp gia đình).
  const handleGoogleLogin = useCallback(async () => {
    if (isGoogleLoading || isSubmitting) {
      return;
    }
    setIsGoogleLoading(true);
    setError(null);

    try {
      const idToken = await signInWithGoogle();
      if (!idToken) {
        return; // người dùng tự huỷ hộp thoại — không phải lỗi
      }

      const response = await authService.loginWithGoogle(idToken);
      if (!response.data.success) {
        setError('Đăng nhập Google thất bại. Vui lòng thử lại.');
        return;
      }

      const data = response.data.data;
      login(
        {
          id: data.user.id,
          phone: data.user.phone,
          name: data.user.name,
          email: data.user.email ?? null,
          avatar_url: data.user.avatar_url ?? null,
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
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không đăng nhập được bằng Google.'));
    } finally {
      setIsGoogleLoading(false);
    }
  }, [isGoogleLoading, isSubmitting, login, navigation]);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* ── Header gradient — logo + tên app ── */}
          <FadeInView style={styles.hero}>
            <View style={styles.heroBg}>
              <View style={styles.glowOne} />
              <View style={styles.glowTwo} />
            </View>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Quay lại">
              <Text style={styles.backText}>← Quay lại</Text>
            </TouchableOpacity>
            <View style={styles.heroBrand}>
              <View style={styles.logoCircle}>
                <Icon name="home" color={Colors.white} size={20} style={styles.logoEmoji} />
              </View>
              <Text style={styles.logoText}>Golden Memories</Text>
            </View>
            <Text style={styles.heroTagline}>Gắn kết yêu thương · Trọn vẹn từng thế hệ</Text>
          </FadeInView>

          {/* ── Card đăng nhập ── */}
          <FadeInView delay={90} style={styles.card}>
            <Text style={styles.title}>Đăng nhập</Text>
            <Text style={styles.subtitle}>
              Nhập số điện thoại của bạn để{'\n'}nhận mã xác nhận
            </Text>

            <Text style={styles.fieldLabel}>Số điện thoại</Text>
            <View style={styles.phoneInputRow}>
              <View style={styles.prefixContainer}>
                <Text style={styles.flag}>🇻🇳</Text>
                <Text style={styles.prefix}>+84</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                value={phone}
                onChangeText={handlePhoneChange}
                placeholder="0901234567"
                placeholderTextColor={Colors.textLight}
                keyboardType="numeric"
                maxLength={13}
                autoFocus
                editable={!isSubmitting}
              />
            </View>

            {error !== null && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.buttonContainer}>
              <Button
                title={isSubmitting ? '' : 'Gửi mã xác nhận →'}
                onPress={handleSubmit}
                disabled={isDisabled}
                loading={isSubmitting}
                variant="primary"
              />
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>hoặc tiếp tục với</Text>
              <View style={styles.dividerLine} />
            </View>

            {isGoogleSignInAvailable && (
              <TouchableOpacity
                style={styles.googleButton}
                onPress={handleGoogleLogin}
                disabled={isGoogleLoading || isSubmitting}
                activeOpacity={0.8}>
                <Text style={styles.googleIcon}>G</Text>
                <Text style={styles.googleButtonText}>
                  {isGoogleLoading ? 'Đang đăng nhập...' : 'Đăng nhập bằng Google'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.emailLinkButton}
              onPress={() => navigation.navigate('EmailInput')}>
              <Text style={styles.emailLinkText}>
                <Icon name="mail-outline" color={Colors.primary} size={15} />{'  '}Đăng nhập bằng email
              </Text>
            </TouchableOpacity>

            <Text style={styles.termsText}>
              Bằng cách tiếp tục, bạn đồng ý với{' '}
              <Text style={styles.termsLink}>Điều khoản & Chính sách bảo mật</Text>
            </Text>
          </FadeInView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },

  // Hero gradient header
  hero: {position: 'relative', paddingHorizontal: Spacing.lg, paddingTop: 8, paddingBottom: 28},
  heroBg: {
    position: 'absolute', inset: 0,
    backgroundColor: Colors.primary,
    overflow: 'hidden',
  },
  glowOne: {
    position: 'absolute', top: -50, right: -30,
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: Colors.primaryGlow,
  },
  glowTwo: {
    position: 'absolute', bottom: -60, left: -40,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: Colors.glowSoft,
  },
  backButton: {alignSelf: 'flex-start', paddingVertical: Spacing.sm},
  backText: {fontSize: 15, color: Colors.white, fontWeight: '600'},
  heroBrand: {flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md},
  logoCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.overlayOnDark,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  logoEmoji: {fontSize: 20},
  logoText: {fontSize: 20, fontWeight: '800', color: Colors.white, letterSpacing: 0.2},
  heroTagline: {fontSize: 13, color: Colors.primaryLight, marginTop: 8, fontWeight: '500'},

  // Card
  card: {
    flex: 1,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    marginTop: -18,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  fieldLabel: {fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6},
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  prefixContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: Spacing.sm,
  },
  flag: {
    fontSize: 18,
    marginRight: Spacing.xs,
  },
  prefix: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  phoneInput: {
    flex: 1,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: 1,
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
  buttonContainer: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    minHeight: 52,
    marginBottom: Spacing.sm,
  },
  googleIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  emailLinkButton: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  emailLinkText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  termsText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  termsLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
});
