import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Animated,
} from 'react-native';
import {useRoute, useNavigation, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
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
  const photos = route.params.photos as PhotoItem[];
  const initialIndex = route.params.initialIndex ?? 0;
  const user = useAuthStore(state => state.user);
  const isElderMode = user?.role === 'elder';

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [hearts, setHearts] = useState<{id: number; x: number; y: number}[]>(
    [],
  );
  const [likedPhotos, setLikedPhotos] = useState<Set<string>>(new Set());

  const flatListRef = useRef<FlatList<PhotoItem>>(null);
  const headerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<number>(0);
  const heartIdCounter = useRef(0);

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

  const handleDoubleTap = (event: {nativeEvent: {locationX: number; locationY: number}}) => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;

    if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      // Double tap detected - spawn heart
      const photo = photos[currentIndex];
      if (photo) {
        const heartId = heartIdCounter.current++;
        setHearts(prev => [
          ...prev,
          {
            id: heartId,
            x: event.nativeEvent.locationX,
            y: event.nativeEvent.locationY,
          },
        ]);

        // Remove heart after animation
        setTimeout(() => {
          setHearts(prev => prev.filter(h => h.id !== heartId));
        }, 1000);

        // Mark photo as liked
        setLikedPhotos(prev => {
          const next = new Set(prev);
          next.add(photo.id);
          return next;
        });
      }
    }
    lastTapRef.current = now;
  };

  const handleHeartPress = () => {
    const photo = photos[currentIndex];
    if (!photo) {return;}

    setLikedPhotos(prev => {
      const next = new Set(prev);
      next.add(photo.id);
      return next;
    });

    // Spawn heart at center-right (near the heart button)
    const heartId = heartIdCounter.current++;
    setHearts(prev => [
      ...prev,
      {id: heartId, x: SCREEN_WIDTH - 60, y: 60},
    ]);
    setTimeout(() => {
      setHearts(prev => prev.filter(h => h.id !== heartId));
    }, 1000);
  };

  const handleClose = () => {
    navigation.goBack();
  };

  const handleScreenPress = () => {
    resetHeaderTimer();
  };

  const renderPhoto = ({item}: {item: PhotoItem}) => (
    <View style={styles.photoContainer}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={event => {
          handleScreenPress();
          handleDoubleTap(event);
        }}
        style={styles.photoTouchable}>
        <Image
          source={{uri: item.uri}}
          style={styles.fullScreenPhoto}
          resizeMode="contain"
        />
      </TouchableOpacity>
    </View>
  );

  const currentPhoto = photos[currentIndex];
  const isCurrentLiked = currentPhoto ? likedPhotos.has(currentPhoto.id) : false;

  return (
    <View style={styles.container}>
      {/* Photo FlatList */}
      <FlatList
        ref={flatListRef}
        data={photos}
        keyExtractor={item => item.id}
        renderItem={renderPhoto}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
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
              {formatDisplayDate(currentPhoto.eventDate)}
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
            <Text
              style={[
                styles.heartIcon,
                isElderMode && styles.heartIconElder,
                isCurrentLiked && styles.heartIconLiked,
              ]}>
              {isCurrentLiked ? '❤️' : '🤍'}
            </Text>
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
      <Text style={styles.floatingHeartText}>❤️</Text>
    </Animated.View>
  );
}

function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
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
  photoTouchable: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenPhoto: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.75,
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
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  closeButton: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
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
  heartIcon: {
    fontSize: 28,
  },
  heartIconElder: {
    fontSize: 36,
  },
  heartIconLiked: {
    // Already shows ❤️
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
    backgroundColor: 'rgba(0,0,0,0.5)',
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
  floatingHeartText: {
    fontSize: 36,
  },
});
