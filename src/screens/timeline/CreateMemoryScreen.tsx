import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Button from '../../components/Button';
import ProgressBar from '../../components/ProgressBar';
import FadeInView from '../../components/FadeInView';
import {memoryService} from '../../services/memoryService';
import {
  pickFromLibrary,
  takePhoto,
  uploadPhotoToMemory,
  type PickedPhoto,
} from '../../services/photoService';
import type {TimelineStackParamList} from '../../navigation/AppNavigator';

const MAX_PHOTOS = 20;

export default function CreateMemoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TimelineStackParamList>>();
  const familyId = useFamilyStore(state => state.familyId);

  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(new Date());
  const [description, setDescription] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState<PickedPhoto[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const remainingSlots = MAX_PHOTOS - selectedPhotos.length;

  const handleAddPhotos = () => {
    if (remainingSlots <= 0) {
      Alert.alert('Đã đủ ảnh', `Tối đa ${MAX_PHOTOS} ảnh mỗi kỷ niệm.`);
      return;
    }
    Alert.alert(
      'Chọn ảnh',
      `Bạn có thể chọn tối đa ${remainingSlots} ảnh`,
      [
        {
          text: 'Chụp ảnh',
          onPress: async () => {
            try {
              const photo = await takePhoto();
              if (photo) {setSelectedPhotos(prev => [...prev, photo]);}
            } catch (err: unknown) {
              Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không mở được camera');
            }
          },
        },
        {
          text: 'Chọn từ thư viện',
          onPress: async () => {
            try {
              const photos = await pickFromLibrary(remainingSlots);
              if (photos.length > 0) {
                setSelectedPhotos(prev => [...prev, ...photos].slice(0, MAX_PHOTOS));
              }
            } catch (err: unknown) {
              Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không mở được thư viện ảnh');
            }
          },
        },
        {text: 'Huỷ', style: 'cancel'},
      ],
    );
  };

  const handleRemovePhoto = (photoId: string) => {
    setSelectedPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  const handleDateChange = () => {
    setShowDatePicker(!showDatePicker);
  };

  // Cộng/trừ ngày, tháng hoặc năm; không cho vượt quá hôm nay (kỷ niệm là quá khứ).
  const adjustDate = (unit: 'day' | 'month' | 'year', delta: number) => {
    setEventDate(prev => {
      const next = new Date(prev);
      if (unit === 'day') {next.setDate(next.getDate() + delta);}
      if (unit === 'month') {next.setMonth(next.getMonth() + delta);}
      if (unit === 'year') {next.setFullYear(next.getFullYear() + delta);}
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      return next > today ? prev : next;
    });
  };

  const formatDate = (d: Date): string => {
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  };

  const handleCreateMemory = async () => {
    if (!familyId || !title.trim() || selectedPhotos.length === 0) {
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Bước 1: tạo bản ghi kỷ niệm
      const createRes = await memoryService.createMemory(familyId, {
        title: title.trim(),
        event_date: eventDate.toISOString().split('T')[0],
        description: description.trim() || undefined,
      });

      const memoryId = createRes.data?.data?.memory?.id;
      if (!memoryId) {
        throw new Error('Không thể tạo kỷ niệm');
      }

      // Bước 2: nén + upload từng ảnh (thumbnail 200px + full 1080px)
      const totalPhotos = selectedPhotos.length;
      let failed = 0;

      for (let i = 0; i < totalPhotos; i++) {
        try {
          await uploadPhotoToMemory(familyId, memoryId, selectedPhotos[i]);
        } catch {
          failed += 1;
        }
        setUploadProgress(Math.round(((i + 1) / totalPhotos) * 100));
      }

      if (failed === totalPhotos) {
        throw new Error('Không tải được ảnh nào lên. Vui lòng thử lại.');
      }

      const msg = failed > 0
        ? `Đã tạo kỷ niệm! (${failed}/${totalPhotos} ảnh tải lỗi)`
        : 'Đã tạo kỷ niệm!';
      Alert.alert('Thành công', msg, [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi tạo kỷ niệm';
      Alert.alert('Lỗi', message);
    } finally {
      setIsUploading(false);
    }
  };

  const canSubmit =
    title.trim().length > 0 && selectedPhotos.length > 0 && !isUploading;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <FadeInView>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.cancelButton}
            activeOpacity={0.7}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Huỷ tạo kỷ niệm">
            <Text style={styles.cancelText}>← Huỷ</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tạo kỷ niệm</Text>
          <View style={styles.cancelButton} />
        </View>

        {/* Photo Grid */}
        <Card style={styles.photoSection}>
          <Text style={styles.sectionLabel}>📷 Chọn ảnh</Text>
          <View style={styles.photoGrid}>
            {/* Add button */}
            {selectedPhotos.length < MAX_PHOTOS && (
              <TouchableOpacity
                style={styles.addPhotoCell}
                onPress={handleAddPhotos}
                activeOpacity={0.7}
                accessibilityLabel="Thêm ảnh">
                <Text style={styles.addPhotoIcon}>+</Text>
                <Text style={styles.addPhotoLabel}>Thêm ảnh</Text>
              </TouchableOpacity>
            )}

            {/* Selected photos */}
            {selectedPhotos.map(photo => (
              <View key={photo.id} style={styles.photoCell}>
                <Image
                  source={{uri: photo.uri}}
                  style={styles.photoThumb}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.removePhotoButton}
                  onPress={() => handleRemovePhoto(photo.id)}
                  activeOpacity={0.7}>
                  <Text style={styles.removePhotoIcon}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* Empty cells */}
            {Array.from({
              length: Math.max(
                0,
                3 - (selectedPhotos.length + 1),
              ),
            }).map((_, idx) => (
              <View key={`empty-${idx}`} style={styles.emptyCell} />
            ))}
          </View>
          <Text style={styles.photoCount}>
            {selectedPhotos.length}/{MAX_PHOTOS} ảnh
          </Text>
        </Card>

        {/* Title */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>
            Tên sự kiện <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={styles.textInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Sinh nhật Bà Hai"
            placeholderTextColor={Colors.textLight}
            maxLength={200}
            editable={!isUploading}
          />
        </View>

        {/* Date */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>
            Ngày <Text style={styles.required}>*</Text>
          </Text>
          <TouchableOpacity
            style={styles.dateSelector}
            onPress={handleDateChange}
            activeOpacity={0.7}
            disabled={isUploading}>
            <Text style={styles.dateIcon}>📅</Text>
            <Text style={styles.dateText}>{formatDate(eventDate)}</Text>
            <Text style={styles.dateArrow}>{showDatePicker ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {showDatePicker && (
            <View style={styles.datePickerPanel}>
              {([
                {label: 'Ngày', unit: 'day' as const},
                {label: 'Tháng', unit: 'month' as const},
                {label: 'Năm', unit: 'year' as const},
              ]).map(({label, unit}) => (
                <View key={unit} style={styles.datePickerRow}>
                  <Text style={styles.datePickerLabel}>{label}</Text>
                  <View style={styles.datePickerControls}>
                    <TouchableOpacity
                      style={styles.dateStepBtn}
                      onPress={() => adjustDate(unit, -1)}
                      disabled={isUploading}>
                      <Text style={styles.dateStepText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.dateStepValue}>
                      {unit === 'day'
                        ? eventDate.getDate()
                        : unit === 'month'
                          ? eventDate.getMonth() + 1
                          : eventDate.getFullYear()}
                    </Text>
                    <TouchableOpacity
                      style={styles.dateStepBtn}
                      onPress={() => adjustDate(unit, 1)}
                      disabled={isUploading}>
                      <Text style={styles.dateStepText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Description */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Mô tả</Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Sinh nhật lần thứ 70 của bà..."
            placeholderTextColor={Colors.textLight}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            editable={!isUploading}
          />
        </View>

        {/* Upload Progress */}
        {isUploading && (
          <Card style={styles.progressSection}>
            <Text style={styles.progressLabel}>Đang tải lên...</Text>
            <ProgressBar
              progress={uploadProgress / 100}
              height={10}
              style={styles.progressBar}
            />
            <Text style={styles.progressPercent}>{uploadProgress}%</Text>
          </Card>
        )}

        {/* Submit Button */}
        <Button
          title="TẠO KỶ NIỆM"
          onPress={handleCreateMemory}
          loading={isUploading}
          disabled={!canSubmit}
          style={styles.submitButton}
        />
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: Spacing.xxl,
  },
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
  },
  cancelButton: {
    width: 60,
  },
  cancelText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  // Photo grid
  photoSection: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  addPhotoCell: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  addPhotoIcon: {
    fontSize: 28,
    color: Colors.primary,
    fontWeight: '300',
  },
  addPhotoLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  photoCell: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Colors.border,
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhotoIcon: {
    fontSize: 12,
    color: Colors.white,
    fontWeight: '700',
  },
  emptyCell: {
    width: '23%',
    aspectRatio: 1,
  },
  photoCount: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    textAlign: 'right',
  },
  // Input sections
  inputSection: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  required: {
    color: Colors.danger,
  },
  textInput: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },
  // Date
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  dateIcon: {
    fontSize: 20,
    marginRight: Spacing.sm,
  },
  dateText: {
    flex: 1,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  dateArrow: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  datePickerPanel: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  datePickerLabel: {
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  datePickerControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateStepText: {
    fontSize: 20,
    color: Colors.primary,
    fontWeight: '700',
  },
  dateStepValue: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  // Progress
  progressSection: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  progressLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  progressBar: {
    marginBottom: Spacing.xs,
  },
  progressPercent: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'right',
  },
  // Submit
  submitButton: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
});
