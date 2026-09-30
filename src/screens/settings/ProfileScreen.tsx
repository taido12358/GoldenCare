import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {authService, type UserRole} from '../../services/authService';
import {pickFromLibrary, takePhoto, uploadAvatar} from '../../services/photoService';
import {logger} from '../../utils/logger';
import {calcAge} from '../../utils/age';
import {toast} from '../../store/useToastStore';
import Avatar from '../../components/Avatar';
import Button from '../../components/Button';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

const ROLE_LABELS: Record<UserRole, string> = {grandchild: 'Con cháu', parent: 'Bố mẹ', elder: 'Ông bà'};
// Con cháu ↔ Bố mẹ đổi được bất cứ lúc nào (quyền như nhau); Ông bà thì không tự đổi được.
const CAREGIVER_ROLES: UserRole[] = ['grandchild', 'parent'];

export default function ProfileScreen() {
  const user = useAuthStore(s => s.user);
  const setUser = useAuthStore(s => s.setUser);
  const familyId = useFamilyStore(s => s.familyId);

  const [name, setName] = useState(user?.name ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user?.avatar_url ?? null,
  );
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '');
  const [role, setRole] = useState<UserRole | null>(user?.role ?? null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const isElder = user?.role === 'elder';
  const age = birthDate ? calcAge(birthDate) : null;

  const doUploadAvatar = useCallback(
    async (pick: () => Promise<{uri: string; fileName: string; fileSize: number; id: string} | null>) => {
      if (!familyId) {
        toast.error('Bạn cần thuộc một gia đình để đổi ảnh đại diện.');
        return;
      }
      try {
        const photo = await pick();
        if (!photo) {return;}
        if (!user?.name || !user.role) {
          toast.error('Hồ sơ chưa đầy đủ, không thể đổi ảnh đại diện.');
          return;
        }
        setUploadingAvatar(true);
        const publicUrl = await uploadAvatar(familyId, photo);
        // Bug thật: trước đây setAvatarUrl/setUser (state cục bộ, có persist trên máy) chạy
        // TRƯỚC khi lưu lên server — nếu updateProfile bên dưới lỗi, máy vẫn hiện avatar mới
        // vĩnh viễn (kể cả sau khi mở lại app) dù server + các thành viên khác vẫn thấy avatar
        // cũ, trong khi toast lại báo "đổi ảnh thất bại". Chỉ cập nhật state cục bộ SAU khi lưu
        // server thành công.
        await authService.updateProfile({
          name: user.name,
          role: user.role,
          font_size: user.font_size,
          avatar_url: publicUrl,
        });
        setAvatarUrl(publicUrl);
        setUser({avatar_url: publicUrl});
      } catch (err: unknown) {
        logger.warn('ProfileScreen: đổi avatar thất bại', err);
        toast.error(getFriendlyErrorMessage(err, 'Không đổi được ảnh đại diện'));
      } finally {
        setUploadingAvatar(false);
      }
    },
    [familyId, setUser, user?.name, user?.role, user?.font_size],
  );

  const handleChangeAvatar = useCallback(() => {
    if (isElder) {
      return;
    }
    Alert.alert(
      'Đổi ảnh đại diện',
      'Chọn ảnh từ thư viện hoặc chụp ảnh mới',
      [
        {text: 'Huỷ', style: 'cancel'},
        {text: 'Chụp ảnh', onPress: () => doUploadAvatar(takePhoto)},
        {
          text: 'Thư viện',
          onPress: () => doUploadAvatar(async () => (await pickFromLibrary(1))[0] ?? null),
        },
      ],
    );
  }, [isElder, doUploadAvatar]);

  const handleSave = useCallback(async () => {
    if (name.trim().length < 2) {
      toast.error('Tên hiển thị phải có ít nhất 2 ký tự');
      return;
    }
    if (!user || !role) {
      return;
    }

    setSaving(true);
    try {
      const pr = await authService.updateProfile({
        name: name.trim(),
        role,
        font_size: user.font_size,
        birth_date: birthDate || null,
      });
      setUser(pr.data.data.user);
      toast.success('Đã cập nhật hồ sơ cá nhân');
    } catch (err: unknown) {
      logger.warn('ProfileScreen: lưu hồ sơ thất bại', err);
      toast.error('Không thể lưu thay đổi. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }, [name, birthDate, role, user, setUser]);

  const roleLabel = role ? ROLE_LABELS[role] : '';
  const canSwitchRole = !!role && CAREGIVER_ROLES.includes(role);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title="Hồ sơ cá nhân" isElder={isElder} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isElder && styles.elderScrollContent,
        ]}
        keyboardShouldPersistTaps="handled">
        <FadeInView>
        <View style={styles.avatarSection}>
          <TouchableOpacity
            onPress={handleChangeAvatar}
            disabled={isElder || uploadingAvatar}
            activeOpacity={0.7}
            style={styles.avatarTouch}>
            <Avatar
              uri={avatarUrl}
              name={name || user?.name || 'U'}
              size={isElder ? 100 : 80}
            />
            {!isElder && (
              <View style={styles.cameraBadge}><Icon name="camera-outline" size={13} color={Colors.white} /></View>
            )}
          </TouchableOpacity>
          {!isElder && (
            <TouchableOpacity
              onPress={handleChangeAvatar}
              disabled={uploadingAvatar}>
              <Text style={styles.changeAvatarText}>
                {uploadingAvatar ? 'Đang tải ảnh...' : 'Đổi ảnh'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Card style={styles.formCard} padding={isElder ? 20 : 16}>
        <Text style={[styles.inputLabel, isElder && styles.elderInputLabel, styles.inputLabelFirst]}>
          Tên hiển thị
        </Text>
        <TextInput
          style={[styles.input, isElder && styles.elderInput]}
          value={name}
          onChangeText={setName}
          placeholder="Nhập tên hiển thị"
          placeholderTextColor={Colors.textLight}
          autoCorrect={false}
        />

        <Text style={[styles.inputLabel, isElder && styles.elderInputLabel]}>
          Số điện thoại
        </Text>
        <View style={styles.disabledInputContainer}>
          <TextInput
            style={[
              styles.input,
              styles.disabledInput,
              isElder && styles.elderInput,
            ]}
            value={user?.phone ?? ''}
            editable={false}
          />
          <Icon name="lock-closed-outline" size={18} color={Colors.textSecondary} style={styles.lockIcon} />
        </View>

        <Text style={[styles.inputLabel, isElder && styles.elderInputLabel]}>
          Vai trò
        </Text>
        {canSwitchRole ? (
          <View style={styles.roleToggle} accessibilityRole="radiogroup">
            {CAREGIVER_ROLES.map(r => (
              <TouchableOpacity
                key={r}
                style={[styles.roleOption, role === r && styles.roleOptionActive]}
                onPress={() => setRole(r)}
                accessibilityRole="radio"
                accessibilityState={{checked: role === r}}>
                <Text style={[styles.roleOptionText, role === r && styles.roleOptionTextActive]}>
                  {ROLE_LABELS[r]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.disabledInputContainer}>
            <TextInput
              style={[
                styles.input,
                styles.disabledInput,
                isElder && styles.elderInput,
              ]}
              value={roleLabel}
              editable={false}
            />
            <Icon name="lock-closed-outline" size={18} color={Colors.textSecondary} style={styles.lockIcon} />
          </View>
        )}

        <Text style={[styles.inputLabel, isElder && styles.elderInputLabel]}>
          Ngày sinh (YYYY-MM-DD)
        </Text>
        <TextInput
          style={[styles.input, isElder && styles.elderInput]}
          value={birthDate ?? ''}
          onChangeText={setBirthDate}
          placeholder="Ví dụ: 1955-03-20"
          placeholderTextColor={Colors.textLight}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text style={styles.birthHint}>
          {age !== null
            ? `${age} tuổi — dùng để tự tính tuổi cho trang BMI/TDEE`
            : 'Dùng để tự tính tuổi cho trang BMI/TDEE'}
        </Text>
        </Card>

        <Button
          title="LƯU THAY ĐỔI"
          variant="primary"
          onPress={handleSave}
          loading={saving}
          disabled={saving || name.trim().length < 2}
          style={styles.saveButton}
        />
        </FadeInView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  elderScrollContent: {
    padding: Spacing.lg,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  avatarTouch: {position: 'relative'},
  cameraBadge: {
    position: 'absolute', right: -2, bottom: -2,
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.white,
  },
  changeAvatarText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: Spacing.sm,
  },
  formCard: {marginBottom: Spacing.md},
  inputLabelFirst: {marginTop: 0},
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.md,
  },
  elderInputLabel: {
    fontSize: 18,
    marginTop: Spacing.lg,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Spacing.md,
    fontSize: 16,
    color: Colors.textPrimary,
    backgroundColor: Colors.white,
  },
  elderInput: {
    fontSize: 20,
    padding: Spacing.lg,
    borderRadius: 16,
  },
  disabledInputContainer: {
    position: 'relative',
  },
  disabledInput: {
    backgroundColor: Colors.border,
    color: Colors.textSecondary,
  },
  lockIcon: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
  },
  roleToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 4,
    backgroundColor: Colors.white,
  },
  roleOption: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: 9,
    alignItems: 'center',
  },
  roleOptionActive: {
    backgroundColor: Colors.primaryLight,
  },
  roleOptionText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  roleOptionTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  birthHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  saveButton: {
    marginTop: Spacing.xl,
  },
});
