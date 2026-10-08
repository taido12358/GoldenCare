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
  Share,
} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {AuthScreenNavigationProp} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import {familyService, Family} from '../../services/familyService';
import {useFamilyStore} from '../../store/useFamilyStore';
import {useAuthStore} from '../../store/useAuthStore';
import {toast} from '../../store/useToastStore';
import Clipboard from '@react-native-clipboard/clipboard';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import Icon from '../../components/Icon';
import {uploadAvatar, type PickedPhoto} from '../../services/photoService';
import {authService} from '../../services/authService';
import {logger} from '../../utils/logger';
import type {AuthStackParamList} from '../../navigation/AppNavigator';

const MIN_FAMILY_NAME_LENGTH = 3;

/** Upload ảnh đại diện đã chọn ở bước Thông tin cá nhân — chạy sau khi có familyId (không
 * chặn flow chính nếu lỗi, ông bà/con cháu vẫn có thể đổi ảnh sau ở Hồ sơ cá nhân). */
async function uploadPendingAvatar(
  familyId: string,
  photo: PickedPhoto,
  setUser: ReturnType<typeof useAuthStore.getState>['setUser'],
): Promise<void> {
  try {
    const publicUrl = await uploadAvatar(familyId, photo);
    setUser({avatar_url: publicUrl});
    const user = useAuthStore.getState().user;
    if (user?.name && user.role) {
      await authService.updateProfile({
        name: user.name,
        role: user.role,
        font_size: user.font_size,
        avatar_url: publicUrl,
      });
    }
  } catch (err: unknown) {
    logger.warn('CreateFamilyScreen: upload ảnh đại diện thất bại', err);
    toast.warning('Chưa lưu được ảnh đại diện — bạn có thể đổi lại sau ở Hồ sơ cá nhân.');
  }
}

