import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Alert,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {greetingService, Greeting} from '../../services/greetingService';
import GreetingCard from '../../components/GreetingCard';
import EmptyState from '../../components/EmptyState';

const REACTIONS = [
  {key: 'heart' as const, icon: '❤️', label: 'Cảm ơn con'},
  {key: 'smile' as const, icon: '😊', label: 'Vui lắm'},
  {key: 'thanks' as const, icon: '🙏', label: 'Cảm ơn'},
];

const PAGE_SIZE = 20;

interface FloatingHeartProps {
  startY: number;
  onComplete: () => void;
}

function FloatingHeart({startY, onComplete}: FloatingHeartProps) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(startY)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 1200,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: startY - 200,
        duration: 1200,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.5,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.5,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => onComplete());
  }, [opacity, translateY, scale, startY, onComplete]);

  return (
    <Animated.View
      style={[
        styles.floatingHeart,
        {
          opacity,
          transform: [{translateY}, {scale}],
        },
      ]}>
      <Text style={styles.floatingHeartText}>❤️</Text>
    </Animated.View>
  );
}

interface ElderGreetingsScreenProps {
  navigation: {goBack: () => void; navigate: (screen: string, params?: Record<string, unknown>) => void};
}

export default function ElderGreetingsScreen({navigation}: ElderGreetingsScreenProps) {
  const {user} = useAuthStore();

  const [greetings, setGreetings] = useState<Greeting[]>([]);
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [reactingId, setReactingId] = useState<string | null>(null);
  const [hearts, setHearts] = useState<Array<{id: number; startY: number}>>([]);

  const heartIdCounter = useRef<number>(0);

  const fetchGreetings = useCallback(async (pageNum: number) => {
    try {
      if (pageNum === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      const response = await greetingService.getReceivedGreetings(pageNum, PAGE_SIZE);
      if (response.data.success) {
        const newGreetings = response.data.data.greetings;
        if (pageNum === 1) {
          setGreetings(newGreetings);
        } else {
          setGreetings(prev => [...prev, ...newGreetings]);
        }
        setHasMore(newGreetings.length === PAGE_SIZE);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể tải lời chúc');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchGreetings(1);
  }, [fetchGreetings]);

  const spawnHeart = useCallback(() => {
    const id = heartIdCounter.current++;
    setHearts(prev => [...prev, {id, startY: 300}]);
  }, []);

  const removeHeart = useCallback((id: number) => {
    setHearts(prev => prev.filter(h => h.id !== id));
  }, []);

  const handleReact = useCallback(
    async (greetingId: string, reaction: 'heart' | 'smile' | 'thanks') => {
      if (reactingId) return;

      setReactingId(greetingId);
      try {
        await greetingService.react(greetingId, reaction);

        setGreetings(prev =>
          prev.map(g =>
            g.id === greetingId
              ? {...g, reaction, read_at: g.read_at || new Date().toISOString()}
              : g,
          ),
        );

        spawnHeart();

        const greeting = greetings.find(g => g.id === greetingId);
        const senderName = greeting?.sender.name || 'con cháu';
        Alert.alert(
          'Đã gửi phản hồi',
          `Đã gửi lời cảm ơn đến ${senderName}! ${REACTIONS.find(r => r.key === reaction)?.icon || '❤️'}`,
          [{text: 'OK'}],
        );
      } catch (err: unknown) {
        Alert.alert('Lỗi', 'Không thể gửi phản hồi, thử lại nhé!');
      } finally {
        setReactingId(null);
      }
    },
    [reactingId, greetings, spawnHeart],
  );

  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchGreetings(nextPage);
    }
  }, [loadingMore, hasMore, page, fetchGreetings]);

  const renderGreeting = ({item}: {item: Greeting}) => {
    const isReacted = item.reaction !== null;
    const reacted = isReacted;

    return (
      <GreetingCard
        senderName={item.sender.name}
        senderAvatar={item.sender.avatar_url}
        content={item.content}
        photo_url={item.photo_url}
        occasion={item.occasion}
        createdAt={item.created_at}
        reacted={reacted}
        reaction={item.reaction}
        isElderMode={true}
        onReact={
          isReacted
            ? undefined
            : (reaction: 'heart' | 'smile' | 'thanks') =>
                handleReact(item.id, reaction)
        }
        style={styles.greetingCard}
      />
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Đang tải lời chúc...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.loadingContainer}>
        <EmptyState
          icon="⚠️"
          title="Không thể tải lời chúc"
          message={error}
        />
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => fetchGreetings(1)}>
          <Text style={styles.retryText}>Thử lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Lời chúc từ gia đình</Text>
        <View style={styles.headerIcon}>
          <Text style={styles.bellIcon}>🔔</Text>
        </View>
      </View>

      {greetings.length === 0 ? (
        <EmptyState
          icon="💌"
          title="Chưa có lời chúc nào"
          message="Con cháu sẽ gửi lời chúc đến Ông/Bà ở đây"
        />
      ) : (
        <FlatList
          data={greetings}
          keyExtractor={item => item.id}
          renderItem={renderGreeting}
          contentContainerStyle={styles.listContent}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loadingMore}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.loadingMoreText}>Đang tải thêm...</Text>
              </View>
            ) : null
          }
        />
      )}

      {hearts.map(heart => (
        <FloatingHeart
          key={heart.id}
          startY={heart.startY}
          onComplete={() => removeHeart(heart.id)}
        />
      ))}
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
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: {
    fontSize: 22,
  },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  greetingCard: {
    marginBottom: Spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: 18,
    color: Colors.textSecondary,
  },
  retryButton: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  retryText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 18,
  },
  loadingMore: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  loadingMoreText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  floatingHeart: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 100,
  },
  floatingHeartText: {
    fontSize: 40,
  },
});
