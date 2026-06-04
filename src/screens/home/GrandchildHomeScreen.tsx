import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  FlatList,
  Image,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import {memoryService, Memory} from '../../services/memoryService';
import {greetingService, Greeting} from '../../services/greetingService';
import {healthService, HealthRecord} from '../../services/healthService';

interface UpcomingEvent {
  id: string;
  title: string;
  event_date: string;
  event_type: string;
  days_until: number;
}

interface HealthStatus {
  elderId: string;
  elderName: string;
  avatarUrl: string | null;
  steps: number;
  stepGoal: number;
  status: 'good' | 'warning' | 'needs_attention';
}

interface SubscriptionInfo {
  storagePercent: number;
  storageUsed: string;
  storageLimit: string;
}

export default function GrandchildHomeScreen() {
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(state => state.familyId);
  const familyName = useFamilyStore(state => state.familyName);
  const members = useFamilyStore(state => state.members);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEvent[]>([]);
  const [elderHealth, setElderHealth] = useState<HealthStatus[]>([]);
  const [recentMemories, setRecentMemories] = useState<Memory[]>([]);
  const [recentGreetings, setRecentGreetings] = useState<Greeting[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionInfo>({
    storagePercent: 0,
    storageUsed: '0 MB',
    storageLimit: '1 GB',
  });

  const fetchAllData = useCallback(async () => {
    if (!familyId) return;
    try {
      setError(null);

      const elderMembers = members.filter(m => m.role === 'elder');

      const [memoriesRes, greetingsRes, subRes] = await Promise.all([
        memoryService.getMemories(familyId, 1, 5),
        greetingService.getReceivedGreetings(1, 3),
        fetchSubscription(),
      ]);

      const memoriesData = memoriesRes.data?.data?.memories ?? [];
      setRecentMemories(memoriesData);

      const greetingsData = greetingsRes.data?.data?.greetings ?? [];
      setRecentGreetings(greetingsData);

      // Fetch upcoming events
      const eventsRes = await fetchUpcomingEvents(familyId);
      setUpcomingEvents(eventsRes);

      // Fetch health for each elder
      const healthStatuses = await fetchElderHealth(elderMembers);
      setElderHealth(healthStatuses);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi tải dữ liệu';
      setError(message);
    }
  }, [familyId, members]);

  const fetchUpcomingEvents = async (fid: string): Promise<UpcomingEvent[]> => {
    try {
      const res = await fetch(
        `https://api.goldenmemories.vn/v1/families/${fid}/events/upcoming?days=7`,
      );
      if (!res.ok) return [];
      const json = await res.json();
      return json.data?.events ?? [];
    } catch {
      return [];
    }
  };

  const fetchElderHealth = async (
    elders: {user_id: string; name: string; avatar_url: string | null}[],
  ): Promise<HealthStatus[]> => {
    const today = new Date().toISOString().split('T')[0];
    const results: HealthStatus[] = [];

    for (const elder of elders) {
      try {
        const res = await healthService.getRecord(today);
        const record: HealthRecord = res.data?.data;
        const steps = record?.steps ?? 0;
        const stepGoal = record?.step_goal ?? 5000;
        const percent = stepGoal > 0 ? steps / stepGoal : 0;

        let status: HealthStatus['status'] = 'needs_attention';
        if (percent >= 0.8) {
          status = 'good';
        } else if (percent >= 0.5) {
          status = 'warning';
        }

        results.push({
          elderId: elder.user_id,
          elderName: elder.name,
          avatarUrl: elder.avatar_url,
          steps,
          stepGoal,
          status,
        });
      } catch {
        results.push({
          elderId: elder.user_id,
          elderName: elder.name,
          avatarUrl: elder.avatar_url,
          steps: 0,
          stepGoal: 5000,
          status: 'needs_attention',
        });
      }
    }

    return results;
  };

  const fetchSubscription = async (): Promise<void> => {
    if (!familyId) return;
    try {
      const res = await fetch(
        `https://api.goldenmemories.vn/v1/families/${familyId}/subscription`,
      );
      if (!res.ok) return;
      const json = await res.json();
      const sub = json.data;
      if (sub) {
        setSubscription({
          storagePercent: sub.storage_percent ?? 0,
          storageUsed: sub.storage_used ?? '0 MB',
          storageLimit: sub.storage_limit ?? '1 GB',
        });
      }
    } catch {
      // keep defaults
    }
  };

  useEffect(() => {
    if (familyId) {
      setIsLoading(true);
      fetchAllData().finally(() => setIsLoading(false));
    }
  }, [familyId, fetchAllData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
  }, [fetchAllData]);

  if (isLoading) {
    return <LoadingScreen message="Đang tải trang chủ..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchAllData} />;
  }

  const hasUrgentEvents = upcomingEvents.some(e => e.days_until < 3);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>
              👋 Chào {user?.name ?? 'bạn'}!
            </Text>
            <Text style={styles.familyName}>
              {familyName ?? 'Gia đình'}{' '}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.settingsButton}
            activeOpacity={0.7}
            accessibilityLabel="Cài đặt"
            accessibilityRole="button">
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>

        {/* Upcoming Events */}
        <Card style={[styles.section, hasUrgentEvents && styles.urgentCard]}>
          <Text style={styles.sectionTitle}>📅 Sắp tới</Text>
          {upcomingEvents.length === 0 ? (
            <Text style={styles.emptyText}>
              Không có sự kiện nào trong 7 ngày tới
            </Text>
          ) : (
            upcomingEvents.map(event => {
              const isUrgent = event.days_until < 3;
              return (
                <TouchableOpacity
                  key={event.id}
                  style={styles.eventRow}
                  activeOpacity={0.7}>
                  <View style={styles.eventInfo}>
                    <Text
                      style={[
                        styles.eventDot,
                        {color: isUrgent ? Colors.danger : Colors.secondary},
                      ]}>
                      {isUrgent ? '🔴' : '🎂'}
                    </Text>
                    <View style={styles.eventTextBlock}>
                      <Text style={styles.eventTitle}>{event.title}</Text>
                      <Text style={styles.eventDate}>
                        {formatEventDate(event.event_date)} (còn{' '}
                        {event.days_until}
                        d)
                      </Text>
                    </View>
                  </View>
                  {isUrgent && (
                    <View style={styles.urgentBadge}>
                      <Text style={styles.urgentBadgeText}>GẤP</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </Card>

        {/* Elder Health */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>
            ❤️ Sức khoẻ Ông Bà hôm nay
          </Text>
          {elderHealth.length === 0 ? (
            <Text style={styles.emptyText}>
              Chưa có dữ liệu sức khoẻ
            </Text>
          ) : (
            elderHealth.map(health => {
              const percent =
                health.stepGoal > 0 ? health.steps / health.stepGoal : 0;
              const statusIcon =
                health.status === 'good'
                  ? '✅'
                  : health.status === 'warning'
                    ? '🟡'
                    : '🔴';
              return (
                <View key={health.elderId} style={styles.healthRow}>
                  <Avatar
                    uri={health.avatarUrl}
                    name={health.elderName}
                    size={40}
                  />
                  <View style={styles.healthInfo}>
                    <Text style={styles.healthName}>{health.elderName}</Text>
                    <Text style={styles.healthSteps}>
                      {health.steps.toLocaleString('vi-VN')} bước
                    </Text>
                    <ProgressBar
                      progress={percent}
                      height={6}
                      style={styles.healthProgress}
                    />
                  </View>
                  <Text style={styles.healthStatusIcon}>{statusIcon}</Text>
                </View>
              );
            })
          )}
        </Card>

        {/* Recent Memories */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>📷 Kỷ niệm mới nhất</Text>
          {recentMemories.length === 0 ? (
            <EmptyState
              icon="📷"
              title="Chưa có kỷ niệm nào"
              message="Hãy tạo kỷ niệm đầu tiên cho gia đình nhé!"
            />
          ) : (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={recentMemories}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.memoriesList}
              renderItem={({item}) => (
                <TouchableOpacity
                  style={styles.memoryThumbContainer}
                  activeOpacity={0.7}>
                  <Image
                    source={{uri: item.cover_photo_url}}
                    style={styles.memoryThumb}
                    resizeMode="cover"
                  />
                  <Text style={styles.memoryThumbTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                </TouchableOpacity>
              )}
            />
          )}

          {/* Storage Bar */}
          <View style={styles.storageSection}>
            <View style={styles.storageHeader}>
              <Text style={styles.storageLabel}>
                💾 {subscription.storageUsed} / {subscription.storageLimit}
              </Text>
              <Text
                style={[
                  styles.storagePercent,
                  subscription.storagePercent > 80 && styles.storagePercentDanger,
                ]}>
                {subscription.storagePercent}%
              </Text>
            </View>
            <ProgressBar
              progress={subscription.storagePercent / 100}
              height={8}
              style={styles.storageBar}
            />
            {subscription.storagePercent > 80 && (
              <TouchableOpacity style={styles.upgradeButton} activeOpacity={0.7}>
                <Text style={styles.upgradeButtonText}>Nâng cấp</Text>
              </TouchableOpacity>
            )}
          </View>
        </Card>

        {/* Recent Greetings */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>💌 Lời chúc gần đây</Text>
          {recentGreetings.length === 0 ? (
            <Text style={styles.emptyText}>Chưa có lời chúc nào</Text>
          ) : (
            recentGreetings.map(greeting => (
              <TouchableOpacity
                key={greeting.id}
                style={styles.greetingRow}
                activeOpacity={0.7}>
                <Avatar
                  uri={greeting.sender.avatar_url}
                  name={greeting.sender.name}
                  size={36}
                />
                <View style={styles.greetingContent}>
                  <Text style={styles.greetingSender}>
                    {greeting.sender.name}
                  </Text>
                  <Text style={styles.greetingText} numberOfLines={2}>
                    {greeting.content}
                  </Text>
                </View>
                <Text style={styles.greetingHeart}>❤️</Text>
              </TouchableOpacity>
            ))
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function formatEventDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate()}/${d.getMonth() + 1}`;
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
    paddingBottom: Spacing.sm,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  familyName: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  settingsIcon: {
    fontSize: 22,
  },
  // Sections
  section: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  urgentCard: {
    borderWidth: 1,
    borderColor: Colors.danger,
    backgroundColor: Colors.white,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    paddingVertical: Spacing.sm,
  },
  // Events
  eventRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  eventInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  eventDot: {
    fontSize: 18,
    marginRight: Spacing.sm,
  },
  eventTextBlock: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  eventDate: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  urgentBadge: {
    backgroundColor: Colors.danger,
    borderRadius: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  urgentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.white,
  },
  // Health
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  healthInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  healthName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  healthSteps: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  healthProgress: {
    marginTop: 4,
    width: '80%',
  },
  healthStatusIcon: {
    fontSize: 20,
    marginLeft: Spacing.sm,
  },
  // Memories
  memoriesList: {
    paddingRight: Spacing.md,
  },
  memoryThumbContainer: {
    width: 100,
    marginRight: Spacing.sm,
  },
  memoryThumb: {
    width: 100,
    height: 100,
    borderRadius: 12,
    backgroundColor: Colors.border,
  },
  memoryThumbTitle: {
    fontSize: 12,
    color: Colors.textPrimary,
    marginTop: 4,
    fontWeight: '500',
  },
  // Storage
  storageSection: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  storageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  storageLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  storagePercent: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.success,
  },
  storagePercentDanger: {
    color: Colors.danger,
  },
  storageBar: {
    marginTop: 4,
  },
  upgradeButton: {
    alignSelf: 'flex-end',
    marginTop: Spacing.sm,
    backgroundColor: Colors.danger,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  upgradeButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
  },
  // Greetings
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  greetingContent: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  greetingSender: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  greetingText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  greetingHeart: {
    fontSize: 18,
    marginLeft: Spacing.sm,
  },
});