export default function CreateFamilyScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const route = useRoute<RouteProp<AuthStackParamList, 'CreateFamily'>>();
  const {setFamily, setMyRole} = useFamilyStore();
  const setUser = useAuthStore(s => s.setUser);
  const pendingAvatar = route.params?.pendingAvatar;

  const [familyName, setFamilyName] = useState('');
  const [createdFamily, setCreatedFamily] = useState<Family | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedName = familyName.trim();
  const isNameValid = trimmedName.length >= MIN_FAMILY_NAME_LENGTH;

  const handleCreate = useCallback(async () => {
    if (!isNameValid || isCreating) {
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const response = await familyService.create(trimmedName);
      if (response.data.success) {
        const family = response.data.data.family;
        setCreatedFamily(family);
        setFamily(family.id, family.name, family.invite_code);
        setMyRole('admin');
        if (pendingAvatar) {
          void uploadPendingAvatar(family.id, pendingAvatar, setUser);
        }
      } else {
        setError('Không thể tạo nhóm. Vui lòng thử lại.');
      }
    } catch (err: unknown) {
      // Bug thật (cùng lớp lỗi vừa sửa ở JoinFamilyScreen.tsx và các màn onboarding khác): đọc sai
      // tên field (data.message thay vì data.error — server dùng {success, error}).
      setError(getFriendlyErrorMessage(err, 'Có lỗi xảy ra khi tạo nhóm. Vui lòng thử lại.'));
    } finally {
      setIsCreating(false);
    }
  }, [trimmedName, isNameValid, isCreating, setFamily, setMyRole, pendingAvatar, setUser]);

  const handleCopyCode = useCallback(async () => {
    if (!createdFamily) {
      return;
    }
    try {
      Clipboard.setString(createdFamily.invite_code);
      toast.success('Đã sao chép mã mời vào clipboard.');
    } catch {
      toast.error('Không thể sao chép mã. Vui lòng thử lại.');
    }
  }, [createdFamily]);

  const handleShare = useCallback(async () => {
    if (!createdFamily) {
      return;
    }
    try {
      await Share.share({
        message: `Tham gia nhóm "${createdFamily.name}" trên Golden Memories!\n\nMã mời: ${createdFamily.invite_code}\n\nTải app tại: https://goldenmemories.vn/download`,
        title: `Mời tham gia nhóm "${createdFamily.name}"`,
      });
    } catch {
      // User cancelled share — no action needed
    }
  }, [createdFamily]);

  const handleGoHome = useCallback(() => {
    navigation.navigate('NotificationPermission', {permission: 'notification'});
  }, [navigation]);

  const formatInviteCode = (code: string): string => {
    return code.split('').join(' ');
  };

  // ---- SUCCESS STATE ----
  if (createdFamily !== null) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.successScroll}>
          <FadeInView pop style={styles.successContainer}>
            <Icon
              name="checkmark-circle"
              color={Colors.success}
              size={64}
              style={styles.successEmoji}
            />
            <Text style={styles.successTitle}>Tuyệt vời!</Text>

            <Text style={styles.successText}>
              Nhóm "{createdFamily.name}"{'\n'}đã được tạo!
            </Text>

            <Text style={styles.inviteLabel}>Mã mời của nhóm bạn:</Text>
            <Card style={styles.inviteCodeCard}>
              <Text style={styles.inviteCodeText}>
                {formatInviteCode(createdFamily.invite_code)}
              </Text>
            </Card>

            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.copyButton}
                onPress={handleCopyCode}
                activeOpacity={0.7}>
                <Icon name="copy-outline" color={Colors.primary} size={16} style={styles.copyIcon} />
                <Text style={styles.copyText}>Sao chép mã</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.shareButton}
                onPress={handleShare}
                activeOpacity={0.7}>
                <Icon name="share-social-outline" color={Colors.primary} size={16} style={styles.shareIcon} />
                <Text style={styles.shareText}>Gửi qua Zalo / SMS</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.homeButtonContainer}>
              <Button
                title="VÀO TRANG CHỦ →"
                onPress={handleGoHome}
                variant="primary"
              />
            </View>
          </FadeInView>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ---- CREATE STATE ----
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

            <FadeInView delay={40} pop style={styles.iconWrap}>
              <View style={styles.iconCircle}>
                <Icon name="home-outline" color={Colors.primary} size={30} style={styles.iconEmoji} />
              </View>
            </FadeInView>

            <Text style={styles.title}>Tạo nhóm gia đình</Text>
            <Text style={styles.subtitle}>
              Cùng nhau lưu giữ kỷ niệm nhé!
            </Text>

            <View style={styles.inputWrapper}>
              <TextInput
                style={[
                  styles.textInput,
                  error !== null && styles.textInputError,
                ]}
                value={familyName}
                onChangeText={text => {
                  setFamilyName(text);
                  setError(null);
                }}
                placeholder="Tên nhóm"
                placeholderTextColor={Colors.textLight}
                maxLength={100}
                autoFocus
                editable={!isCreating}
              />
              <Text style={styles.inputHint}>vd: Nhà Ông Bà Nguyễn</Text>
            </View>

            {error !== null && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.buttonContainer}>
              <Button
                title="TẠO NHÓM"
                onPress={handleCreate}
                disabled={!isNameValid}
                loading={isCreating}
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
  iconWrap: {alignItems: 'center', marginBottom: Spacing.md},
  iconCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.primaryLight,
  },
  iconEmoji: {fontSize: 30},
  title: {
    fontSize: 28,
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
  inputWrapper: {
    marginBottom: Spacing.lg,
  },
  textInput: {
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  textInputError: {
    borderColor: Colors.danger,
  },
  inputHint: {
    fontSize: 13,
    color: Colors.textLight,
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

  // Success state styles
  successScroll: {
    flexGrow: 1,
  },
  successContainer: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xxl,
    alignItems: 'center',
  },
  successEmoji: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  successTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: Spacing.md,
  },
  successText: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: Spacing.xl,
  },
  inviteLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  inviteCodeCard: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
    borderRadius: 16,
    backgroundColor: Colors.primaryLight + '40',
  },
  inviteCodeText: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.primaryDark,
    letterSpacing: 6,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
    flexWrap: 'wrap',
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  copyIcon: {
    fontSize: 16,
    marginRight: Spacing.sm,
  },
  copyText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  shareIcon: {
    fontSize: 16,
    marginRight: Spacing.sm,
  },
  shareText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  homeButtonContainer: {
    width: '100%',
    marginTop: Spacing.md,
  },
});
