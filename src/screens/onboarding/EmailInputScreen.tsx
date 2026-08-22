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
import type {AuthScreenNavigationProp} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import {authService} from '../../services/authService';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailInputScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleaned = email.trim().toLowerCase();
  const isValid = EMAIL_RE.test(cleaned);
  const isDisabled = !isValid || isSubmitting;

  const handleSubmit = useCallback(async () => {
    if (isDisabled) {
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await authService.requestEmailOtp(cleaned);
      if (response.data.success) {
        navigation.navigate('EmailOTPVerify', {
          email: cleaned,
          expiresInSeconds: response.data.data.expires_in_seconds,
        });
      } else {
        setError('Không thể gửi mã. Vui lòng thử lại.');
      }
    } catch (err: unknown) {
      const axiosErr = err as {response?: {status?: number; data?: {error?: string}}};
      if (axiosErr?.response?.status === 500) {
        setError('Máy chủ chưa bật gửi email. Vui lòng dùng số điện thoại.');
      } else {
        setError(axiosErr?.response?.data?.error || 'Có lỗi xảy ra. Vui lòng thử lại.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [cleaned, isDisabled, navigation]);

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

            <Text style={styles.title}>Đăng nhập bằng email</Text>
            <Text style={styles.subtitle}>
              Nhập email của bạn để{'\n'}nhận mã xác nhận
            </Text>

            <TextInput
              style={styles.emailInput}
              value={email}
              onChangeText={text => {
                setEmail(text);
                setError(null);
              }}
              placeholder="ban@example.com"
              placeholderTextColor={Colors.textLight}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              editable={!isSubmitting}
            />

            {error !== null && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.buttonContainer}>
              <Button
                title={isSubmitting ? '' : 'GỬI MÃ QUA EMAIL'}
                onPress={handleSubmit}
                disabled={isDisabled}
                loading={isSubmitting}
                variant="primary"
              />
            </View>

            <TouchableOpacity onPress={() => navigation.navigate('PhoneInput')}>
              <Text style={styles.altLink}>Dùng số điện thoại thay thế</Text>
            </TouchableOpacity>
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
  emailInput: {
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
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
  altLink: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
    textAlign: 'center',
  },
});
