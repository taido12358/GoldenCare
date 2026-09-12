import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Image,
  Pressable,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import type {CompositeNavigationProp} from '@react-navigation/native';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing, Radius, Elevation} from '../../theme/spacing';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import VoiceReminderCard from '../../components/VoiceReminderCard';
import OnThisDayCard from '../../components/OnThisDayCard';
import FadeInView from '../../components/FadeInView';
import PressScale from '../../components/PressScale';
import NotificationBell from '../../components/NotificationBell';
import OnboardingTour, {hasSeenOnboardingTour} from '../../components/OnboardingTour';
import {memoryService, Memory} from '../../services/memoryService';
import {greetingService, Greeting} from '../../services/greetingService';
import {healthService, HealthRecord} from '../../services/healthService';
import {calendarService, CalendarEvent} from '../../services/calendarService';
import {subscriptionService, Subscription} from '../../services/subscriptionService';
import {logger} from '../../utils/logger';
import {formatShort, todayYMD} from '../../utils/dateFormatter';
import type {HomeStackParamList, MainTabParamList} from '../../navigation/AppNavigator';
import Icon from '../../components/Icon';

type GrandchildNavProp = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'GrandchildHome'>,
  BottomTabNavigationProp<MainTabParamList>
>;

type UpcomingEvent = Pick<CalendarEvent, 'id' | 'title' | 'event_type' | 'days_until' | 'solar_date'>;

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

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {return `${Math.round(bytes / 1024)} KB`;}
  if (bytes < 1024 * 1024 * 1024) {return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;}
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function getGreetingByHour(): string {
  const h = new Date().getHours();
  if (h < 12) {return 'Chào buổi sáng';}
  if (h < 18) {return 'Chào buổi chiều';}
  return 'Chào buổi tối';
}

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/** "Thứ Ba, 05/09" theo giờ địa phương — nhãn ngày dưới chip gia đình ở header. */
function getTodayLabel(): string {
  const d = new Date();
  return `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function GrandchildHomeScreen() {
  const navigation = useNavigation<GrandchildNavProp>();
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(state => state.familyId);
  const familyName = useFamilyStore(state => state.familyName);
  const members = useFamilyStore(state => state.members);

  const mountedRef = useRef(true);
  useEffect(() => {
    return () => { mountedRef.current = false; };
  }, []);

  // Đọc cờ MMKV 1 lần lúc mount — hiện tour giới thiệu nếu lần đầu mở app.
  const [showTour, setShowTour] = useState(() => !hasSeenOnboardingTour());
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
    if (!familyId) {return;}
    try {
      const elderMembers = members.filter(m => m.role === 'elder');
      const [memoriesRes, greetingsRes, , eventsData, healthData] = await Promise.all([
        memoryService.getMemories(familyId, 1, 5),
        greetingService.getReceivedGreetings(1, 3),
        fetchSubscription(familyId),
        fetchUpcomingEvents(familyId),
        fetchElderHealth(elderMembers),
      ]);
      if (!mountedRef.current) {return;}
      setRecentMemories(memoriesRes.data?.data?.memories ?? []);
      setRecentGreetings(greetingsRes.data?.data?.greetings ?? []);
      setUpcomingEvents(eventsData);
      setElderHealth(healthData);
    } catch (err: unknown) {
      logger.warn('GrandchildHome: tải dữ liệu trang chủ thất bại', err);
    }
  }, [familyId, members]);

  const fetchUpcomingEvents = async (fid: string): Promise<UpcomingEvent[]> => {
    try {
      const res = await calendarService.getUpcomingEvents(fid, 7);
      return res.data?.data?.events ?? [];
    } catch (err: unknown) {
      logger.warn('GrandchildHome: tải sự kiện sắp tới thất bại', err);
      return [];
    }
  };

  const fetchElderHealth = async (
    elders: {user_id: string; name: string; avatar_url: string | null}[],
  ): Promise<HealthStatus[]> => {
    const today = todayYMD();   // ngày LOCAL — không dùng UTC
    return Promise.all(
      elders.map(async elder => {
        try {
          const res = await healthService.getRecord(today, elder.user_id);
          const record: HealthRecord = res.data?.data;
          const steps = record?.steps ?? 0;
          const stepGoal = record?.step_goal ?? 5000;
          const pct = stepGoal > 0 ? steps / stepGoal : 0;
          const result: HealthStatus = {
            elderId: elder.user_id,
            elderName: elder.name,
            avatarUrl: elder.avatar_url,
            steps,
            stepGoal,
            status: pct >= 0.8 ? 'good' : pct >= 0.5 ? 'warning' : 'needs_attention',
          };
          return result;
        } catch (err: unknown) {
          logger.warn('GrandchildHome: tải sức khoẻ ông bà thất bại', elder.user_id, err);
          const fallback: HealthStatus = {
            elderId: elder.user_id,
            elderName: elder.name,
            avatarUrl: elder.avatar_url,
            steps: 0,
            stepGoal: 5000,
            status: 'needs_attention',
          };
          return fallback;
        }
      }),
    );
  };

  const fetchSubscription = async (fid: string): Promise<void> => {
    try {
      const res = await subscriptionService.getCurrentSubscription(fid);
      const sub: Subscription = res.data?.data;
      if (sub) {
        setSubscription({
          storagePercent: sub.storage_percent ?? 0,
          storageUsed: formatBytes(sub.storage_used_bytes ?? 0),
          storageLimit: formatBytes(sub.storage_limit_bytes ?? 1073741824),
        });
      }
    } catch (err: unknown) {
      logger.warn('GrandchildHome: tải gói cước thất bại', err);
    }
  };

  useEffect(() => {
    if (familyId) {
      setIsLoading(true);
      fetchAllData().finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [familyId, fetchAllData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
  }, [fetchAllData]);

  if (isLoading) {return <LoadingScreen message="Đang tải trang chủ..." />;}

  const hasUrgentEvents = upcomingEvents.some(e => e.days_until < 3);
  const firstName = user?.name?.split(' ').pop() ?? 'bạn';

  return (
    <>
      {showTour && <OnboardingTour onDone={() => setShowTour(false)} />}
      <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} tintColor={Colors.primary} />
        }>

        {/* ── Header ── */}
        <FadeInView style={styles.header}>
          <View style={styles.headerBg}>
            <View style={styles.glowOne} />
            <View style={styles.glowTwo} />
          </View>
          <View style={styles.headerContent}>
            <View style={styles.headerTop}>
              <View>
                <Text style={styles.greeting}>{getGreetingByHour()},</Text>
                <Text style={styles.userName}>{firstName} 👋</Text>
              </View>
              <View style={styles.headerActions}>
                <TouchableOpacity
                  style={styles.searchBtn}
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('GlobalSearch')}
                  accessibilityLabel="Tìm kiếm">
                  <Icon name="search-outline" color={Colors.white} size={18} style={styles.searchIcon} />
                </TouchableOpacity>
                <NotificationBell onPress={() => navigation.navigate('Notifications')} />
                <TouchableOpacity
                  style={styles.avatarBtn}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('SettingsTab', {screen: 'Profile'})}>
                  <Avatar uri={user?.avatar_url ?? null} name={user?.name ?? ''} size={42} />
                </TouchableOpacity>
              </View>
            </View>

            {familyName ? (
              <View style={styles.familyChip}>
                <Icon name="home-outline" color={Colors.white} size={14} style={styles.familyChipIcon} />
                <Text style={styles.familyChipText}>{familyName}</Text>
                <View style={styles.familyChipDot} />
                <Text style={styles.familyChipDate}>{getTodayLabel()}</Text>
              </View>
            ) : null}
          </View>
        </FadeInView>

        <View style={styles.body}>
          {/* ── Nhắc bằng giọng nói hôm nay ── */}
          {familyId ? <VoiceReminderCard familyId={familyId} /> : null}

          {/* ── Ngày này năm xưa ── */}
          {familyId ? (
            <OnThisDayCard
              familyId={familyId}
              onPressMemory={memoryId =>
                navigation.navigate('TimelineTab', {screen: 'MemoryDetail', params: {memoryId}})
              }
            />
          ) : null}

          {/* ── Quick actions ── */}
          <FadeInView delay={70}>
            <SectionHeader title="Thao tác nhanh" emoji="flash-outline" />
            <View style={styles.quickRow}>
              {([
                {icon: 'camera-outline', label: 'Kỷ niệm', bg: Colors.tintBlue, color: Colors.primary, onPress: () => navigation.navigate('TimelineTab')},
                {icon: 'calendar-outline', label: 'Lịch', bg: Colors.tintGreen, color: Colors.success, onPress: () => navigation.navigate('CalendarTab')},
                {icon: 'mail-outline', label: 'Lời chúc', bg: Colors.tintYellow, color: Colors.secondary, onPress: () => navigation.navigate('TemplateBrowser')},
                {icon: 'heart', label: 'Sức khoẻ', bg: Colors.tintRed, color: Colors.danger, onPress: () => navigation.navigate('HealthTab')},
              ] as const).map(item => (
                <PressScale key={item.label} style={styles.quickItem} onPress={item.onPress} accessibilityLabel={item.label}>
                  <View style={[styles.quickIcon, {backgroundColor: item.bg}]}>
                    <Icon name={item.icon} color={item.color} size={25} style={styles.quickIconText} />
                  </View>
                  <Text style={[styles.quickLabel, {color: item.color}]}>{item.label}</Text>
                </PressScale>
              ))}
            </View>
          </FadeInView>

          {/* ── Upcoming Events ── */}
          <FadeInView delay={140}>
          <SectionHeader title="Sắp tới" emoji="calendar-outline" badge={hasUrgentEvents ? 'GẤP' : undefined} />
          {upcomingEvents.length === 0 ? (
            <Card style={styles.card} elevation="low">
              <Text style={styles.emptyRow}>Không có sự kiện trong 7 ngày tới</Text>
            </Card>
          ) : (
            <>
              <View style={styles.eventGrid}>
                {upcomingEvents.slice(0, 4).map(ev => {
                  const urgent = ev.days_until < 3;
                  return (
                    <PressScale
                      key={ev.id}
                      style={styles.eventCardWrap}
                      onPress={() =>
                        navigation.navigate('CalendarTab', {
                          screen: 'EventDetail',
                          params: {eventId: ev.id, title: ev.title},
                        })
                      }>
                      <View style={[styles.eventCard, urgent && styles.eventCardUrgent]}>
                        <View style={styles.eventCardTop}>
                          <Icon
                          name={urgent ? 'alert-circle' : 'gift-outline'}
                          color={urgent ? Colors.danger : Colors.primary}
                          size={18}
                          style={styles.eventCardIcon}
                        />
                          <View style={[styles.eventDaysPill, urgent && styles.eventDaysPillUrgent]}>
                            <Text style={[styles.eventDaysText, urgent && styles.eventDaysTextUrgent]}>
                              Còn {ev.days_until} ngày
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.eventCardTitle} numberOfLines={2}>{ev.title}</Text>
                        <Text style={styles.eventCardSub}>{formatShort(ev.solar_date)}</Text>
                      </View>
                    </PressScale>
                  );
                })}
              </View>
              <Card style={styles.card} elevation="flat" padding={0}>
                <TouchableOpacity
                  style={styles.seeAllRow}
                  activeOpacity={0.7}
                  onPress={() =>
                    navigation.navigate('CalendarTab', {
                      screen: 'UpcomingEvents',
                      params: {days: 30},
                    })
                  }>
                  <Text style={styles.seeAllText}>Xem tất cả sự kiện ›</Text>
                </TouchableOpacity>
              </Card>
            </>
          )}
          </FadeInView>

          {/* ── Elder Health ── */}
          <FadeInView delay={200}>
          <SectionHeader title="Sức khoẻ Ông Bà hôm nay" emoji="heart-outline" />
          <Card style={styles.card} elevation="low">
            {elderHealth.length === 0 ? (
              <Text style={styles.emptyRow}>Chưa có dữ liệu sức khoẻ</Text>
            ) : (
              elderHealth.map((h, i) => {
                const pct = h.stepGoal > 0 ? h.steps / h.stepGoal : 0;
                const icon = h.status === 'good' ? 'checkmark-circle' : h.status === 'warning' ? 'alert-circle' : 'close-circle';
                const iconColor = h.status === 'good' ? Colors.success : h.status === 'warning' ? Colors.warning : Colors.danger;
                return (
                  <Pressable
                    key={h.elderId}
                    style={[styles.healthRow, i > 0 && styles.listDivider]}
                    onPress={() =>
                      navigation.navigate('SendHeart', {
                        elderId: h.elderId,
                        elderName: h.elderName,
                        steps: h.steps,
                        stepGoal: h.stepGoal,
                      })
                    }>
                    <Avatar uri={h.avatarUrl} name={h.elderName} size={38} />
                    <View style={styles.healthInfo}>
                      <View style={styles.healthMeta}>
                        <Text style={styles.healthName}>{h.elderName}</Text>
                        <Text style={styles.healthSteps}>{h.steps.toLocaleString('vi-VN')} bước</Text>
                      </View>
                      <ProgressBar progress={pct} height={6} />
                    </View>
                    <Icon name={icon} color={iconColor} size={20} style={styles.healthIcon} />
                  </Pressable>
                );
              })
            )}
          </Card>
          </FadeInView>

          {/* ── Recent Memories ── */}
          <FadeInView delay={260}>
          <SectionHeader title="Kỷ niệm mới nhất" emoji="camera-outline" />
          <Card style={styles.card} elevation="low">
            {recentMemories.length === 0 ? (
              <EmptyState icon="camera-outline" title="Chưa có kỷ niệm nào" message="Hãy tạo kỷ niệm đầu tiên!" />
            ) : (
              <FlashList
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.memListWrap}
                data={recentMemories}
                keyExtractor={i => i.id}
                contentContainerStyle={styles.memList}
                renderItem={({item}) => (
                  <PressScale
                    style={styles.memThumb}
                    scaleTo={0.97}
                    onPress={() =>
                      navigation.navigate('TimelineTab', {
                        screen: 'MemoryDetail',
                        params: {memoryId: item.id},
                      })
                    }>
                    <View>
                      {item.cover_photo_url ? (
                        <Image source={{uri: item.cover_photo_url}} style={styles.memImg} resizeMode="cover" />
                      ) : (
                        <View style={[styles.memImg, styles.memImgPlaceholder]}>
                          <Icon name="image-outline" size={22} color={Colors.textLight} />
                        </View>
                      )}
                      <View style={styles.memScrim}>
                        <Text style={styles.memTitle} numberOfLines={1}>{item.title}</Text>
                        <Text style={styles.memDate} numberOfLines={1}>{formatShort(item.event_date)}</Text>
                      </View>
                    </View>
                  </PressScale>
                )}
              />
            )}

            {/* Storage */}
            <View style={styles.storageSep} />
            <View style={styles.storageRow}>
              <Text style={styles.storageLabel}>
                <Icon name="cloud-outline" color={Colors.textSecondary} size={12} /> {subscription.storageUsed} / {subscription.storageLimit}
              </Text>
              <Text style={[styles.storagePct, subscription.storagePercent > 80 && styles.storagePctDanger]}>
                {subscription.storagePercent}%
              </Text>
            </View>
            <ProgressBar progress={subscription.storagePercent / 100} height={6} style={styles.storageProg} />
            {subscription.storagePercent > 80 && (
              <TouchableOpacity
                style={styles.upgradeBtn}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('SettingsTab', {screen: 'Plans'})}>
                <Text style={styles.upgradeText}>
                  <Icon name="arrow-up-circle-outline" color={Colors.primary} size={14} /> Nâng cấp gói lưu trữ
                </Text>
              </TouchableOpacity>
            )}
          </Card>
          </FadeInView>

          {/* ── Recent Greetings ── */}
          {recentGreetings.length > 0 && (
            <FadeInView delay={320}>
              <SectionHeader title="Lời chúc gần đây" emoji="mail-outline" />
              <Card style={styles.card} elevation="low">
                {recentGreetings.map((g, i) => (
                  <View key={g.id} style={[styles.listRow, i > 0 && styles.listDivider]}>
                    <Avatar uri={g.sender.avatar_url} name={g.sender.name} size={36} />
                    <View style={styles.listTextBlock}>
                      <Text style={styles.listTitle}>{g.sender.name}</Text>
                      <Text style={styles.listSub} numberOfLines={2}>{g.content}</Text>
                    </View>
                    <Icon name="heart" color={Colors.primary} size={16} style={styles.greetHeart} />
                  </View>
                ))}
              </Card>
            </FadeInView>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
    </>
  );
}

function SectionHeader({title, emoji, badge}: {title: string; emoji: string; badge?: string}) {
  return (
    <View style={sectionStyles.row}>
      <Icon name={emoji} color={Colors.primary} size={16} style={sectionStyles.emoji} />
      <Text style={sectionStyles.title}>{title}</Text>
      {badge && <View style={sectionStyles.badge}><Text style={sectionStyles.badgeText}>{badge}</Text></View>}
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', marginBottom: 8, marginTop: 4},
  emoji: {fontSize: 16, marginRight: 6},
  title: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1},
  badge: {backgroundColor: Colors.danger, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2},
  badgeText: {color: Colors.white, fontSize: 10, fontWeight: '700'},
});

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.primary},
  scroll: {paddingBottom: 32},

  // Header
  header: {position: 'relative', paddingBottom: 22},
  headerBg: {
    position: 'absolute', inset: 0,
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
  },
  glowOne: {
    position: 'absolute', top: -50, right: -30,
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: Colors.primaryGlow,
  },
  glowTwo: {
    position: 'absolute', bottom: -60, left: -40,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: Colors.glowSoft,
  },
  headerContent: {paddingHorizontal: Spacing.lg, paddingTop: 16},
  headerTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: 10},
  searchBtn: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.overlayOnDark,
  },
  searchIcon: {fontSize: 18},
  greeting: {fontSize: 13, color: Colors.primaryLight, fontWeight: '500'},
  userName: {fontSize: 24, fontWeight: '800', color: Colors.white, marginTop: 1, letterSpacing: 0.2},
  avatarBtn: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 2, borderColor: Colors.overlayOnDarkBorder,
    overflow: 'hidden',
  },
  familyChip: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.overlayOnDarkMid,
    alignSelf: 'flex-start',
    borderRadius: 20, paddingVertical: 5, paddingHorizontal: 12,
    marginTop: 10, marginBottom: 4,
  },
  familyChipIcon: {fontSize: 14, marginRight: 5},
  familyChipText: {fontSize: 13, color: Colors.white, fontWeight: '600'},
  familyChipDot: {
    width: 3, height: 3, borderRadius: 1.5,
    backgroundColor: Colors.overlayOnDarkStrong,
    marginHorizontal: 7,
  },
  familyChipDate: {fontSize: 12, color: Colors.primaryLight, fontWeight: '500'},

  body: {backgroundColor: Colors.background, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md},

  // Quick actions
  quickRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.md},
  quickItem: {alignItems: 'center', flex: 1},
  quickIcon: {
    width: 56, height: 56, borderRadius: Radius.lg,
    alignItems: 'center', justifyContent: 'center', marginBottom: 7,
    ...Elevation.low,
  },
  quickIconText: {fontSize: 25},
  quickLabel: {fontSize: 11, fontWeight: '700', letterSpacing: 0.2},

  // Cards
  card: {marginBottom: Spacing.md},
  cardUrgent: {borderWidth: 1.5, borderColor: Colors.danger},

  // Upcoming events grid (2 cột)
  eventGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10},
  eventCardWrap: {width: '48%'},
  eventCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 12,
    ...Elevation.low,
  },
  eventCardUrgent: {borderWidth: 1.5, borderColor: Colors.danger},
  eventCardTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8},
  eventCardIcon: {fontSize: 18},
  eventDaysPill: {backgroundColor: Colors.tintBlue, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3},
  eventDaysPillUrgent: {backgroundColor: Colors.dangerLight},
  eventDaysText: {fontSize: 10, fontWeight: '700', color: Colors.primary},
  eventDaysTextUrgent: {color: Colors.danger},
  eventCardTitle: {fontSize: 13, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4, minHeight: 34},
  eventCardSub: {fontSize: 11, color: Colors.textSecondary},

  // List rows
  listRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10},
  listDivider: {borderTopWidth: 1, borderTopColor: Colors.border},
  listDot: {fontSize: 16, marginRight: 10},
  listTextBlock: {flex: 1},
  listTitle: {fontSize: 14, fontWeight: '600', color: Colors.textPrimary},
  listSub: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},

  emptyRow: {fontSize: 13, color: Colors.textMuted, fontStyle: 'italic', paddingVertical: 8},
  seeAllRow: {paddingTop: 10, marginTop: 4, borderTopWidth: 1, borderTopColor: Colors.border, alignItems: 'center'},
  seeAllText: {fontSize: 13, fontWeight: '700', color: Colors.primary},

  // Urgent badge
  urgentBadge: {backgroundColor: Colors.dangerLight, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2},
  urgentText: {color: Colors.danger, fontSize: 10, fontWeight: '800'},

  // Health
  healthRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10},
  healthInfo: {flex: 1, marginLeft: 10},
  healthMeta: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6},
  healthName: {fontSize: 14, fontWeight: '600', color: Colors.textPrimary},
  healthSteps: {fontSize: 13, color: Colors.primary, fontWeight: '600'},
  healthIcon: {fontSize: 20, marginLeft: 8},

  // Memories
  // FlashList (khác FlatList) cần chiều cao rõ ràng khi nằm ngang trong ScrollView, không tự co
  // giãn theo nội dung — khớp memImg (140) + paddingBottom của memList (4) + chút đệm.
  memListWrap: {height: 150},
  memList: {paddingRight: 4, paddingBottom: 4},
  memThumb: {width: 140, marginRight: 10},
  memImg: {width: 140, height: 140, borderRadius: Radius.lg, backgroundColor: Colors.border},
  memImgPlaceholder: {alignItems: 'center', justifyContent: 'center'},
  memScrim: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderBottomLeftRadius: Radius.lg, borderBottomRightRadius: Radius.lg,
    backgroundColor: 'rgba(20,10,4,0.55)',
    paddingHorizontal: 10, paddingVertical: 8,
  },
  memTitle: {fontSize: 12, color: Colors.white, fontWeight: '700'},
  memDate: {fontSize: 10, color: 'rgba(255,255,255,0.85)', marginTop: 1},

  // Storage
  storageSep: {height: 1, backgroundColor: Colors.border, marginTop: 12, marginBottom: 12},
  storageRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6},
  storageLabel: {fontSize: 12, color: Colors.textSecondary},
  storagePct: {fontSize: 12, fontWeight: '700', color: Colors.success},
  storagePctDanger: {color: Colors.danger},
  storageProg: {marginBottom: 4},
  upgradeBtn: {
    marginTop: 10, backgroundColor: Colors.primarySoft,
    borderRadius: Radius.md, paddingVertical: 11, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.primaryLight,
  },
  upgradeText: {fontSize: 13, fontWeight: '700', color: Colors.primary, letterSpacing: 0.2},

  // Greetings
  greetHeart: {fontSize: 16, marginLeft: 8},
});
