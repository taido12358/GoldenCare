import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Image,
  ActivityIndicator,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {useUploadQueueStore} from '../../store/useUploadQueueStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import OnThisDayCard from '../../components/OnThisDayCard';
import Icon from '../../components/Icon';
import {memoryService, Memory, MemorySort} from '../../services/memoryService';
import type {CreateMemoryQueueItem} from '../../store/useUploadQueueStore';
import {useRefetchOnFocus} from '../../hooks/useRefetchOnFocus';
import {retryQueueItem} from '../../services/uploadQueueService';
import {formatMedium} from '../../utils/dateFormatter';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import type {TimelineStackParamList} from '../../navigation/AppNavigator';

const PAGE_SIZE = 20;

interface TimelineItem {
  id: string;
  title: string;
  eventDate: string;
  coverPhotoUrl: string | null;
  photoCount: number;
  previewUrls: (string | null)[];
  createdByName: string;
  createdByAvatar: string | null;
  contributorCount: number;
  // Chỉ có ở kỷ niệm được tạo lúc offline, đang chờ/đã lỗi gửi lên server (xem
  // useUploadQueueStore) — chưa có id thật, không thể bấm vào xem chi tiết.
  isPending?: boolean;
  syncFailed?: boolean;
  queueLocalId?: string;
  // Cross-nhánh (ADR-0013): khác familyId đang xem = kỷ niệm phạm vi 'group' do 1 nhánh khác trong
  // cùng dòng họ tạo. Item tạo lúc offline (pendingTimelineItems) luôn cùng nhánh, không có field này.
  familyId?: string;
  familyName?: string | null;
}

