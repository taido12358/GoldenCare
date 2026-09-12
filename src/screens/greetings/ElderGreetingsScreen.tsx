import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {greetingService, Greeting, SentGreeting} from '../../services/greetingService';
import {toast} from '../../store/useToastStore';
import GreetingCard from '../../components/GreetingCard';
import EmptyState from '../../components/EmptyState';
import Avatar from '../../components/Avatar';
import Card from '../../components/Card';
import Icon from '../../components/Icon';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';
import ListReveal from '../../components/ListReveal';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

const REACTIONS = [
  {key: 'heart' as const, icon: '❤️', label: 'Cảm ơn con'},
  {key: 'smile' as const, icon: '😊', label: 'Vui lắm'},
  {key: 'thanks' as const, icon: '🙏', label: 'Cảm ơn'},
];

const PAGE_SIZE = 20;

type GreetingTab = 'received' | 'sent';

/** 1 lần gửi (gom nhiều người nhận cùng nội dung/dịp/phút) — khớp cách gom của web. */
interface SentGroup {
  key: string;
  content: string;
  occasion: string | null;
  photo_url: string | null;
  created_at: string;
  recipients: SentGreeting[];
}

function groupSent(sent: SentGreeting[]): SentGroup[] {
  const map = new Map<string, SentGroup>();
  for (const g of sent) {
    const key = [g.content, g.occasion ?? '', g.photo_url ?? '', (g.created_at ?? '').slice(0, 16)].join('|');
    let grp = map.get(key);
    if (!grp) {
      grp = {
        key,
        content: g.content,
        occasion: g.occasion,
        photo_url: g.photo_url,
        created_at: g.created_at,
        recipients: [],
      };
      map.set(key, grp);
    }
    grp.recipients.push(g);
  }
  return Array.from(map.values()).sort((a, b) =>
    (b.created_at ?? '').localeCompare(a.created_at ?? ''),
  );
}

function sentStatusLabel(g: SentGreeting): {text: string; color: string; bg: string} {
  if (g.reaction) {
    const icon = REACTIONS.find(r => r.key === g.reaction)?.icon ?? '❤️';
    return {text: `${icon} Đã phản hồi`, color: Colors.success, bg: Colors.successLight};
  }
  if (g.read_at) {
    return {text: '👀 Đã xem', color: Colors.secondary, bg: Colors.secondaryLight};
  }
  return {text: '🕓 Chưa xem', color: Colors.textSecondary, bg: Colors.background};
}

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
      <Icon name="heart" size={40} color={Colors.danger} />
    </Animated.View>
  );
}

