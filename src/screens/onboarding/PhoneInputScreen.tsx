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
import {authService} from '../../services/authService';
import {devLogin, DevRole} from '../../store/devLogin';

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
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawDigits = phone.replace(/\D/g, '');
  const isValid = isValidVietnamPhone(rawDigits);
  const isDisabled = !isValid || isSubmitting;

  const handlePhoneChange = useCallback((text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 10);
    setPhone(formatPhoneNumber(digits));
    setError(null);
  }, []);

  // Đăng nhập DEV: bỏ qua OTP, tạo phiên + gia đình giả rồi vào thẳng app.
  const handleDevLogin = useCallback(
    (role: DevRole) => {
      devLogin(role);
      navigation.getParent<RootScreenNavigationProp>()?.reset({
        index: 0,
        routes: [{name: 'Main'}],
      });
    },
    [navigation],
  );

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

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            {navigation.canGoBack() && (
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => navigation.goBack()}>
                <Text style={styles.backText}>← Quay lại</Text>
              </TouchableOpacity>
            )}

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

            <Text style={styles.termsText}>
              Bằng cách tiếp tục, bạn đồng ý với{' '}
              <Text style={styles.termsLink}>Điều khoản & Chính sách bảo mật</Text>
            </Text>

            {__DEV__ && (
              <View style={styles.devBox}>
                <Text style={styles.devTitle}>⚙️ Chế độ DEV (không cần OTP)</Text>
                <View style={styles.devButtons}>
                  <TouchableOpacity
                    style={styles.devButton}
                    onPress={() => handleDevLogin('grandchild')}>
                    <Text style={styles.devButtonText}>Vào vai Con cháu</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.devButton}
                    onPress={() => handleDevLogin('elder')}>
                    <Text style={styles.devButtonText}>Vào vai Ông/Bà</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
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
  devBox: {
    marginTop: Spacing.xl,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceHover,
  },
  devTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  devButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  devButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
  },
  devButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primaryDark,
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
    marginBottom: Spacing.lg,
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
