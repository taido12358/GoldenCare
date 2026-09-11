import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import type {AuthScreenNavigationProp} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import {authService} from '../../services/authService';
import {useAuthStore} from '../../store/useAuthStore';
import Icon from '../../components/Icon';

interface CompleteProfileParams {
  role: 'grandchild' | 'elder';
  fontSize: 'normal' | 'large' | 'x-large';
}

const VIETNAMESE_NAME_REGEX =
  /^[a-zA-ZÀ-ỹẠ-Ỵà-ỹạ-ỵĂẮẰẲẴẶăắằẳẵặÂẤẦẨẪẬâấầẩẫậĐđÊẾỀỂỄỆêếềểễệÔỐỒỔỖỘôốồổỗộƠỚỜỞỠỢơớờởỡợƯỨỪỬỮỰưứừửữự\s]+$/;

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;

export default function CompleteProfileScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const route =
    useRoute<RouteProp<Record<string, CompleteProfileParams>, string>>();
  const {role, fontSize} = route.params;
  const {setUser} = useAuthStore();

  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedName = name.trim();
  const isNameValid =
    trimmedName.length >= MIN_NAME_LENGTH &&
    trimmedName.length <= MAX_NAME_LENGTH &&
    VIETNAMESE_NAME_REGEX.test(trimmedName);

  const isElder = role === 'elder';

  const handleSubmit = useCallback(async () => {
    if (!isNameValid || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await authService.updateProfile({
        name: trimmedName,
        role,
        font_size: fontSize,
      });

      if (response.data.success) {
        const updatedUser = response.data.data.user;
        setUser({
          id: updatedUser.id,
          name: updatedUser.name,
          phone: updatedUser.phone,
          email: updatedUser.email,
          avatar_url: updatedUser.avatar_url,
          role: updatedUser.role,
          font_size: updatedUser.font_size,
        });

        if (role === 'grandchild') {
          navigation.navigate('CreateFamily');
        } else {
          navigation.navigate('JoinFamily');
        }
      }
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: {status?: number; data?: {message?: string}};
      };
      setError(
        axiosErr?.response?.data?.message ||
          'Không thể lưu hồ sơ. Vui lòng thử lại.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [trimmedName, isNameValid, isSubmitting, role, fontSize, navigation, setUser]);

  const placeholderText =
    role === 'elder'
      ? 'vd: Ông Năm, Bà Hai...'
      : 'vd: Tuấn Anh, Minh...';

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

            <View style={styles.stepBadge}><Text style={styles.stepBadgeText}>Bước 2/3</Text></View>

            <Text style={[styles.title, isElder && styles.titleLarge]}>
              Bạn tên là gì?
            </Text>
            <Text style={[styles.subtitle, isElder && styles.subtitleLarge]}>
              Ông bà / cả nhà sẽ thấy tên này
            </Text>

            <View style={styles.inputWrapper}>
              <View
                style={[
                  styles.inputContainer,
                  isElder && styles.inputContainerLarge,
                  error !== null && styles.inputContainerError,
                ]}>
                <Icon
                  name="person-outline"
                  color={Colors.primary}
                  size={isElder ? 28 : 20}
                  style={[styles.inputIcon, isElder && styles.inputIconLarge]}
                />
                <TextInput
                  style={[
                    styles.textInput,
                    isElder && styles.textInputLarge,
                  ]}
                  value={name}
                  onChangeText={text => {
                    setName(text);
                    setError(null);
                  }}
                  placeholder={placeholderText}
                  placeholderTextColor={Colors.textLight}
                  maxLength={MAX_NAME_LENGTH}
                  autoFocus
                  editable={!isSubmitting}
                />
              </View>
              {name.length > 0 && !isNameValid && (
                <Text style={styles.hintText}>
                  Tên phải có ít nhất {MIN_NAME_LENGTH} ký tự, chỉ bao gồm chữ
                  cái và dấu tiếng Việt
                </Text>
              )}
            </View>

            {error !== null && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.buttonContainer}>
              <Button
                title="TIẾP TỤC"
                onPress={handleSubmit}
                disabled={!isNameValid}
                loading={isSubmitting}
                variant="primary"
              />
            </View>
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
  stepBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: Spacing.md,
  },
  stepBadgeText: {fontSize: 12, fontWeight: '700', color: Colors.primary},
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  titleLarge: {
    fontSize: 34,
    marginBottom: Spacing.md,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  subtitleLarge: {
    fontSize: 20,
    lineHeight: 28,
    marginBottom: Spacing.xxl,
  },
  inputWrapper: {
    marginBottom: Spacing.lg,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
  },
  inputContainerLarge: {
    height: 60,
    borderRadius: 16,
  },
  inputContainerError: {
    borderColor: Colors.danger,
  },
  inputIcon: {
    fontSize: 20,
    marginRight: Spacing.sm,
  },
  inputIconLarge: {
    fontSize: 28,
    marginRight: Spacing.md,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.textPrimary,
    paddingVertical: 14,
  },
  textInputLarge: {
    fontSize: 20,
    paddingVertical: 16,
  },
  hintText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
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
  },
});
