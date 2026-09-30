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
  Alert,
  Image,
} from 'react-native';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import type {AuthScreenNavigationProp} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import {authService, type UserRole} from '../../services/authService';
import {useAuthStore} from '../../store/useAuthStore';
import Icon from '../../components/Icon';
import {pickFromLibrary, takePhoto, type PickedPhoto} from '../../services/photoService';
import {toast} from '../../store/useToastStore';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

interface CompleteProfileParams {
  role: UserRole;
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
  // YYYY-MM-DD, tự do gõ — cùng định dạng đơn giản ProfileScreen đang dùng (không có
  // date-picker native trong app). Không thêm trường "Giới tính" như Figma vì backend
  // (authService/User model) chưa có cột nào cho giới tính — tránh làm 1 ô nhìn như lưu
  // được nhưng thực ra rơi mất khi gọi API.
  const [birthDate, setBirthDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Chưa có familyId ở bước này (family được tạo/tham gia ở bước SAU) nên chưa thể
  // upload lên storage ngay (uploadAvatar cần family_id để tính quota) — chỉ giữ ảnh
  // đã chọn tạm ở local URI, đẩy qua CreateFamily/JoinFamily để upload sau khi có familyId.
  const [pendingAvatar, setPendingAvatar] = useState<PickedPhoto | null>(null);
  const [pickingAvatar, setPickingAvatar] = useState(false);

  const trimmedName = name.trim();
  const isNameValid =
    trimmedName.length >= MIN_NAME_LENGTH &&
    trimmedName.length <= MAX_NAME_LENGTH &&
    VIETNAMESE_NAME_REGEX.test(trimmedName);

  const isElder = role === 'elder';

  const handlePickAvatar = useCallback(() => {
    Alert.alert(
      'Thêm ảnh đại diện',
      'Chọn ảnh từ thư viện hoặc chụp ảnh mới',
      [
        {text: 'Huỷ', style: 'cancel'},
        {
          text: 'Chụp ảnh',
          onPress: async () => {
            try {
              setPickingAvatar(true);
              const photo = await takePhoto();
              if (photo) {setPendingAvatar(photo);}
            } catch (err: unknown) {
              toast.error(getFriendlyErrorMessage(err, 'Không mở được camera'));
            } finally {
              setPickingAvatar(false);
            }
          },
        },
        {
          text: 'Thư viện',
          onPress: async () => {
            try {
              setPickingAvatar(true);
              const photos = await pickFromLibrary(1);
              if (photos[0]) {setPendingAvatar(photos[0]);}
            } catch (err: unknown) {
              toast.error(getFriendlyErrorMessage(err, 'Không mở được thư viện ảnh'));
            } finally {
              setPickingAvatar(false);
            }
          },
        },
      ],
    );
  }, []);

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
        birth_date: birthDate.trim() || null,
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

        // Con cháu và Bố mẹ là người thiết lập gia đình; Ông bà thường vào gia đình có sẵn.
        if (role !== 'elder') {
          navigation.navigate('CreateFamily', {pendingAvatar: pendingAvatar ?? undefined});
        } else {
          navigation.navigate('JoinFamily', {pendingAvatar: pendingAvatar ?? undefined});
        }
      }
    } catch (err: unknown) {
      // Bug thật (cùng lớp lỗi vừa sửa ở JoinFamilyScreen.tsx/OTPVerifyScreen.tsx/
      // PhoneInputScreen.tsx): đọc sai tên field (data.message thay vì data.error — server dùng
      // {success, error}), làm mất thông điệp cụ thể server trả về. Dùng getFriendlyErrorMessage
      // đã import sẵn trong file (đang dùng đúng cho lỗi camera/thư viện ảnh phía trên).
      setError(getFriendlyErrorMessage(err, 'Không thể lưu hồ sơ. Vui lòng thử lại.'));
    } finally {
      setIsSubmitting(false);
    }
  }, [trimmedName, isNameValid, isSubmitting, role, fontSize, navigation, setUser, pendingAvatar, birthDate]);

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

            <TouchableOpacity
              style={styles.avatarPicker}
              activeOpacity={0.8}
              onPress={handlePickAvatar}
              disabled={pickingAvatar}
              accessibilityLabel="Thêm ảnh đại diện">
              <View style={[styles.avatarCircle, isElder && styles.avatarCircleLarge]}>
                {pendingAvatar ? (
                  <Image source={{uri: pendingAvatar.uri}} style={styles.avatarImage} />
                ) : (
                  <Icon name="person" size={isElder ? 44 : 34} color={Colors.primary} />
                )}
                <View style={styles.avatarCameraBadge}>
                  <Icon name="camera" size={14} color={Colors.white} />
                </View>
              </View>
              <Text style={styles.avatarPickerLabel}>
                {pendingAvatar ? 'Đổi ảnh đại diện' : 'Thêm ảnh đại diện'}
              </Text>
            </TouchableOpacity>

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

            <View style={styles.inputWrapper}>
              <Text style={[styles.fieldLabel, isElder && styles.fieldLabelLarge]}>
                Ngày sinh (không bắt buộc)
              </Text>
              <View style={[styles.inputContainer, isElder && styles.inputContainerLarge]}>
                <Icon
                  name="calendar-outline"
                  color={Colors.primary}
                  size={isElder ? 28 : 20}
                  style={[styles.inputIcon, isElder && styles.inputIconLarge]}
                />
                <TextInput
                  style={[styles.textInput, isElder && styles.textInputLarge]}
                  value={birthDate}
                  onChangeText={setBirthDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={Colors.textLight}
                  editable={!isSubmitting}
                />
              </View>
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
  avatarPicker: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  avatarCircle: {
    width: 84,
    height: 84,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarCircleLarge: {
    width: 104,
    height: 104,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.background,
  },
  avatarPickerLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: Spacing.sm,
  },
  inputWrapper: {
    marginBottom: Spacing.lg,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  fieldLabelLarge: {
    fontSize: 16,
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
