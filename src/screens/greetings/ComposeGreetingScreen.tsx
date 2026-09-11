import React, {useState, useCallback, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {greetingService} from '../../services/greetingService';
import {toast} from '../../store/useToastStore';
import Button from '../../components/Button';
import Avatar from '../../components/Avatar';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import {
  pickFromLibrary,
  takePhoto,
  uploadGreetingPhoto,
  type PickedPhoto,
} from '../../services/photoService';
import type {HomeStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

interface OccasionChip {
  key: string;
  icon: string;
  label: string;
}

const OCCASIONS: OccasionChip[] = [
  {key: 'birthday', icon: 'gift-outline', label: 'Sinh nhật'},
  {key: 'death_anniversary', icon: 'flame-outline', label: 'Giỗ'},
  {key: 'recovery', icon: 'fitness-outline', label: 'Ốm dậy'},
  {key: 'goal_achieved', icon: 'trophy-outline', label: 'Mục tiêu'},
  {key: 'holiday', icon: 'sparkles-outline', label: 'Lễ'},
  {key: 'general', icon: 'mail-outline', label: 'Chỉ vì muốn'},
  {key: 'other', icon: 'document-text-outline', label: 'Khác'},
];

export default function ComposeGreetingScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'ComposeGreeting'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'ComposeGreeting'>>();
  const {familyId, members} = useFamilyStore();

  const prefillContent = route.params?.prefillContent || '';
  const prefillOccasion = route.params?.prefillOccasion || '';

  const elderMembers = members.filter(m => m.role === 'elder');
  const [receiverId, setReceiverId] = useState<string>(
    route.params?.prefillReceiverId || (elderMembers.length > 0 ? elderMembers[0].user_id : ''),
  );
  const [content, setContent] = useState<string>(prefillContent);
  const [selectedOccasion, setSelectedOccasion] = useState<string | null>(
    prefillOccasion || null,
  );
  const [attachedPhoto, setAttachedPhoto] = useState<PickedPhoto | null>(null);
  const templateId: number | null = null;
  const [isSending, setIsSending] = useState<boolean>(false);
  const [showReceiverPicker, setShowReceiverPicker] = useState<boolean>(false);

  const selectedReceiver = members.find(m => m.user_id === receiverId);

  const isFormValid = content.trim().length >= 5 && receiverId.length > 0;

  // Sync content when TemplateBrowser navigates back with a selected template
  useEffect(() => {
    if (route.params?.prefillContent && route.params.prefillContent !== content) {
      setContent(route.params.prefillContent);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.prefillContent]);

  const handleSelectTemplate = useCallback(() => {
    navigation.navigate('TemplateBrowser', {
      initialOccasion: selectedOccasion || undefined,
    });
  }, [navigation, selectedOccasion]);

  const handleAttachPhoto = useCallback(() => {
    Alert.alert(
      'Thêm ảnh',
      'Chọn ảnh từ thư viện hoặc chụp ảnh mới',
      [
        {text: 'Thư viện', onPress: async () => {
          try {
            const photos = await pickFromLibrary(1);
            if (photos[0]) {setAttachedPhoto(photos[0]);}
          } catch (err: unknown) {
            toast.error(getFriendlyErrorMessage(err, 'Không mở được thư viện ảnh'));
          }
        }},
        {text: 'Chụp ảnh', onPress: async () => {
          try {
            const photo = await takePhoto();
            if (photo) {setAttachedPhoto(photo);}
          } catch (err: unknown) {
            toast.error(getFriendlyErrorMessage(err, 'Không mở được camera'));
          }
        }},
        {text: 'Huỷ', style: 'cancel'},
      ],
    );
  }, []);

  const removeAttachedPhoto = useCallback(() => {
    setAttachedPhoto(null);
  }, []);

  const handleSend = useCallback(async () => {
    if (!familyId || !isFormValid) {return;}

    try {
      setIsSending(true);
      const photoUrl = attachedPhoto
        ? await uploadGreetingPhoto(familyId, attachedPhoto)
        : null;
      const response = await greetingService.sendGreeting(familyId, {
        receiver_id: receiverId,
        content: content.trim(),
        template_id: templateId || undefined,
        occasion: selectedOccasion || undefined,
        photo_url: photoUrl,
      });

      if (response.data.success) {
        const receiverName = selectedReceiver?.name || 'Ông/Bà';
        toast.success(`Đã gửi lời chúc đến ${receiverName}! ❤️`);
        navigation.goBack();
      }
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể gửi lời chúc'));
    } finally {
      setIsSending(false);
    }
  }, [familyId, isFormValid, receiverId, content, templateId, selectedOccasion, attachedPhoto, selectedReceiver, navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>Huỷ</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Gửi lời chúc</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <FadeInView>
        <Text style={styles.label}>Gửi đến:</Text>
        <TouchableOpacity
          style={styles.receiverSelector}
          onPress={() => setShowReceiverPicker(!showReceiverPicker)}
          activeOpacity={0.7}>
          {selectedReceiver ? (
            <View style={styles.receiverRow}>
              <Avatar
                uri={selectedReceiver.avatar_url}
                name={selectedReceiver.name}
                size={40}
              />
              <Text style={styles.receiverName}>{selectedReceiver.name}</Text>
            </View>
          ) : (
            <Text style={styles.placeholderText}>Chọn người nhận...</Text>
          )}
          <Text style={styles.dropdownArrow}>▼</Text>
        </TouchableOpacity>

        {showReceiverPicker && (
          <View style={styles.receiverDropdown}>
            {elderMembers.length === 0 ? (
              <Text style={styles.noReceivers}>
                Chưa có thành viên Ông/Bà trong nhóm
              </Text>
            ) : (
              elderMembers.map(member => (
                <TouchableOpacity
                  key={member.user_id}
                  style={[
                    styles.receiverOption,
                    receiverId === member.user_id && styles.receiverOptionSelected,
                  ]}
                  onPress={() => {
                    setReceiverId(member.user_id);
                    setShowReceiverPicker(false);
                  }}>
                  <Avatar
                    uri={member.avatar_url}
                    name={member.name}
                    size={36}
                  />
                  <Text style={styles.receiverOptionName}>{member.name}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        <Text style={styles.label}>Dịp:</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContainer}>
          {OCCASIONS.map(chip => (
            <TouchableOpacity
              key={chip.key}
              style={[
                styles.chip,
                selectedOccasion === chip.key && styles.chipSelected,
              ]}
              onPress={() =>
                setSelectedOccasion(
                  selectedOccasion === chip.key ? null : chip.key,
                )
              }
              activeOpacity={0.7}>
              <Icon name={chip.icon} size={14} color={Colors.primary} />
              <Text
                style={[
                  styles.chipLabel,
                  selectedOccasion === chip.key && styles.chipLabelSelected,
                ]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.label}>Lời chúc của bạn:</Text>
        <TextInput
          style={styles.textArea}
          value={content}
          onChangeText={setContent}
          placeholder="Nhập lời chúc của bạn..."
          placeholderTextColor={Colors.textLight}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          maxLength={1000}
        />

        <TouchableOpacity
          style={styles.browseTemplates}
          onPress={handleSelectTemplate}
          activeOpacity={0.7}>
          <Icon name="document-text-outline" size={14} color={Colors.primary} />
          <Text style={styles.browseTemplatesText}>
            Chọn từ kho mẫu
          </Text>
        </TouchableOpacity>

        <Text style={styles.label}>Đính kèm:</Text>
        {attachedPhoto ? (
          <View style={styles.photoPreview}>
            <Image source={{uri: attachedPhoto.uri}} style={styles.photoPlaceholder} />
            <TouchableOpacity
              style={styles.removePhoto}
              onPress={removeAttachedPhoto}>
              <Text style={styles.removePhotoText}>✕</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.attachButton}
            onPress={handleAttachPhoto}
            activeOpacity={0.7}>
            <Text style={styles.attachIcon}>+</Text>
            <Text style={styles.attachText}>Thêm ảnh / sticker</Text>
          </TouchableOpacity>
        )}

        <Button
          title="GỬI LỜI CHÚC ❤️"
          onPress={handleSend}
          disabled={!isFormValid}
          loading={isSending}
          style={styles.sendButton}
        />
        </FadeInView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.white,
  },
  cancelText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  receiverSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  receiverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  receiverName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  placeholderText: {
    fontSize: 15,
    color: Colors.textLight,
  },
  dropdownArrow: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  receiverDropdown: {
    marginTop: Spacing.xs,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: Spacing.sm,
    elevation: 5,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  receiverOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    borderRadius: 8,
    gap: Spacing.sm,
  },
  receiverOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  receiverOptionName: {
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  noReceivers: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    padding: Spacing.sm,
  },
  chipsScroll: {
    marginBottom: Spacing.xs,
  },
  chipsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  chipSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  chipLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  chipLabelSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  textArea: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: Spacing.md,
    fontSize: 15,
    color: Colors.textPrimary,
    minHeight: 140,
    lineHeight: 22,
  },
  browseTemplates: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  browseTemplatesText: {
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '600',
  },
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    borderStyle: 'dashed',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  attachIcon: {
    fontSize: 24,
    color: Colors.textSecondary,
    fontWeight: '300',
  },
  attachText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  photoPreview: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  photoPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhoto: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhotoText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  sendButton: {
    marginTop: Spacing.xl,
  },
});
