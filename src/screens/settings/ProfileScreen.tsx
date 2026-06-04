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
import Avatar from '../../components/Avatar';
import Button from '../../components/Button';

export default function ProfileScreen() {
  const user = useAuthStore(s => s.user);

  const [name, setName] = useState(user?.name ?? '');
  const [avatarUrl] = useState<string | null>(user?.avatar_url ?? null);
  const [saving, setSaving] = useState(false);

  const isElder = user?.role === 'elder';

  const handleChangeAvatar = useCallback(() => {
    if (isElder) {
      return;
    }
    Alert.alert(
      'Đổi ảnh đại diện',
      'Chọn ảnh từ thư viện hoặc chụp ảnh mới',
      [
        {text: 'Huỷ', style: 'cancel'},
        {text: 'Chụp ảnh', onPress: () => {}},
        {text: 'Thư viện', onPress: () => {}},
      ],
    );
  }, [isElder]);

  const handleSave = useCallback(async () => {
    if (name.trim().length < 2) {
      Alert.alert('Lỗi', 'Tên hiển thị phải có ít nhất 2 ký tự');
      return;
    }

    setSaving(true);
    try {
      useAuthStore.getState().setUser({name: name.trim()});
      Alert.alert('Thành công!', 'Đã cập nhật hồ sơ cá nhân', [
        {text: 'OK'},
      ]);
    } catch (err: unknown) {
      Alert.alert('Lỗi', 'Không thể lưu thay đổi. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }, [name]);

  const roleLabel =
    user?.role === 'grandchild'
      ? 'Con cháu'
      : user?.role === 'elder'
      ? 'Ông bà'
      : '';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isElder && styles.elderScrollContent,
        ]}
        keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, isElder && styles.elderTitle]}>
          Hồ sơ cá nhân
        </Text>

        <View style={styles.avatarSection}>
          <TouchableOpacity
            onPress={handleChangeAvatar}
            disabled={isElder}
            activeOpacity={0.7}>
            <Avatar
              uri={avatarUrl}
              name={name || user?.name || 'U'}
              size={isElder ? 100 : 80}
            />
          </TouchableOpacity>
          {!isElder && (
            <TouchableOpacity onPress={handleChangeAvatar}>
              <Text style={styles.changeAvatarText}>Đổi ảnh</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={[styles.inputLabel, isElder && styles.elderInputLabel]}>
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
          <Text style={styles.lockIcon}>🔒</Text>
        </View>

        <Text style={[styles.inputLabel, isElder && styles.elderInputLabel]}>
          Vai trò
        </Text>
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
          <Text style={styles.lockIcon}>🔒</Text>
        </View>

        <Button
          title="LƯU THAY ĐỔI"
          variant="primary"
          onPress={handleSave}
          loading={saving}
          disabled={saving || name.trim().length < 2}
          style={styles.saveButton}
        />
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
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },
  elderTitle: {
    fontSize: 30,
    marginBottom: Spacing.xl,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  changeAvatarText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: Spacing.sm,
  },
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
    fontSize: 18,
  },
  saveButton: {
    marginTop: Spacing.xl,
  },
});
