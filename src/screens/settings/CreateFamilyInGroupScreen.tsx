import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import ScreenHeader from '../../components/ScreenHeader';
import {familyGroupService} from '../../services/familyGroupService';
import {toast} from '../../store/useToastStore';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';

const MIN_NAME_LENGTH = 2;

// Chỉ group_admin gọi được (server 403 nếu không phải, xem familyGroups.ts requireGroupRole) —
// FamilyGroupScreen chỉ hiện nút "+" dẫn tới màn này khi groupRole==='group_admin', nhưng vẫn xử lý
// lỗi 403 gọn gàng ở đây (điều hướng trực tiếp bằng deep-link/nút back hệ thống vẫn có thể tới đây).
export default function CreateFamilyInGroupScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const route = useRoute<RouteProp<SettingsStackParamList, 'CreateFamilyInGroup'>>();
  const {groupId} = route.params;

  const [name, setName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedName = name.trim();
  const isValid = trimmedName.length >= MIN_NAME_LENGTH;

  const handleCreate = useCallback(async () => {
    if (!isValid || isCreating || !groupId) {
      return;
    }
    setIsCreating(true);
    setError(null);
    try {
      await familyGroupService.createFamilyInGroup(groupId, trimmedName);
      toast.success(`Đã tạo gia đình "${trimmedName}" trong dòng họ!`);
      navigation.goBack();
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tạo gia đình nhỏ. Vui lòng thử lại.'));
    } finally {
      setIsCreating(false);
    }
  }, [groupId, trimmedName, isValid, isCreating, navigation]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Tạo gia đình nhỏ" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <FadeInView style={styles.container}>
            <Text style={styles.subtitle}>
              Tạo 1 nhánh mới trong dòng họ — vd "Nhánh ông Minh", "Nhánh cô Lan". Bạn sẽ là quản
              trị của gia đình nhỏ này.
            </Text>

            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.textInput, error !== null && styles.textInputError]}
                value={name}
                onChangeText={text => {
                  setName(text);
                  setError(null);
                }}
                placeholder="Tên gia đình nhỏ"
                placeholderTextColor={Colors.textLight}
                maxLength={100}
                autoFocus
                editable={!isCreating}
              />
              <Text style={styles.inputHint}>vd: Nhánh ông Minh</Text>
            </View>

            {error !== null && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Button
              title="TẠO GIA ĐÌNH NHỎ"
              onPress={handleCreate}
              disabled={!isValid}
              loading={isCreating}
              variant="primary"
              style={styles.submitButton}
            />
          </FadeInView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.background},
  flex: {flex: 1},
  scrollContent: {flexGrow: 1},
  container: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg},
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  inputWrapper: {marginBottom: Spacing.lg},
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
  textInputError: {borderColor: Colors.danger},
  inputHint: {fontSize: 13, color: Colors.textLight, marginTop: Spacing.xs, marginLeft: Spacing.xs},
  errorContainer: {
    backgroundColor: Colors.danger + '15',
    padding: Spacing.md,
    borderRadius: 8,
    marginBottom: Spacing.md,
  },
  errorText: {color: Colors.danger, fontSize: 14, textAlign: 'center'},
  submitButton: {marginTop: Spacing.sm},
});
