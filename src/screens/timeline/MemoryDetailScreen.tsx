import React, {useCallback, useEffect, useState} from 'react';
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
import {
  useRoute,
  useNavigation,
  type RouteProp,
  type CompositeNavigationProp,
} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import {memoryService, MemoryDetail, Photo} from '../../services/memoryService';
import type {
  TimelineStackParamList,
  RootStackParamList,
} from '../../navigation/AppNavigator';

// PhotoViewer nằm ở RootStack nên cần navigation prop dạng composite.
type MemoryDetailNavProp = CompositeNavigationProp<
  NativeStackNavigationProp<TimelineStackParamList, 'MemoryDetail'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface Contributor {
  id: string;
  name: string;
  avatarUrl: string | null;
  photoCount: number;
}

export default function MemoryDetailScreen() {
  const route = useRoute<RouteProp<TimelineStackParamList, 'MemoryDetail'>>();
  const navigation = useNavigation<MemoryDetailNavProp>();
  const {memoryId} = route.params;
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(state => state.familyId);
  const isElderMode = user?.role === 'elder';

  const [memory, setMemory] = useState<MemoryDetail | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMemoryDetail = useCallback(async () => {
    if (!familyId) {return;}
    try {
      setError(null);
      const res = await memoryService.getMemoryDetail(familyId, memoryId);
      const memoryData = res.data?.data?.memory ?? null;

      if (memoryData) {
        setMemory(memoryData);
        const memoryPhotos = memoryData.photos ?? [];
        setPhotos(memoryPhotos);

        // Compute contributors from photos
        const contributorMap = new Map<string, Contributor>();
        for (const photo of memoryPhotos) {
          const uploader = photo.uploaded_by;
          if (!uploader) {continue;}

          const existing = contributorMap.get(uploader.id);
          if (existing) {
            existing.photoCount += 1;
          } else {
            contributorMap.set(uploader.id, {
              id: uploader.id,
              name: uploader.name,
              avatarUrl: null,
              photoCount: 1,
            });
          }
        }
        setContributors(Array.from(contributorMap.values()));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi tải chi tiết';
      setError(message);
    }
  }, [familyId, memoryId]);

  useEffect(() => {
    setIsLoading(true);
    fetchMemoryDetail().finally(() => setIsLoading(false));
  }, [fetchMemoryDetail]);

  const handlePhotoTap = (index: number) => {
    navigation.navigate('PhotoViewer', {
      photos: photos.map(p => ({
        id: p.id,
        uri: p.original_url,
        uploadedByName: p.uploaded_by?.name,
        takenAt: p.taken_at ?? undefined,
      })),
      initialIndex: index,
    });
  };

  const handleAddPhotos = () => {
    if (!memory) {return;}
    navigation.navigate('UploadPhotos', {
      memoryId,
      memoryTitle: memory.title,
    });
  };

  // Nhấn giữ ảnh để xoá — chỉ con cháu (Ông bà chỉ xem, tránh xoá nhầm).
  const handlePhotoLongPress = useCallback(
    (photo: Photo) => {
      if (isElderMode || !familyId) {return;}
      Alert.alert('Xoá ảnh này?', 'Ảnh sẽ bị xoá khỏi kỷ niệm của cả gia đình.', [
        {text: 'Huỷ', style: 'cancel'},
        {
          text: 'Xoá',
          style: 'destructive',
          onPress: async () => {
            try {
              await memoryService.deletePhoto(familyId, memoryId, photo.id);
              setPhotos(prev => prev.filter(p => p.id !== photo.id));
            } catch (err: unknown) {
              Alert.alert(
                'Lỗi',
                err instanceof Error ? err.message : 'Không xoá được ảnh. Thử lại nhé!',
              );
            }
          },
        },
      ]);
    },
    [isElderMode, familyId, memoryId],
  );

  if (isLoading) {
    return <LoadingScreen message="Đang tải chi tiết..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchMemoryDetail} />;
  }

  if (!memory) {
    return (
      <EmptyState
        icon="📷"
        title="Không tìm thấy kỷ niệm"
        message="Kỷ niệm này có thể đã bị xoá hoặc bạn không có quyền xem."
      />
    );
  }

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
            accessibilityLabel="Quay lại Timeline">
            <Text style={styles.backText}>← Timeline</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {memory.title}
          </Text>
          <View style={styles.backButton} />
        </View>

        {/* Date and Description */}
        <Card style={styles.infoCard}>
          <Text style={styles.eventDate}>
            {formatDisplayDate(memory.event_date)}
          </Text>
          {memory.description ? (
            <Text style={styles.description}>{memory.description}</Text>
          ) : null}
        </Card>

        {/* Photo Grid */}
        {photos.length === 0 ? (
          <EmptyState
            icon="🖼"
            title="Chưa có ảnh nào"
            message="Hãy thêm ảnh vào kỷ niệm này."
          />
        ) : (
          <View style={styles.photoGrid}>
            {photos.map((photo, index) => (
              <ListReveal key={photo.id} index={index}>
                <TouchableOpacity
                  style={[
                    styles.photoCell,
                    isElderMode && styles.photoCellElder,
                  ]}
                  onPress={() => handlePhotoTap(index)}
                  onLongPress={() => handlePhotoLongPress(photo)}
                  activeOpacity={0.7}>
                  <Image
                    source={{uri: photo.thumbnail_url || photo.original_url}}
                    style={styles.photoThumb}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              </ListReveal>
            ))}
          </View>
        )}

        {!isElderMode && photos.length > 0 && (
          <Text style={styles.deleteHint}>Chạm để xem lớn · Nhấn giữ để xoá ảnh</Text>
        )}

        {/* Contributors */}
        {contributors.length > 0 && (
          <Card style={styles.contributorsSection}>
            <Text style={styles.sectionTitle}>👤 Đóng góp:</Text>
            {contributors.map(contributor => (
              <View key={contributor.id} style={styles.contributorRow}>
                <Avatar
                  uri={contributor.avatarUrl}
                  name={contributor.name}
                  size={isElderMode ? 40 : 32}
                />
                <Text
                  style={[
                    styles.contributorName,
                    isElderMode && styles.contributorNameElder,
                  ]}>
                  {contributor.name}
                </Text>
                <Text
                  style={[
                    styles.contributorPhotoCount,
                    isElderMode && styles.contributorPhotoCountElder,
                  ]}>
                  ({contributor.photoCount} ảnh)
                </Text>
              </View>
            ))}
          </Card>
        )}

        {/* Add Photos Button - Grandchild only */}
        {!isElderMode && (
          <Button
            title="+ Thêm ảnh"
            onPress={handleAddPhotos}
            variant="outline"
            style={styles.addPhotoButton}
          />
        )}
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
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
    flex: 1,
    textAlign: 'center',
  },
  // Info Card
  infoCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  eventDate: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  description: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginTop: Spacing.sm,
  },
  // Photo Grid
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    gap: 6,
    marginBottom: Spacing.md,
  },
  photoCell: {
    width: '32%',
    aspectRatio: 1,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.border,
  },
  photoCellElder: {
    width: '48.5%',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  deleteHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  // Contributors
  contributorsSection: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  contributorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  contributorName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  contributorNameElder: {
    fontSize: 18,
  },
  contributorPhotoCount: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  contributorPhotoCountElder: {
    fontSize: 16,
  },
  // Add Photos Button
  addPhotoButton: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
});
