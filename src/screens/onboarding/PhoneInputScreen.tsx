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
      const axiosErr = err as {response?: {status?: number; data?: {message?: string}}};
      if (axiosErr?.response?.status === 429) {
        setError('Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.');
      } else {
        setError(
          axiosErr?.response?.data?.message ||
            'Có lỗi xảy ra. Vui lòng thử lại.',
        );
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
      const axiosErr = err as {response?: {data?: {error?: string}}};
      setError(
        axiosErr?.response?.data?.error ||
          (err instanceof Error ? err.message : 'Không đăng nhập được bằng Google.'),
      );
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
          keyboardShouldPersistTaps="handled">
          <FadeInView style={styles.container}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}>
              <Text style={styles.backText}>← Quay lại</Text>
            </TouchableOpacity>

            <Text style={styles.title}>Đăng nhập</Text>
            <Text style={styles.subtitle}>
              Nhập số điện thoại của bạn để{'\n'}nhận mã xác nhận
            </Text>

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
                title={isSubmitting ? '' : 'GỬI MÃ XÁC NHẬN'}
                onPress={handleSubmit}
                disabled={isDisabled}
                loading={isSubmitting}
                variant="primary"
              />
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>hoặc</Text>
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
              <Text style={styles.emailLinkText}>✉️  Đăng nhập bằng email</Text>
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
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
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