export default function TimelineScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TimelineStackParamList>>();
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(state => state.familyId);

  const [memories, setMemories] = useState<TimelineItem[]>([]);
  const [page, setPage] = useState(1);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    formatMonth(new Date()),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [sort, setSort] = useState<MemorySort>('newest');
  const [totalCount, setTotalCount] = useState(0);

  const isElderMode = user?.role === 'elder';

  // Kỷ niệm tạo lúc offline (chưa có id thật từ server) — chỉ Con cháu mới tạo được (nút "+" đã ẩn
  // với Ông/Bà), nên chỉ chèn vào lưới ảnh của Con cháu, giữ màn Ông/Bà tối giản theo Rule 05.
  const queueItems = useUploadQueueStore(state => state.items);
  const pendingCreateItems = queueItems.filter(
    (it): it is CreateMemoryQueueItem => it.kind === 'create-memory',
  );
  const pendingTimelineItems: TimelineItem[] = isElderMode
    ? []
    : pendingCreateItems.map(it => ({
        id: it.localId,
        title: it.title,
        eventDate: it.eventDate,
        coverPhotoUrl: it.photos[0]?.uri ?? null,
        photoCount: it.photos.length,
        previewUrls: [it.photos[0]?.uri ?? null],
        createdByName: user?.name ?? '',
        createdByAvatar: null,
        contributorCount: 1,
        isPending: it.status !== 'failed',
        syncFailed: it.status === 'failed',
        queueLocalId: it.localId,
      }));

  const availableMonths = useRef(generateMonthOptions());
  // Chặn 2 lệnh gọi fetchMemories chồng nhau (vd bấm "Thử lại" liên tục, hoặc "Thử lại"
  // trong lúc pull-to-refresh đang chạy) — trước đây không có guard nào ở đây, chỉ dựa
  // vào cờ isLoading/isLoadingMore/refreshing riêng của TỪNG nơi gọi, không chặn được
  // trường hợp 2 nơi khác nhau cùng gọi hàm này gần như đồng thời.
  const isFetchingRef = useRef(false);

  const fetchMemories = useCallback(
    async (pageNum: number, month: string, append = false) => {
      if (!familyId || isFetchingRef.current) {return;}
      isFetchingRef.current = true;
      try {
        setError(null);

        const res = await memoryService.getMemories(
          familyId,
          pageNum,
          PAGE_SIZE,
          month,
          sort,
        );
        const rawMemories: Memory[] = res.data?.data?.memories ?? [];
        const pagination = res.data?.data?.pagination;
        const total = pagination?.total ?? 0;

        const items: TimelineItem[] = rawMemories.map(m => ({
          id: m.id,
          title: m.title,
          eventDate: m.event_date,
          coverPhotoUrl: m.cover_photo_url,
          photoCount: m.photo_count,
          previewUrls: [m.cover_photo_url],
          createdByName: m.created_by?.name ?? 'Không rõ',
          createdByAvatar: null,
          contributorCount: 1,
          familyId: m.family_id,
          familyName: m.family_name,
        }));

        if (append) {
          setMemories(prev => [...prev, ...items]);
        } else {
          setMemories(items);
        }

        setHasMore(pageNum * PAGE_SIZE < total);
        setTotalCount(total);
      } catch (err: unknown) {
        setError(getFriendlyErrorMessage(err, 'Không thể tải dữ liệu. Vui lòng thử lại.'));
      } finally {
        isFetchingRef.current = false;
      }
    },
    [familyId, sort],
  );

  useEffect(() => {
    if (familyId) {
      setIsLoading(true);
      setPage(1);
      fetchMemories(1, selectedMonth, false).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [familyId, selectedMonth, fetchMemories]);

  // Khi quay lại màn hình (vd: sau khi tạo kỷ niệm) → tải lại để thấy mục mới.
  // useRefetchOnFocus tự bỏ qua lần focus đầu tiên vì useEffect ở trên đã tải lúc mount.
  useRefetchOnFocus(
    useCallback(() => {
      if (familyId) {
        setPage(1);
        fetchMemories(1, selectedMonth, false);
      }
    }, [familyId, selectedMonth, fetchMemories]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(1);
    await fetchMemories(1, selectedMonth, false);
    setRefreshing(false);
  }, [selectedMonth, fetchMemories]);

  const onLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) {return;}
    setIsLoadingMore(true);
    const nextPage = page + 1;
    setPage(nextPage);
    await fetchMemories(nextPage, selectedMonth, true);
    setIsLoadingMore(false);
  }, [isLoadingMore, hasMore, page, selectedMonth, fetchMemories]);

  const onMonthSelect = (month: string) => {
    setSelectedMonth(month);
    setShowMonthPicker(false);
  };

  if (isLoading) {
    return <LoadingScreen message="Đang tải dòng thời gian..." />;
  }

  if (error && memories.length === 0) {
    return (
      <ErrorState
        message={error}
        onRetry={() => fetchMemories(1, selectedMonth, false)}
      />
    );
  }

  // Ông/Bà: giữ nguyên dạng timeline dọc (ngày + tên người tạo to, dễ đọc) theo Rule 05 —
  // không đổi sang lưới ảnh dày đặc, khó nhìn với người lớn tuổi.
  const renderTimelineItemElder = ({item, index}: {item: TimelineItem; index: number}) => (
    <ListReveal index={index} style={styles.timelineRow}>
      <View style={styles.timelineLeft}>
        <View style={styles.timelineDot} />
        <View style={styles.timelineLine} />
      </View>
      <TouchableOpacity
        style={styles.timelineContent}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('MemoryDetail', {memoryId: item.id})}>
        <View style={styles.itemHeader}>
          <Text style={styles.itemDate}>{formatMedium(item.eventDate)}</Text>
          <Text style={styles.itemTitle}>— {item.title}</Text>
          {item.familyId && item.familyId !== familyId && item.familyName && (
            <Badge label={item.familyName} variant="neutral" />
          )}
        </View>
        <View style={[styles.previewRow, styles.previewRowElder]}>
          {item.previewUrls.slice(0, 1).map((url, idx) =>
            url ? (
              <Image
                key={`${item.id}-${idx}`}
                source={{uri: url}}
                style={styles.previewThumbElder}
                resizeMode="cover"
              />
            ) : (
              <View key={`${item.id}-${idx}`} style={[styles.previewThumbElder, styles.previewThumbPlaceholder]}>
                <Icon name="image-outline" size={32} color={Colors.textLight} />
              </View>
            ),
          )}
          {item.photoCount > 1 && (
            <View style={styles.photoCountBadge}>
              <Text style={styles.photoCountBadgeText}>+{item.photoCount - 1}</Text>
            </View>
          )}
        </View>
        <View style={styles.creatorRow}>
          <Avatar name={item.createdByName} size={28} />
          <Text style={[styles.creatorName, styles.creatorNameElder]}>
            {item.createdByName}
          </Text>
        </View>
      </TouchableOpacity>
    </ListReveal>
  );

  // Con cháu: lưới ảnh vuông sát cạnh — giống cách trình duyệt ảnh trên điện thoại (Google
  // Photos/Ảnh iOS) hiển thị album, thay vì danh sách dòng thời gian chữ + ảnh nhỏ trước đây.
  const renderGridItem = ({item, index}: {item: TimelineItem; index: number}) => {
    const coverUrl = item.previewUrls[0];
    const handlePress = () => {
      if (item.syncFailed && item.queueLocalId) {
        retryQueueItem(item.queueLocalId);
        return;
      }
      if (item.isPending) {return;} // chưa có id thật, chưa thể mở xem chi tiết
      navigation.navigate('MemoryDetail', {memoryId: item.id});
    };
    // Theo góp ý UI/UX (đánh giá độ rõ ràng cho người dùng lớn tuổi, không rành công nghệ):
    // báo rõ bằng accessibilityLabel cho bộ đọc màn hình, vì badge trạng thái chỉ là ảnh/text
    // nhỏ trên thumbnail, không phải lúc nào cũng đọc được rõ ràng qua giọng đọc mặc định.
    const pendingA11yLabel = item.syncFailed
      ? `${item.title}, chưa gửi lên được, chạm để thử gửi lại`
      : item.isPending
      ? `${item.title}, đã lưu vào máy, đang chờ gửi khi có mạng`
      : undefined;
    return (
      <ListReveal index={Math.min(index, 8)} style={styles.gridCellWrap}>
        <TouchableOpacity
          style={styles.gridCell}
          activeOpacity={0.85}
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={pendingA11yLabel}>
          {coverUrl ? (
            <Image source={{uri: coverUrl}} style={styles.gridImage} resizeMode="cover" />
          ) : (
            <View style={[styles.gridImage, styles.previewThumbPlaceholder]}>
              <Icon name="image-outline" size={28} color={Colors.textLight} />
            </View>
          )}
          <View style={styles.gridScrim} />
          {item.photoCount > 1 && (
            <View style={styles.gridPhotoCountBadge}>
              <Icon name="images-outline" size={11} color={Colors.white} />
              <Text style={styles.gridPhotoCountText}>{item.photoCount}</Text>
            </View>
          )}
          {(item.isPending || item.syncFailed) ? (
            // Theo góp ý UI/UX: badge lỗi rút ngắn còn "Thử lại" — chữ dài dễ bị cắt trên
            // thumbnail lưới 3 cột; badge "đang chờ" đổi sang tông trung tính (neutral) thay
            // vì vàng cảnh báo, tránh khiến người dùng lớn tuổi tưởng app đang gặp sự cố.
            <Badge
              label={item.syncFailed ? 'Thử lại' : 'Đang chờ'}
              variant={item.syncFailed ? 'danger' : 'neutral'}
              style={styles.gridPendingBadge}
            />
          ) : (
            // Item chờ gửi luôn cùng nhánh (tạo lúc offline) — không xung đột vị trí với badge nhánh.
            item.familyId && item.familyId !== familyId && item.familyName && (
              <Badge label={item.familyName} variant="neutral" style={styles.gridPendingBadge} />
            )
          )}
          <Text style={styles.gridTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.gridDate} numberOfLines={1}>{formatMedium(item.eventDate)}</Text>
        </TouchableOpacity>
      </ListReveal>
    );
  };

  const renderFooter = () => {
    if (!isLoadingMore) {return null;}
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.footerText}>Đang tải thêm...</Text>
      </View>
    );
  };

  const renderEmpty = () => (
    <EmptyState
      icon="camera-outline"
      title="Chưa có kỷ niệm nào"
      message="Hãy tạo kỷ niệm đầu tiên cho gia đình nhé!"
    />
  );

  // Chỉ Con cháu — giữ màn Ông bà tối giản theo Rule 05, không thêm khối mới.
  const renderHeader = () => (
    <>
      {!isElderMode && queueItems.length > 0 && (
        // Theo góp ý UI/UX: đổi nền vàng cảnh báo sang tông trung tính ấm (backgroundAlt) +
        // đổi câu chữ sang hướng trấn an ("đã lưu vào máy") thay vì chỉ nói "đang chờ" —
        // tránh gây cảm giác lo lắng/app gặp sự cố cho người dùng lớn tuổi không rành công nghệ.
        <View style={styles.pendingBanner} accessibilityLabel={`Đã lưu ${queueItems.length} mục vào máy, sẽ tự động gửi khi có mạng`}>
          <Icon name="cloud-upload-outline" size={16} color={Colors.textSecondary} />
          <Text style={styles.pendingBannerText}>
            Đã lưu {queueItems.length} mục vào máy. Sẽ tự động gửi khi có mạng.
          </Text>
        </View>
      )}
      {!isElderMode && familyId && (
        <OnThisDayCard
          familyId={familyId}
          onPressMemory={memoryId => navigation.navigate('MemoryDetail', {memoryId})}
        />
      )}
    </>
  );

  const displayItems = [...pendingTimelineItems, ...memories];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <FadeInView style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Kỷ niệm</Text>
          {totalCount > 0 && <Text style={styles.headerSubtitle}>{totalCount} kỷ niệm</Text>}
        </View>
        <View style={styles.headerActions}>
          {!isElderMode && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => navigation.navigate('YearInReview')}
              activeOpacity={0.7}
              accessibilityLabel="Năm nhìn lại">
              <Icon name="sparkles-outline" size={18} color={Colors.primary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.sortButton, isElderMode && styles.sortButtonElder]}
            onPress={() => setSort(s => (s === 'newest' ? 'oldest' : 'newest'))}
            activeOpacity={0.7}
            accessibilityLabel="Đổi thứ tự sắp xếp theo thời gian">
            <Text style={[styles.sortButtonText, isElderMode && styles.sortButtonTextElder]}>
              {sort === 'newest' ? '↓ Mới nhất' : '↑ Cũ nhất'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerButton, isElderMode && styles.headerButtonElder]}
            onPress={() => setShowMonthPicker(!showMonthPicker)}
            activeOpacity={0.7}
            accessibilityLabel="Chọn tháng">
            <Icon name="calendar-outline" size={isElderMode ? 26 : 18} color={Colors.primary} />
          </TouchableOpacity>
        </View>
      </FadeInView>

      {/* Month Picker */}
      <TouchableOpacity
        style={styles.monthSelector}
        onPress={() => setShowMonthPicker(!showMonthPicker)}
        activeOpacity={0.7}>
        <Text style={styles.monthSelectorText}>
          {formatMonthDisplay(selectedMonth)}
        </Text>
        <Text style={styles.monthSelectorArrow}>▼</Text>
      </TouchableOpacity>

      {showMonthPicker && (
        <Card style={styles.monthDropdown} padding={8}>
          <ScrollView
            style={styles.monthDropdownScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {availableMonths.current.map(month => {
              const isSelected = month.value === selectedMonth;
              return (
                <TouchableOpacity
                  key={month.value}
                  style={[
                    styles.monthOption,
                    isSelected && styles.monthOptionSelected,
                  ]}
                  onPress={() => onMonthSelect(month.value)}
                  activeOpacity={0.7}>
                  {isSelected && (
                    <Text style={styles.monthOptionCheck}>✓</Text>
                  )}
                  <Text
                    style={[
                      styles.monthOptionText,
                      isSelected && styles.monthOptionTextSelected,
                    ]}
                    numberOfLines={1}>
                    {month.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Card>
      )}

      {/* Danh sách: Ông/Bà dùng timeline dọc, Con cháu dùng lưới ảnh 3 cột kiểu ứng dụng Ảnh */}
      <FlashList
        key={isElderMode ? 'timeline' : 'grid'}
        data={displayItems}
        keyExtractor={item => item.id}
        renderItem={isElderMode ? renderTimelineItemElder : renderGridItem}
        numColumns={isElderMode ? 1 : 3}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        contentContainerStyle={isElderMode ? styles.listContent : styles.gridListContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
      />

      {/* FAB - Grandchild only */}
      {!isElderMode && (
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('CreateMemory')}
          accessibilityLabel="Tạo kỷ niệm mới"
          accessibilityRole="button">
          <Text style={styles.fabIcon}>+</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

function formatMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthDisplay(month: string): string {
  const [y, m] = month.split('-');
  const monthNames = [
    'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
    'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
  ];
  return `${monthNames[parseInt(m, 10) - 1]}, ${y}`;
}

function generateMonthOptions(): {label: string; value: string}[] {
  const options: {label: string; value: string}[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = formatMonth(d);
    const label = formatMonthDisplay(value);
    options.push({label, value});
  }
  return options;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sortButton: {
    paddingHorizontal: Spacing.md,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortButtonElder: {
    height: 56,
    borderRadius: 28,
    paddingHorizontal: Spacing.lg,
  },
  sortButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  sortButtonTextElder: {
    fontSize: 17,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonElder: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  // Month Selector
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  monthSelectorText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginRight: Spacing.sm,
  },
  monthSelectorArrow: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  monthDropdown: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  monthDropdownScroll: {
    maxHeight: 264,
  },
  monthOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: 8,
    minHeight: 44,
  },
  monthOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  monthOptionCheck: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '700',
    marginRight: 8,
    width: 16,
  },
  monthOptionText: {
    fontSize: 15,
    color: Colors.textPrimary,
    flex: 1,
  },
  monthOptionTextSelected: {
    fontWeight: '700',
    color: Colors.primary,
  },
  // List (Ông/Bà — timeline dọc)
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 100,
  },
  // Lưới ảnh (Con cháu) — sát cạnh, 3 cột, giống app Ảnh trên điện thoại.
  // FlashList (khác FlatList) không hỗ trợ `columnWrapperStyle` — gap ngang giữa các cột được
  // thay bằng padding trên chính từng ô (1px mỗi bên = 2px gap, khớp số cũ).
  gridListContent: {
    paddingHorizontal: 1,
    paddingBottom: 100,
  },
  gridCellWrap: {
    flex: 1 / 3,
    paddingHorizontal: 1,
    marginBottom: 2,
  },
  gridCell: {
    aspectRatio: 1,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: Colors.border,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
    backgroundColor: Colors.overlayDark,
  },
  gridPhotoCountBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.overlayDarker,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  gridPhotoCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.white,
  },
  gridTitle: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 20,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  gridDate: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 6,
    fontSize: 10,
    color: Colors.white,
    opacity: 0.85,
  },
  gridPendingBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
  },
  // Banner "đang chờ gửi"
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 12,
  },
  pendingBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  // Timeline Items (Ông/Bà)
  timelineRow: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  timelineLeft: {
    width: 32,
    alignItems: 'center',
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
    marginTop: 8,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.border,
    marginTop: 4,
  },
  timelineContent: {
    flex: 1,
    marginLeft: Spacing.sm,
    marginBottom: Spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  itemDate: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginLeft: Spacing.xs,
    flex: 1,
  },
  // Previews (Ông/Bà)
  previewRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: Spacing.sm,
  },
  previewRowElder: {
    gap: 0,
  },
  previewThumbElder: {
    width: 120,
    height: 120,
    borderRadius: 12,
  },
  previewThumbPlaceholder: {
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCountBadge: {
    position: 'absolute',
    bottom: 0,
    right: -30,
    backgroundColor: Colors.overlayDarker,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  photoCountBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  // Creator
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  creatorName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  creatorNameElder: {
    fontSize: 16,
  },
  // Footer
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  footerText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  // FAB
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  fabIcon: {
    fontSize: 32,
    color: Colors.white,
    lineHeight: 34,
  },
});
