import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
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

interface UploadPhotosScreenProps {
  memoryId: string;
  memoryName: string;
}

const MAX_PHOTOS = 20;

export default function UploadPhotosScreen({
  memoryId,
  memoryName,
}: UploadPhotosScreenProps) {
  const familyId = useFamilyStore(state => state.familyId);

  const [selectedPhotos, setSelectedPhotos] = useState<PhotoAsset[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleAddPhotos = () => {
    // In production, this would launch react-native-image-picker
    Alert.alert(
      'Chọn ảnh',
      `Bạn có thể thêm tối đa ${MAX_PHOTOS - selectedPhotos.length} ảnh`,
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

  const compressImage = async (
    uri: string,
    maxDimension: number,
    quality: number,
  ): Promise<string> => {
    // In production, use react-native-image-resizer or expo-image-manipulator
    return uri;
  };

  const handleUpload = async () => {
    if (!familyId || selectedPhotos.length === 0) {
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      const totalPhotos = selectedPhotos.length;

      for (let i = 0; i < totalPhotos; i++) {
        const photo = selectedPhotos[i];

        // Compress images
        const [thumbnailUri, fullUri] = await Promise.all([
          compressImage(photo.uri, 200, 70),
          compressImage(photo.uri, 1080, 85),
        ]);

        // Get presigned upload URL
        const presignedRes = await memoryService.getPresignedUrl({
          family_id: familyId,
          file_name: photo.fileName,
          file_size_bytes: photo.fileSize,
          content_type: 'image/jpeg',
        });

        const uploadUrl = presignedRes.data?.data?.upload_url;
        const fileKey = presignedRes.data?.data?.file_key;

        if (!uploadUrl || !fileKey) continue;

        // Upload to cloud storage
        const response = await fetch(photo.uri);
        const blob = await response.blob();

        await fetch(uploadUrl, {
          method: 'PUT',
          body: blob,
          headers: {'Content-Type': 'image/jpeg'},
        });

        // Save metadata
        await memoryService.savePhotoMetadata(familyId, memoryId, {
          original_url: fileKey,
          thumbnail_url: fileKey.replace('original', 'thumbnail'),
          file_size_bytes: photo.fileSize,
          taken_at: new Date().toISOString(),
        });

        setUploadProgress(Math.round(((i + 1) / totalPhotos) * 100));
      }

      Alert.alert('Thành công', `Đã thêm ${totalPhotos} ảnh vào kỷ niệm!`, [
        {text: 'OK', onPress: () => { /* navigate back */ }},
      ]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi tải ảnh lên';
      setError(message);
    } finally {
      setIsUploading(false);
    }
  };

  const canUpload =
    selectedPhotos.length > 0 && !isUploading;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            accessibilityLabel="Quay lại">
            <Text style={styles.backText}>← Quay lại</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Thêm ảnh</Text>
          <View style={styles.backButton} />
        </View>

        {/* Memory name */}
        <View style={styles.memoryInfo}>
          <Text style={styles.memoryInfoLabel}>Vào:</Text>
          <Text style={styles.memoryInfoName}>"{memoryName}"</Text>
        </View>

        {/* Photo Grid */}
        <Card style={styles.photoSection}>
          <View style={styles.photoGrid}>
            {/* Add button */}
            {selectedPhotos.length < MAX_PHOTOS && (
              <TouchableOpacity
                style={styles.addPhotoCell}
                onPress={handleAddPhotos}
                activeOpacity={0.7}
                accessibilityLabel="Thêm ảnh">
                <Text style={styles.addPhotoIcon}>+</Text>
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
                {!isUploading && (
                  <TouchableOpacity
                    style={styles.removePhotoButton}
                    onPress={() => handleRemovePhoto(photo.id)}
                    activeOpacity={0.7}>
                    <Text style={styles.removePhotoIcon}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            {/* Fill remaining grid cells */}
            {Array.from({
              length: Math.max(0, 3 - (selectedPhotos.length + 1)),
            }).map((_, idx) => (
              <View key={`empty-${idx}`} style={styles.emptyCell} />
            ))}
          </View>
        </Card>

        {/* Error */}
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
          </View>
        )}

        {/* Upload Progress */}
        {isUploading && (
          <Card style={styles.progressSection}>
            <Text style={styles.progressLabel}>Đang tải ảnh lên...</Text>
            <ProgressBar
              progress={uploadProgress / 100}
              height={10}
              style={styles.progressBar}
            />
            <Text style={styles.progressPercent}>{uploadProgress}%</Text>
          </Card>
        )}

        {/* Upload Button */}
        <Button
          title="TẢI LÊN"
          onPress={handleUpload}
          loading={isUploading}
          disabled={!canUpload}
          style={styles.uploadButton}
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
  backButton: {
    width: 80,
  },
  backText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  // Memory info
  memoryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
  },
  memoryInfoLabel: {
    fontSize: 15,
    color: Colors.textSecondary,
    marginRight: Spacing.xs,
  },
  memoryInfoName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryDark,
    flex: 1,
  },
  // Photo grid
  photoSection: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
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
    fontSize: 32,
    color: Colors.primary,
    fontWeight: '300',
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
  // Error
  errorContainer: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.tintRed,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 14,
    color: Colors.danger,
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
  // Upload button
  uploadButton: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },
});
