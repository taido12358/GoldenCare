import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
} from 'react-native';
import {FlashList, type FlashListRef} from '@shopify/flash-list';
import {useRoute, useNavigation, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {formatFull} from '../../utils/dateFormatter';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {toast} from '../../store/useToastStore';
import {memoryService} from '../../services/memoryService';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import ZoomableImage from '../../components/ZoomableImage';
import Icon from '../../components/Icon';
import type {RootStackParamList} from '../../navigation/AppNavigator';

interface PhotoItem {
  id: string;
  uri: string;
  uploadedByName?: string;
  takenAt?: string;
  eventDate?: string;
}

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');

export default function PhotoViewerScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'PhotoViewer'>>();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const photos = route.params.photos;
  const initialIndex = route.params.initialIndex ?? 0;
  const memoryId = route.params.memoryId;
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(state => state.familyId);
  const isElderMode = user?.role === 'elder';

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [hearts, setHearts] = useState<{id: number; x: number; y: number}[]>(
    [],
  );
  // Bug thật: trước đây nút tim chỉ đổi state cục bộ (likedPhotos theo từng ảnh) — không hề gọi
  // API, nên cảm xúc "biến mất" khi rời màn hình và không đồng bộ với các thành viên khác. Backend
  // chỉ lưu 1 cảm xúc CHO CẢ kỷ niệm (memory_reactions, xem memory.ts), không phải theo từng ảnh —
  // dùng đúng model đó (giống MemoryDetailScreen.tsx) thay vì Set theo photo id.
  const [reacted, setReacted] = useState(route.params.initialReaction === 'heart');
  const [reactionCount, setReactionCount] = useState(route.params.initialReactionCount);
  const [reacting, setReacting] = useState(false);

  const flatListRef = useRef<FlashListRef<PhotoItem>>(null);
  const headerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartIdCounter = useRef(0);
  const heartTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // Bug thật: spawnHeartAnimation đặt setTimeout xoá heart khỏi state sau 1s nhưng không hề dọn
  // dẹp — double-tap/bấm tim rồi rời màn hình (đóng, vuốt xuống, back) trong vòng 1s khiến
  // setTimeout gọi setHearts trên component đã unmount ("Can't perform a state update on an
  // unmounted component"). Dọn tất cả timer còn treo khi unmount.
  useEffect(() => () => {
    heartTimersRef.current.forEach(clearTimeout);
    heartTimersRef.current.clear();
  }, []);

  const resetHeaderTimer = useCallback(() => {
    if (headerTimerRef.current) {
      clearTimeout(headerTimerRef.current);
    }
    setIsHeaderVisible(true);
    headerTimerRef.current = setTimeout(() => {
      setIsHeaderVisible(false);
    }, 3000);
  }, []);

  useEffect(() => {
    resetHeaderTimer();
    return () => {
      if (headerTimerRef.current) {
        clearTimeout(headerTimerRef.current);
      }
    };
  }, [currentIndex, resetHeaderTimer]);

  const onViewableItemsChanged = useRef(
    ({viewableItems}: {viewableItems: {index: number | null}[]}) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setCurrentIndex(viewableItems[0].index);
      }
    },
  ).current;

  const viewabilityConfig = useRef({itemVisiblePercentThreshold: 50}).current;

  // Hiệu ứng bay lên thuần hình ảnh — không đổi state cảm xúc.
  const spawnHeartAnimation = useCallback((x: number, y: number) => {
    const heartId = heartIdCounter.current++;
    setHearts(prev => [...prev, {id: heartId, x, y}]);
    const timer = setTimeout(() => {
      heartTimersRef.current.delete(timer);
      setHearts(prev => prev.filter(h => h.id !== heartId));
    }, 1000);
    heartTimersRef.current.add(timer);
  }, []);

  const persistReaction = useCallback(
    async (nextReacted: boolean) => {
      if (!familyId || reacting) {return;}
      setReacting(true);
      const prevReacted = reacted;
      const prevCount = reactionCount;
      setReacted(nextReacted);
      setReactionCount(c => c + (nextReacted ? 1 : -1));
      try {
        const res = await memoryService.toggleReaction(familyId, memoryId, 'heart');
        const data = res.data?.data;
        setReacted((data?.user_reaction ?? null) === 'heart');
        setReactionCount(data?.reaction_count ?? prevCount);
      } catch (err: unknown) {
        toast.error(getFriendlyErrorMessage(err, 'Không thể thả cảm xúc. Vui lòng thử lại.'));
        setReacted(prevReacted);
        setReactionCount(prevCount);
      } finally {
        setReacting(false);
      }
    },
    [familyId, memoryId, reacted, reactionCount, reacting],
  );

  const handleHeartPress = () => {
    // Thả tim gần nút tim (góc trên phải) — khác vị trí double-tap (giữa nơi vừa bấm).
    spawnHeartAnimation(SCREEN_WIDTH - 60, 60);
    void persistReaction(!reacted);
  };

  const handleDoubleTapPhoto = () => {
    spawnHeartAnimation(SCREEN_WIDTH / 2 - 20, SCREEN_HEIGHT / 2 - 20);
    // Double-tap kiểu Instagram: chỉ THÊM cảm xúc nếu chưa có, không bỏ khi đã thả rồi.
    if (!reacted) {void persistReaction(true);}
  };

  const handleClose = () => {
    navigation.goBack();
  };

  const handleScreenPress = () => {
    resetHeaderTimer();
  };

  const renderPhoto = ({item}: {item: PhotoItem}) => (
    <View style={styles.photoContainer}>
      <ZoomableImage
        uri={item.uri}
        width={SCREEN_WIDTH}
        height={SCREEN_HEIGHT * 0.75}
        onSingleTap={handleScreenPress}
        onDoubleTap={handleDoubleTapPhoto}
        onDismiss={handleClose}
        onZoomChange={setIsZoomed}
      />
    </View>
  );

  const currentPhoto = photos[currentIndex];

  return (
    <View style={styles.container}>
      {/* Photo FlashList — item cỡ cố định (SCREEN_WIDTH x SCREEN_HEIGHT) nên đo/định vị tức thì */}
      <FlashList
        ref={flatListRef}
        data={photos}
        keyExtractor={item => item.id}
        renderItem={renderPhoto}
        horizontal
        pagingEnabled
        scrollEnabled={!isZoomed}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        onMomentumScrollEnd={() => {
          resetHeaderTimer();
        }}
      />

      {/* Hearts animation overlay */}
      {hearts.map(heart => (
        <AnimatedHeart key={heart.id} x={heart.x} y={heart.y} />
      ))}

      {/* Header - auto hides after 3s */}
      {isHeaderVisible && (
        <View style={styles.header}>
          {/* Close button */}
          <TouchableOpacity
            style={[
              styles.closeButton,
              isElderMode && styles.closeButtonElder,
            ]}
            onPress={handleClose}
            activeOpacity={0.7}
            accessibilityLabel="Đóng"
            accessibilityRole="button">
            <Text
              style={[
                styles.closeButtonText,
                isElderMode && styles.closeButtonTextElder,
              ]}>
              ← Đóng
            </Text>
          </TouchableOpacity>

          {/* Date info */}
          {currentPhoto?.eventDate && (
            <Text style={styles.dateText}>
              {formatFull(currentPhoto.eventDate)}
            </Text>
          )}

          {/* Heart button */}
          <TouchableOpacity
            style={[
              styles.heartButton,
              isElderMode && styles.heartButtonElder,
            ]}
            onPress={handleHeartPress}
            activeOpacity={0.6}
            accessibilityLabel="Thả tim"
            accessibilityRole="button">
            <Icon
              name={reacted ? 'heart' : 'heart-outline'}
              size={isElderMode ? 36 : 28}
              color={reacted ? Colors.danger : Colors.white}
              style={styles.heartIcon}
            />
            {reactionCount > 0 && (
              <Text style={styles.heartCountText}>{reactionCount}</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Photo counter - bottom */}
      <View style={styles.counterContainer}>
        <Text
          style={[styles.counterText, isElderMode && styles.counterTextElder]}>
          Ảnh {currentIndex + 1}/{photos.length}
        </Text>
      </View>
    </View>
  );
}

function AnimatedHeart({x, y}: {x: number; y: number}) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: -120,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.4,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.8,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [opacity, translateY, scale]);

  return (
    <Animated.View
      style={[
        styles.floatingHeart,
        {
          left: x - 20,
          top: y - 20,
          opacity,
          transform: [{translateY}, {scale}],
        },
      ]}
      pointerEvents="none">
      <Icon name="heart" size={36} color={Colors.danger} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.black,
  },
  photoContainer: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Header
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.overlayDimmer,
  },
  closeButton: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: 12,
    backgroundColor: Colors.overlayOnDark,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonElder: {
    minWidth: 56,
    minHeight: 56,
    borderRadius: 16,
  },
  closeButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.white,
  },
  closeButtonTextElder: {
    fontSize: 20,
  },
  dateText: {
    fontSize: 14,
    color: Colors.white,
    fontWeight: '500',
  },
  heartButton: {
    padding: Spacing.sm,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heartButtonElder: {
    minWidth: 56,
    minHeight: 56,
  },
  heartIcon: {},
  heartCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
    marginTop: 2,
  },
  // Counter
  counterContainer: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  counterText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
    backgroundColor: Colors.overlayDark,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: 12,
    overflow: 'hidden',
  },
  counterTextElder: {
    fontSize: 20,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  // Floating hearts
  floatingHeart: {
    position: 'absolute',
  },
});
