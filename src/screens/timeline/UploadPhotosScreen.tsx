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
import {useRoute, useNavigation, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Button from '../../components/Button';
import ProgressBar from '../../components/ProgressBar';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import {
  pickFromLibrary,
  takePhoto,
  uploadPhotoToMemory,
  type PickedPhoto,
} from '../../services/photoService';
import type {TimelineStackParamList} from '../../navigation/AppNavigator';

const MAX_PHOTOS = 20;

export default function UploadPhotosScreen() {
  const route = useRoute<RouteProp<TimelineStackParamList, 'UploadPhotos'>>();
  const navigation = useNavigation<NativeStackNavigationProp<TimelineStackParamList>>();
  const {memoryId, memoryTitle: memoryName} = route.params;
  const familyId = useFamilyStore(state => state.familyId);

  const [selectedPhotos, setSelectedPhotos] = useState<PickedPhoto[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const remainingSlots = MAX_PHOTOS - selectedPhotos.length;

  const handleAddPhotos = () => {
    if (remainingSlots <= 0) {
      Alert.alert('Đã đủ ảnh', `Tối đa ${MAX_PHOTOS} ảnh.`);
      return;
    }
    Alert.alert(
      'Chọn ảnh',
      `Bạn có thể thêm tối đa ${remainingSlots} ảnh`,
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

  const handleUpload = async () => {
    if (!familyId || selectedPhotos.length === 0) {
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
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
        ? `Đã thêm ${totalPhotos - failed}/${totalPhotos} ảnh (một số ảnh lỗi).`
        : `Đã thêm ${totalPhotos} ảnh vào kỷ niệm!`;
      Alert.alert('Thành công', msg, [
        {text: 'OK', onPress: () => navigation.goBack()},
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
        <FadeInView>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={() => navigation.goBack()}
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
            {selectedPhotos.map((photo, index) => (
              <ListReveal key={photo.id} index={index} style={styles.photoCell}>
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
              </ListReveal>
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
