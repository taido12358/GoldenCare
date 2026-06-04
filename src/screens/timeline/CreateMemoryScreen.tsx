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
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Button from '../../components/Button';
import ProgressBar from '../../components/ProgressBar';
import {memoryService} from '../../services/memoryService';

interface PhotoAsset {
  id: string;
  uri: string;
  fileName: string;
  fileSize: number;
}

const MAX_PHOTOS = 20;

export default function CreateMemoryScreen() {
  const familyId = useFamilyStore(state => state.familyId);

  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(new Date());
  const [description, setDescription] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState<PhotoAsset[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const handleAddPhotos = () => {
    // In production, this would launch react-native-image-picker
    // For now, we simulate selection
    Alert.alert(
      'Chọn ảnh',
      `Bạn có thể chọn tối đa ${MAX_PHOTOS - selectedPhotos.length} ảnh`,
      [
        {text: 'Chụp ảnh', onPress: () => {}},
        {text: 'Chọn từ thư viện', onPress: () => {}},
        {text: 'Huỷ', style: 'cancel'},
      ],
    );
  };

  const handleRemovePhoto = (photoId: string) => {
    setSelectedPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  const handleDateChange = () => {
    // In production, this would show a DatePicker
    setShowDatePicker(!showDatePicker);
  };

  const formatDate = (d: Date): string => {
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  };

  const compressImage = async (
    uri: string,
    maxDimension: number,
    quality: number,
  ): Promise<string> => {
    // In production, use react-native-image-resizer or expo-image-manipulator
    // For now, return the URI as-is (compression would happen here)
    return uri;
  };

  const handleCreateMemory = async () => {
    if (!familyId || !title.trim() || selectedPhotos.length === 0) {
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Step 1: Create memory record
      const createRes = await memoryService.createMemory(familyId, {
        title: title.trim(),
        event_date: eventDate.toISOString().split('T')[0],
        description: description.trim() || undefined,
      });

      const memoryId = createRes.data?.data?.memory?.id;
      if (!memoryId) {
        throw new Error('Không thể tạo kỷ niệm');
      }

      // Step 2: Upload each photo with compression
      const totalPhotos = selectedPhotos.length;

      for (let i = 0; i < totalPhotos; i++) {
        const photo = selectedPhotos[i];

        // Compress to thumbnail (200px) and full (1080px)
        const [thumbnailUri, fullUri] = await Promise.all([
          compressImage(photo.uri, 200, 70),
          compressImage(photo.uri, 1080, 85),
        ]);

        // Get presigned URL
        const presignedRes = await memoryService.getPresignedUrl({
          family_id: familyId,
          file_name: photo.fileName,
          file_size_bytes: photo.fileSize,
          content_type: 'image/jpeg',
        });

        const uploadUrl = presignedRes.data?.data?.upload_url;
        const fileKey = presignedRes.data?.data?.file_key;

        if (!uploadUrl || !fileKey) continue;

        // Upload to R2
        await fetch(uploadUrl, {
          method: 'PUT',
          body: await fetch(photo.uri).then(r => r.blob()),
          headers: {'Content-Type': 'image/jpeg'},
        });

        // Save photo metadata
        await memoryService.savePhotoMetadata(familyId, memoryId, {
          original_url: fileKey,
          thumbnail_url: fileKey.replace('original', 'thumbnail'),
          file_size_bytes: photo.fileSize,
          taken_at: new Date().toISOString(),
        });

        setUploadProgress(Math.round(((i + 1) / totalPhotos) * 100));
      }

      Alert.alert('Thành công', 'Đã tạo kỷ niệm!', [
        {text: 'OK', onPress: () => { /* navigate back */ }},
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
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.cancelButton}
            activeOpacity={0.7}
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
            <Text style={styles.dateArrow}>▼</Text>
          </TouchableOpacity>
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