export default function ElderGreetingsScreen() {
  const user = useAuthStore(s => s.user);
  // Ông bà giữ giao diện tối giản (chỉ Đã nhận); con cháu có thêm tab Đã gửi như web.
  const isElder = user?.role === 'elder';
  // "Cỡ chữ" chỉ áp dụng cho trải nghiệm Ông/Bà — con cháu giữ cỡ chữ cố định.
  const fontSizeScale = useFontSizeScale();
  const headerTitleSize = isElder
    ? scaledElderFontSize(24, fontSizeScale, 'headline')
    : undefined;

  const [tab, setTab] = useState<GreetingTab>('received');
  const [greetings, setGreetings] = useState<Greeting[]>([]);
  const [sentGreetings, setSentGreetings] = useState<SentGreeting[]>([]);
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
      setError(getFriendlyErrorMessage(err, 'Không thể tải lời chúc'));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchGreetings(1);
  }, [fetchGreetings]);

  // Tab Đã gửi chỉ dành cho con cháu — tải song song, lỗi thì bỏ qua êm.
  useEffect(() => {
    if (isElder) {return;}
    greetingService
      .getSentGreetings(1, 100)
      .then(res => setSentGreetings(res.data?.data?.greetings ?? []))
      .catch(() => undefined);
  }, [isElder]);

  const spawnHeart = useCallback(() => {
    const id = heartIdCounter.current++;
    setHearts(prev => [...prev, {id, startY: 300}]);
  }, []);

  const removeHeart = useCallback((id: number) => {
    setHearts(prev => prev.filter(h => h.id !== id));
  }, []);

  const handleReact = useCallback(
    async (greetingId: string, reaction: 'heart' | 'smile' | 'thanks') => {
      if (reactingId) {return;}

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
        toast.success(
          `Đã gửi lời cảm ơn đến ${senderName}! ${REACTIONS.find(r => r.key === reaction)?.icon || '❤️'}`,
        );
      } catch (err: unknown) {
        toast.error('Không thể gửi phản hồi, thử lại nhé!');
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

  const renderGreeting = ({item, index}: {item: Greeting; index: number}) => {
    const isReacted = item.reaction !== null;
    const reacted = isReacted;

    return (
      <ListReveal index={index}>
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
      </ListReveal>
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
          icon="alert-circle-outline"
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

  const sentGroups = groupSent(sentGreetings);

  const renderSentGroup = ({item, index}: {item: SentGroup; index: number}) => {
    const reactedCount = item.recipients.filter(r => r.reaction).length;
    return (
      <ListReveal index={index}>
      <Card style={styles.sentCard}>
        <View style={styles.sentCardHeader}>
          {item.occasion ? (
            <View style={styles.occasionChip}>
              <Text style={styles.occasionChipText}>🎉 {item.occasion}</Text>
            </View>
          ) : (
            <View />
          )}
          <Text style={styles.sentTime}>
            {new Date(item.created_at).toLocaleString('vi-VN')}
          </Text>
        </View>

        <Text style={styles.sentContent}>"{item.content}"</Text>

        <Text style={styles.sentSummary}>
          📬 Đã gửi tới {item.recipients.length} người · {reactedCount} đã phản hồi
        </Text>
        {item.recipients.map(r => {
          const status = sentStatusLabel(r);
          return (
            <View key={r.id} style={styles.recipientRow}>
              <Avatar uri={r.receiver.avatar_url} name={r.receiver.name} size={32} />
              <Text style={styles.recipientName} numberOfLines={1}>
                {r.receiver.name}
                {r.receiver.role === 'elder' ? ' 👵' : ''}
              </Text>
              <View style={[styles.statusPill, {backgroundColor: status.bg}]}>
                <Text style={[styles.statusPillText, {color: status.color}]}>
                  {status.text}
                </Text>
              </View>
            </View>
          );
        })}
      </Card>
      </ListReveal>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, headerTitleSize != null && {fontSize: headerTitleSize}]}>
          {isElder ? 'Lời chúc từ gia đình' : 'Hộp thư lời chúc'}
        </Text>
        <View style={styles.headerIcon}>
          <Icon name="notifications-outline" size={22} color={Colors.primary} />
        </View>
      </View>

      {!isElder && (
        <View style={styles.tabBar}>
          {(
            [
              ['received', `💌 Đã nhận (${greetings.length})`],
              ['sent', `📤 Đã gửi (${sentGroups.length})`],
            ] as [GreetingTab, string][]
          ).map(([t, label]) => (
            <TouchableOpacity
              key={t}
              style={[styles.tabButton, tab === t && styles.tabButtonActive]}
              onPress={() => setTab(t)}
              activeOpacity={0.7}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {tab === 'sent' && !isElder ? (
        sentGroups.length === 0 ? (
          <EmptyState
            icon="send-outline"
            title="Bạn chưa gửi lời chúc nào"
            message="Gửi một lời chúc ấm áp tới ông bà, cha mẹ hay người thân của bạn."
          />
        ) : (
          <FlashList
            data={sentGroups}
            keyExtractor={item => item.key}
            renderItem={renderSentGroup}
            contentContainerStyle={styles.listContent}
          />
        )
      ) : greetings.length === 0 ? (
        <EmptyState
          icon="mail-outline"
          title="Chưa có lời chúc nào"
          message={
            isElder
              ? 'Con cháu sẽ gửi lời chúc đến Ông/Bà ở đây'
              : 'Khi người thân gửi lời chúc, chúng sẽ xuất hiện ở đây.'
          }
        />
      ) : (
        <FlashList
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
  listContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  // Tabs (chỉ con cháu)
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: Colors.border,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: Colors.white,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  // Thẻ 1 lần gửi
  sentCard: {
    marginBottom: Spacing.lg,
  },
  sentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  occasionChip: {
    backgroundColor: Colors.secondaryLight,
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  occasionChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.secondary,
  },
  sentTime: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  sentContent: {
    fontSize: 16,
    color: Colors.textPrimary,
    lineHeight: 24,
    fontStyle: 'italic',
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sentSummary: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
  },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  recipientName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  statusPill: {
    borderRadius: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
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
});
