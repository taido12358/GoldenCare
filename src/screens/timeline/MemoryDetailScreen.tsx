import React, {useCallback, useEffect, useState} from 'react';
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
import {
  useRoute,
  useNavigation,
  type RouteProp,
  type CompositeNavigationProp,
} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {toast} from '../../store/useToastStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import {memoryService, MemoryComment, MemoryDetail, Photo} from '../../services/memoryService';
import type {
  TimelineStackParamList,
  RootStackParamList,
} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useRefetchOnFocus} from '../../hooks/useRefetchOnFocus';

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
  const [comments, setComments] = useState<MemoryComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const [reacting, setReacting] = useState(false);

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
      setError(getFriendlyErrorMessage(err, 'Không thể tải chi tiết. Vui lòng thử lại.'));
    }
  }, [familyId, memoryId]);

  const fetchComments = useCallback(async () => {
    if (!familyId) {return;}
    try {
      const res = await memoryService.getComments(familyId, memoryId);
      setComments(res.data?.data?.comments ?? []);
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không tải được bình luận'));
    }
  }, [familyId, memoryId]);

  useEffect(() => {
    setIsLoading(true);
    fetchMemoryDetail().finally(() => setIsLoading(false));
    fetchComments();
  }, [fetchMemoryDetail, fetchComments]);

  // Bug thật: trước đây màn này chỉ tải 1 lần lúc mount — quay lại từ UploadPhotosScreen
  // sau khi thêm ảnh (navigation.goBack() về ĐÚNG instance màn này, không mount lại) vẫn
  // hiện danh sách ảnh CŨ, ảnh vừa thêm "biến mất" cho tới khi rời hẳn màn hình rồi vào lại.
  // Tải ngầm lại (không bật isLoading) mỗi lần focus lại, trừ lần đầu — cùng pattern đã
  // dùng ở TimelineScreen.tsx.
  useRefetchOnFocus(
    useCallback(() => {
      fetchMemoryDetail();
      fetchComments();
    }, [fetchMemoryDetail, fetchComments]),
  );

  const handleToggleHeart = useCallback(async () => {
    if (!familyId || !memory || reacting) {return;}
    setReacting(true);
    const wasReacted = memory.user_reaction === 'heart';
    // Cập nhật lạc quan — vẫn lấy server làm nguồn sự thật cuối cùng, chỉ tránh cảm giác trễ.
    setMemory(prev => prev ? {
      ...prev,
      user_reaction: wasReacted ? null : 'heart',
      reaction_count: prev.reaction_count + (wasReacted ? -1 : 1),
    } : prev);
    try {
      const res = await memoryService.toggleReaction(familyId, memoryId, 'heart');
      setMemory(prev => prev ? {
        ...prev,
        user_reaction: (res.data?.data?.user_reaction ?? null) as MemoryDetail['user_reaction'],
        reaction_count: res.data?.data?.reaction_count ?? prev.reaction_count,
      } : prev);
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể thả cảm xúc. Vui lòng thử lại.'));
      setMemory(prev => prev ? {...prev, user_reaction: wasReacted ? 'heart' : null} : prev);
    } finally {
      setReacting(false);
    }
  }, [familyId, memoryId, memory, reacting]);

  const handlePostComment = useCallback(async () => {
    if (!familyId || !commentText.trim() || posting) {return;}
    setPosting(true);
    try {
      const res = await memoryService.addComment(familyId, memoryId, commentText.trim());
      if (res.data?.data?.comment) {
        setComments(prev => [...prev, res.data.data.comment]);
        setMemory(prev => prev ? {...prev, comment_count: prev.comment_count + 1} : prev);
      }
      setCommentText('');
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể gửi bình luận. Vui lòng thử lại.'));
    } finally {
      setPosting(false);
    }
  }, [familyId, memoryId, commentText, posting]);

  const handlePhotoTap = (index: number) => {
    if (!memory) {return;}
    navigation.navigate('PhotoViewer', {
      photos: photos.map(p => ({
        id: p.id,
        uri: p.original_url,
        uploadedByName: p.uploaded_by?.name,
        takenAt: p.taken_at ?? undefined,
      })),
      initialIndex: index,
      memoryId,
      initialReaction: memory.user_reaction,
      initialReactionCount: memory.reaction_count,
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
              toast.error(getFriendlyErrorMessage(err, 'Không xoá được ảnh. Thử lại nhé!'));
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
        icon="camera-outline"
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
        {/* Ảnh bìa lớn + nút quay lại nổi trên ảnh — chỉ cho Con cháu (có ảnh bìa). Giữ nguyên
            header đơn giản cho Ông bà (Rule/05-ux-ong-ba.md: không thêm trang trí cho màn Ông bà
            thấy được — màn này dùng chung cho cả 2 vai). */}
        {!isElderMode && memory.cover_photo_url ? (
          <View style={styles.hero}>
            <Image source={{uri: memory.cover_photo_url}} style={styles.heroImage} resizeMode="cover" />
            <View style={styles.heroScrim} />
            <TouchableOpacity
              style={styles.heroBackButton}
              activeOpacity={0.7}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Quay lại Timeline">
              <Text style={styles.heroBackIcon}>←</Text>
            </TouchableOpacity>
            <View style={styles.heroTextBlock}>
              <Text style={styles.heroDate}>{formatDisplayDate(memory.event_date)}</Text>
              <Text style={styles.heroTitle} numberOfLines={2}>{memory.title}</Text>
              {memory.family_id && memory.family_id !== familyId && memory.family_name && (
                <Badge label={memory.family_name} variant="neutral" style={styles.heroFamilyBadge} />
              )}
            </View>
          </View>
        ) : (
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
        )}
        {!(!isElderMode && memory.cover_photo_url) && memory.family_id && memory.family_id !== familyId && memory.family_name && (
          <View style={styles.elderFamilyBadgeRow}>
            <Badge label={memory.family_name} variant="neutral" />
          </View>
        )}

        {/* Ngày + mô tả — khi đã có hero ảnh bìa ở trên thì chỉ còn cần hiện mô tả (ngày đã hiện trên ảnh) */}
        {!isElderMode && memory.cover_photo_url ? (
          memory.description ? (
            <Card style={styles.infoCard}>
              <Text style={styles.description}>{memory.description}</Text>
            </Card>
          ) : null
        ) : (
          <Card style={styles.infoCard}>
            <Text style={styles.eventDate}>
              {formatDisplayDate(memory.event_date)}
            </Text>
            {memory.description ? (
              <Text style={styles.description}>{memory.description}</Text>
            ) : null}
          </Card>
        )}

        {/* Thả cảm xúc — hiện cho cả 2 vai (giống nút tim ở SendHeartScreen/PhotoViewer) */}
        <View style={styles.reactionRow}>
          <TouchableOpacity
            style={[styles.heartBtn, memory.user_reaction === 'heart' && styles.heartBtnActive, isElderMode && styles.heartBtnElder]}
            activeOpacity={0.8}
            disabled={reacting}
            onPress={handleToggleHeart}
            accessibilityLabel="Thả tim">
            <Icon
              name={memory.user_reaction === 'heart' ? 'heart' : 'heart-outline'}
              size={isElderMode ? 24 : 17}
              color={memory.user_reaction === 'heart' ? Colors.danger : Colors.textSecondary}
              style={styles.heartBtnIcon}
            />
            <Text style={[styles.heartBtnText, memory.user_reaction === 'heart' && styles.heartBtnTextActive, isElderMode && styles.heartBtnTextElder]}>
              {memory.reaction_count > 0 ? memory.reaction_count : 'Thả tim'}
            </Text>
          </TouchableOpacity>
          {!isElderMode && (
            <View style={styles.commentBadge}>
              <Icon name="chatbubble-outline" size={13} color={Colors.textSecondary} />
              <Text style={styles.commentBadgeText}>{memory.comment_count > 0 ? `${memory.comment_count} bình luận` : 'Bình luận'}</Text>
            </View>
          )}
        </View>

        {/* Photo Grid */}
        {photos.length === 0 ? (
          <EmptyState
            icon="images-outline"
            title="Chưa có ảnh nào"
            message="Hãy thêm ảnh vào kỷ niệm này."
          />
        ) : (
          <>
          {!isElderMode && (
            <View style={styles.galleryTitleRow}>
              <Icon name="images-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.galleryTitle}>Thư viện ảnh ({photos.length})</Text>
            </View>
          )}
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
          </>
        )}

        {!isElderMode && photos.length > 0 && (
          <Text style={styles.deleteHint}>Chạm để xem lớn · Nhấn giữ để xoá ảnh</Text>
        )}

        {/* Bình luận — chỉ Con cháu (Ông bà ngại gõ chữ, chỉ có nút thả tim ở trên) */}
        {!isElderMode && (
          <Card style={styles.commentsSection}>
            <View style={styles.sectionTitleRow}>
              <Icon name="chatbubble-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.sectionTitle}>Bình luận ({memory.comment_count})</Text>
            </View>
            <View style={styles.commentInputRow}>
              <TextInput
                style={styles.commentInput}
                value={commentText}
                onChangeText={setCommentText}
                placeholder="Viết bình luận..."
                placeholderTextColor={Colors.textLight}
                multiline
              />
              <Button title="Gửi" onPress={handlePostComment} loading={posting} disabled={!commentText.trim()} fullWidth={false} size="sm" style={styles.commentSendBtn} />
            </View>
            {comments.length === 0 ? (
              <Text style={styles.noCommentText}>Chưa có bình luận nào — hãy là người đầu tiên!</Text>
            ) : (
              comments.map(c => (
                <View key={c.id} style={styles.commentRow}>
                  <Avatar uri={c.user.avatar_url} name={c.user.name} size={30} />
                  <View style={styles.commentTextBlock}>
                    <Text style={styles.commentAuthor}>{c.user.name}</Text>
                    <Text style={styles.commentContent}>{c.content}</Text>
                  </View>
                </View>
              ))
            )}
          </Card>
        )}

        {/* Contributors */}
        {contributors.length > 0 && (
          <Card style={styles.contributorsSection}>
            <View style={styles.sectionTitleRow}>
              <Icon name="person-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.sectionTitle}>Đóng góp:</Text>
            </View>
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
  // Hero (Con cháu, có ảnh bìa)
  hero: {width: '100%', aspectRatio: 4 / 3, position: 'relative'},
  heroImage: {width: '100%', height: '100%', backgroundColor: Colors.border},
  heroScrim: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%',
    backgroundColor: 'rgba(20,10,4,0.55)',
  },
  heroBackButton: {
    position: 'absolute', top: Spacing.md, left: Spacing.md,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.overlayOnDark,
    alignItems: 'center', justifyContent: 'center',
  },
  heroBackIcon: {fontSize: 18, color: Colors.white, fontWeight: '700'},
  heroTextBlock: {position: 'absolute', left: Spacing.lg, right: Spacing.lg, bottom: Spacing.md},
  heroDate: {fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '600', marginBottom: 4},
  heroTitle: {fontSize: 22, fontWeight: '800', color: Colors.white},
  heroFamilyBadge: {marginTop: Spacing.xs, alignSelf: 'flex-start'},
  elderFamilyBadgeRow: {paddingHorizontal: Spacing.lg, marginBottom: Spacing.sm, alignItems: 'flex-start'},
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
  galleryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  galleryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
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
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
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
  // Reaction row
  reactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  heartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heartBtnActive: {
    backgroundColor: Colors.dangerLight,
    borderColor: Colors.danger,
  },
  heartBtnElder: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    minHeight: 56,
  },
  heartBtnIcon: {},
  heartBtnText: {fontSize: 13, fontWeight: '700', color: Colors.textSecondary},
  heartBtnTextActive: {color: Colors.danger},
  heartBtnTextElder: {fontSize: 18},
  commentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  commentBadgeText: {fontSize: 13, fontWeight: '700', color: Colors.textSecondary},
  // Comments
  commentsSection: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  commentInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    fontSize: 14,
    color: Colors.textPrimary,
    maxHeight: 90,
  },
  commentSendBtn: {
    minWidth: 64,
  },
  noCommentText: {
    fontSize: 13,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.xs,
    gap: Spacing.sm,
  },
  commentTextBlock: {flex: 1},
  commentAuthor: {fontSize: 13, fontWeight: '700', color: Colors.textPrimary},
  commentContent: {fontSize: 13, color: Colors.textSecondary, marginTop: 2, lineHeight: 18},
});
