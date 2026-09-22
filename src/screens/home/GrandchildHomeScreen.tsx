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
import Badge from '../../components/Badge';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import OnThisDayCard from '../../components/OnThisDayCard';
import VoiceReminderCard from '../../components/VoiceReminderCard';
import FadeInView from '../../components/FadeInView';
import PressScale from '../../components/PressScale';
import NotificationBell from '../../components/NotificationBell';
import OnboardingTour, {hasSeenOnboardingTour} from '../../components/OnboardingTour';
import {memoryService, Memory} from '../../services/memoryService';
import {greetingService, Greeting} from '../../services/greetingService';
import {familyService} from '../../services/familyService';
import {familyGroupService} from '../../services/familyGroupService';
import {healthService, HealthRecord} from '../../services/healthService';
import {calendarService, CalendarEvent} from '../../services/calendarService';
import {subscriptionService, Subscription} from '../../services/subscriptionService';
import {logger} from '../../utils/logger';
import {formatShort, todayYMD} from '../../utils/dateFormatter';
import {formatBytes} from '../../utils/formatBytes';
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

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/** "Thứ Ba, 05/09" theo giờ địa phương — nhãn ngày trong banner hoạt động gia đình. */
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
  const [groupSummary, setGroupSummary] = useState<{groupId: string; familyCount: number; memberCount: number} | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo>({
    storagePercent: 0,
    storageUsed: '0 MB',
    storageLimit: '1 GB',
  });

  // Bug thật (cùng lớp lỗi đã sửa ở web SendGreetingPage.tsx/MemoryDetailPage.tsx): trước đây
  // memoryService.getMemories/greetingService.getReceivedGreetings gọi trực tiếp trong Promise.all
  // mà KHÔNG tự bắt lỗi riêng — không giống fetchUpcomingEvents/fetchSubscription/fetchElderHealth
  // bên dưới, các hàm này đều tự try/catch trả về giá trị mặc định khi lỗi. 1 trong 2 lời gọi
  // memories/greetings lỗi mạng thoáng qua sẽ làm Promise.all reject toàn bộ, kể cả khi sự
  // kiện/sức khoẻ ông bà đã tải thành công — catch ngoài chỉ log, không có error state nào, kết quả
  // là trang chủ giữ nguyên dữ liệu cũ/rỗng không rõ lý do. Bọc riêng theo đúng pattern đã có sẵn
  // trong chính file này.
  const fetchRecentMemories = async (fid: string): Promise<Memory[]> => {
    try {
      const res = await memoryService.getMemories(fid, 1, 5);
      return res.data?.data?.memories ?? [];
    } catch (err: unknown) {
      logger.warn('GrandchildHome: tải kỷ niệm gần đây thất bại', err);
      return [];
    }
  };

  const fetchRecentGreetings = async (): Promise<Greeting[]> => {
    try {
      const res = await greetingService.getReceivedGreetings(1, 3);
      return res.data?.data?.greetings ?? [];
    } catch (err: unknown) {
      logger.warn('GrandchildHome: tải lời chúc gần đây thất bại', err);
      return [];
    }
  };

  // Widget nhỏ "Dòng họ: X nhánh · Y thành viên" (ADR-0013) — chỉ hiện khi gia đình thuộc 1 dòng họ
  // (luôn đúng sau ADR-0011, nhưng family_group_id không có sẵn trong useFamilyStore phẳng, phải
  // tự lấy qua familyService.getDetail giống FamilyGroupScreen.tsx đã làm).
  const fetchGroupSummary = async (
    fid: string,
  ): Promise<{groupId: string; familyCount: number; memberCount: number} | null> => {
    try {
      const famRes = await familyService.getDetail(fid);
      const groupId = famRes.data?.data?.family?.family_group_id;
      if (!groupId) {return null;}
      const res = await familyGroupService.getDetail(groupId);
      return {
        groupId,
        familyCount: res.data.data.family_count,
        memberCount: res.data.data.member_count,
      };
    } catch (err: unknown) {
      logger.warn('GrandchildHome: tải tóm tắt dòng họ thất bại', err);
      return null;
    }
  };

  const fetchAllData = useCallback(async () => {
    if (!familyId) {return;}
    try {
      const elderMembers = members.filter(m => m.role === 'elder');
      const [memories, greetings, , eventsData, healthData, groupSummaryData] = await Promise.all([
        fetchRecentMemories(familyId),
        fetchRecentGreetings(),
        fetchSubscription(familyId),
        fetchUpcomingEvents(familyId),
        fetchElderHealth(elderMembers),
        fetchGroupSummary(familyId),
      ]);
      if (!mountedRef.current) {return;}
      setRecentMemories(memories);
      setRecentGreetings(greetings);
      setUpcomingEvents(eventsData);
      setElderHealth(healthData);
      setGroupSummary(groupSummaryData);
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

  const firstName = user?.name?.split(' ').pop() ?? 'bạn';
  const todayEvents = upcomingEvents.filter(e => e.days_until <= 0);
  const laterEvents = upcomingEvents.filter(e => e.days_until > 0);
  // "Hôm nay": gộp sự kiện đúng ngày hôm nay + trạng thái sức khoẻ ông bà cần chú ý,
  // theo đúng dữ liệu đang có (không bịa mục nhắc thuốc/điểm số — chưa có nguồn dữ liệu
  // cho Home). Xem ghi chú Phase 2 trong log commit.
  const todayFeed: Array<
    | {kind: 'event'; key: string; event: UpcomingEvent}
    | {kind: 'health'; key: string; health: HealthStatus}
  > = [
    ...todayEvents.map(ev => ({kind: 'event' as const, key: `ev-${ev.id}`, event: ev})),
    ...elderHealth
      .filter(h => h.status !== 'good')
      .map(h => ({kind: 'health' as const, key: `h-${h.elderId}`, health: h})),
  ];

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
            <View style={styles.headerTop}>
              <View style={styles.headerGreeting}>
                <Text style={styles.userName} numberOfLines={1}>Xin chào, {firstName} 👋</Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>Hôm nay gia đình bạn thế nào?</Text>
                <View style={styles.onlineRow}>
                  <View style={styles.onlineDot} />
                  <Text style={styles.onlineText}>Đang online</Text>
                </View>
              </View>
              <View style={styles.headerActions}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('GlobalSearch')}
                  accessibilityLabel="Tìm kiếm">
                  <Icon name="search-outline" color={Colors.textSecondary} size={19} />
                </TouchableOpacity>
                <NotificationBell onPress={() => navigation.navigate('Notifications')} />
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('SettingsTab', {screen: 'Profile'})}>
                  <Avatar uri={user?.avatar_url ?? null} name={user?.name ?? ''} size={40} />
                </TouchableOpacity>
              </View>
            </View>

            {members.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberRow}>
                {members.map(m => (
                  <View key={m.user_id} style={styles.memberItem}>
                    <Avatar uri={m.avatar_url} name={m.name} size={40} variant="solid" />
                    <Text style={styles.memberLabel} numberOfLines={1}>
                      {m.name.split(' ').pop()}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </FadeInView>

          <View style={styles.body}>
            {/* ── Banner hoạt động gia đình hôm nay ── */}
            <PressScale onPress={() => navigation.navigate('TimelineTab')}>
              <View style={styles.banner}>
                <View style={styles.bannerGlow} />
                {recentMemories.length > 0 && (
                  <View style={styles.bannerBadge}>
                    <Text style={styles.bannerBadgeText}>{recentMemories.length}</Text>
                  </View>
                )}
                <Text style={styles.bannerDate}>{getTodayLabel()}</Text>
                <Text style={styles.bannerTitle}>Hoạt động gia đình ngày hôm nay</Text>
                {recentMemories.length > 0 ? (
                  <View style={styles.bannerPhotoRow}>
                    {recentMemories.slice(0, 4).map(m =>
                      m.cover_photo_url ? (
                        <Image key={m.id} source={{uri: m.cover_photo_url}} style={styles.bannerPhoto} />
                      ) : null,
                    )}
                  </View>
                ) : null}
                <Text style={styles.bannerSub}>
                  {recentMemories.length > 0
                    ? `${recentMemories.length} kỷ niệm mới được chia sẻ`
                    : 'Chưa có kỷ niệm nào được chia sẻ hôm nay'}
                </Text>
              </View>
            </PressScale>

            {/* ── Nhắc bằng giọng nói hôm nay (Figma mới không vẽ mục này, nhưng đây là
                tính năng thật đã có — giữ lại, không âm thầm xoá) ── */}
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
                  {icon: 'camera-outline', label: 'Thêm kỷ niệm', bg: Colors.tintBlue, color: Colors.primary, onPress: () => navigation.navigate('TimelineTab', {screen: 'CreateMemory'})},
                  {icon: 'calendar-outline', label: 'Tạo sự kiện', bg: Colors.tintGreen, color: Colors.success, onPress: () => navigation.navigate('CalendarTab', {screen: 'AddEvent'})},
                  {icon: 'notifications-outline', label: 'Nhắc nhở', bg: Colors.tintYellow, color: Colors.secondary, onPress: () => navigation.navigate('HealthTab')},
                  {icon: 'heart', label: 'Chăm sóc', bg: Colors.tintRed, color: Colors.danger, onPress: () => navigation.navigate('HealthTab')},
                ] as const).map(item => (
                  <PressScale key={item.label} style={styles.quickItem} onPress={item.onPress} accessibilityLabel={item.label}>
                    <View style={[styles.quickIcon, {backgroundColor: item.bg}]}>
                      <Icon name={item.icon} color={item.color} size={23} />
                    </View>
                    <Text style={[styles.quickLabel, {color: item.color}]} numberOfLines={1}>{item.label}</Text>
                  </PressScale>
                ))}
              </View>
            </FadeInView>

            {/* ── Dòng họ (ADR-0013) — widget nhỏ, không phải dashboard đầy đủ ── */}
            {groupSummary && (
              <FadeInView delay={100}>
                <PressScale
                  onPress={() => navigation.navigate('SettingsTab', {screen: 'FamilyGroup'})}
                  accessibilityLabel="Xem dòng họ">
                  <Card style={styles.card} elevation="low">
                    <View style={styles.groupRow}>
                      <Icon name="people-outline" size={20} color={Colors.primary} />
                      <Text style={styles.groupText}>
                        Dòng họ: {groupSummary.familyCount} nhánh · {groupSummary.memberCount} thành viên
                      </Text>
                      <Icon name="chevron-forward-outline" size={18} color={Colors.textLight} />
                    </View>
                  </Card>
                </PressScale>
              </FadeInView>
            )}

            {/* ── Hôm nay (sự kiện hôm nay + sức khoẻ ông bà cần chú ý) ── */}
            <FadeInView delay={140}>
              <SectionHeader
                title="Hôm nay"
                emoji="today-outline"
                onSeeAll={() => navigation.navigate('CalendarTab', {screen: 'UpcomingEvents', params: {days: 1}})}
              />
              {todayFeed.length === 0 ? (
                <Card style={styles.card} elevation="low">
                  <Text style={styles.emptyRow}>Không có việc gì cần chú ý hôm nay 🎉</Text>
                </Card>
              ) : (
                <Card style={styles.card} elevation="low">
                  {todayFeed.map((item, i) => (
                    <Pressable
                      key={item.key}
                      style={[styles.todayRow, i > 0 && styles.listDivider]}
                      onPress={() =>
                        item.kind === 'event'
                          ? navigation.navigate('CalendarTab', {
                              screen: 'EventDetail',
                              params: {eventId: item.event.id, title: item.event.title},
                            })
                          : navigation.navigate('SendHeart', {
                              elderId: item.health.elderId,
                              elderName: item.health.elderName,
                              steps: item.health.steps,
                              stepGoal: item.health.stepGoal,
                            })
                      }>
                      <View
                        style={[
                          styles.todayIconWrap,
                          {backgroundColor: item.kind === 'event' ? Colors.tintYellow : Colors.tintRed},
                        ]}>
                        <Icon
                          name={item.kind === 'event' ? 'gift-outline' : 'walk-outline'}
                          size={18}
                          color={item.kind === 'event' ? Colors.secondary : Colors.danger}
                        />
                      </View>
                      <View style={styles.todayInfo}>
                        <Text style={styles.todayTitle} numberOfLines={1}>
                          {item.kind === 'event' ? item.event.title : item.health.elderName}
                        </Text>
                        <Text style={styles.todaySub} numberOfLines={1}>
                          {item.kind === 'event'
                            ? formatShort(item.event.solar_date)
                            : `${item.health.steps.toLocaleString('vi-VN')}/${item.health.stepGoal.toLocaleString('vi-VN')} bước`}
                        </Text>
                      </View>
                      <Text style={styles.todayMeta}>
                        {item.kind === 'event' ? 'Hôm nay' : 'Cần chú ý'}
                      </Text>
                    </Pressable>
                  ))}
                </Card>
              )}

              {laterEvents.length > 0 && (
                <View style={styles.upcomingRow}>
                  {laterEvents.slice(0, 2).map(ev => (
                    <PressScale
                      key={ev.id}
                      style={styles.upcomingCardWrap}
                      onPress={() =>
                        navigation.navigate('CalendarTab', {
                          screen: 'EventDetail',
                          params: {eventId: ev.id, title: ev.title},
                        })
                      }>
                      <View style={styles.upcomingCard}>
                        <Text style={styles.upcomingTitle} numberOfLines={2}>{ev.title}</Text>
                        <Badge
                          label={`Còn ${ev.days_until} ngày`}
                          variant={ev.days_until < 3 ? 'danger' : 'warning'}
                          style={styles.upcomingBadge}
                        />
                      </View>
                    </PressScale>
                  ))}
                </View>
              )}
            </FadeInView>

            {/* ── Kỷ niệm gần đây ── */}
            <FadeInView delay={260}>
              <SectionHeader
                title="Kỷ niệm gần đây"
                emoji="camera-outline"
                onSeeAll={() => navigation.navigate('TimelineTab')}
              />
              {recentMemories.length === 0 ? (
                <Card style={styles.card} elevation="low">
                  <EmptyState icon="camera-outline" title="Chưa có kỷ niệm nào" message="Hãy tạo kỷ niệm đầu tiên!" />
                </Card>
              ) : (
                <View style={styles.memGrid}>
                  {recentMemories.slice(0, 2).map(item => (
                    <PressScale
                      key={item.id}
                      style={styles.memCardWrap}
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
                  ))}
                </View>
              )}
              {recentMemories.length > 2 && (
                <FlashList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.memListWrap}
                  data={recentMemories.slice(2)}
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
                          <Image source={{uri: item.cover_photo_url}} style={styles.memImgSmall} resizeMode="cover" />
                        ) : (
                          <View style={[styles.memImgSmall, styles.memImgPlaceholder]}>
                            <Icon name="image-outline" size={20} color={Colors.textLight} />
                          </View>
                        )}
                      </View>
                    </PressScale>
                  )}
                />
              )}

              {/* Storage */}
              <Card style={styles.card} elevation="flat">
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

            {/* ── Lời chúc gần đây ── */}
            {recentGreetings.length > 0 && (
              <FadeInView delay={320}>
                <SectionHeader title="Lời chúc gần đây" emoji="mail-outline" />
                <Card style={styles.card} elevation="low">
                  {recentGreetings.map((g, i) => (
                    <View key={g.id} style={[styles.listRow, i > 0 && styles.listDivider]}>
                      <Avatar uri={g.sender.avatar_url} name={g.sender.name} size={36} />
                      <View style={styles.listTextBlock}>
                        <Text style={styles.listTitle}>
                          {g.sender.name}
                          {g.family_name && g.family_name !== familyName ? ` · ${g.family_name}` : ''}
                        </Text>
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

function SectionHeader({
  title,
  emoji,
  onSeeAll,
}: {
  title: string;
  emoji: string;
  onSeeAll?: () => void;
}) {
  return (
    <View style={sectionStyles.row}>
      <Icon name={emoji} color={Colors.primary} size={16} style={sectionStyles.emoji} />
      <Text style={sectionStyles.title}>{title}</Text>
      {onSeeAll && (
        <TouchableOpacity onPress={onSeeAll} hitSlop={{top: 6, bottom: 6, left: 6, right: 6}}>
          <Text style={sectionStyles.seeAll}>Xem tất cả</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', marginBottom: 8, marginTop: 4},
  emoji: {fontSize: 16, marginRight: 6},
  title: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1},
  seeAll: {fontSize: 12, fontWeight: '700', color: Colors.primary},
});

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.background},
  scroll: {paddingBottom: 32},

  // Header — nền kem, không còn block cam full-bleed như bản cũ.
  header: {paddingHorizontal: Spacing.lg, paddingTop: 8, paddingBottom: 4},
  headerTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  headerGreeting: {flex: 1, marginRight: Spacing.sm},
  userName: {fontSize: 20, fontWeight: '800', color: Colors.textPrimary, letterSpacing: 0.1},
  headerSubtitle: {fontSize: 13, color: Colors.textSecondary, marginTop: 2},
  onlineRow: {flexDirection: 'row', alignItems: 'center', marginTop: 6},
  onlineDot: {width: 7, height: 7, borderRadius: 3.5, backgroundColor: Colors.success, marginRight: 5},
  onlineText: {fontSize: 12, color: Colors.textMuted, fontWeight: '600'},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: 10},
  iconBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceAlt,
  },

  memberRow: {marginTop: Spacing.md},
  memberItem: {alignItems: 'center', marginRight: Spacing.md, width: 52},
  memberLabel: {fontSize: 10, color: Colors.textSecondary, marginTop: 4, fontWeight: '600'},

  body: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.md},

  // Banner hoạt động gia đình
  banner: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    overflow: 'hidden',
    ...Elevation.brand,
  },
  bannerGlow: {
    position: 'absolute', top: -40, right: -30,
    width: 140, height: 140, borderRadius: 70,
    backgroundColor: Colors.primaryGlow,
  },
  bannerBadge: {
    position: 'absolute', top: 12, right: 12,
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5,
    backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center',
  },
  bannerBadgeText: {color: Colors.white, fontSize: 11, fontWeight: '800'},
  bannerDate: {fontSize: 11, color: Colors.primaryLight, fontWeight: '700', letterSpacing: 0.3},
  bannerTitle: {fontSize: 17, color: Colors.white, fontWeight: '800', marginTop: 4, marginBottom: 10},
  bannerPhotoRow: {flexDirection: 'row', gap: 8, marginBottom: 10},
  bannerPhoto: {width: 56, height: 56, borderRadius: Radius.md, borderWidth: 2, borderColor: Colors.overlayOnDark},
  bannerSub: {fontSize: 12, color: Colors.textOnDark, fontWeight: '600'},

  // Quick actions
  quickRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.md},
  quickItem: {alignItems: 'center', flex: 1},
  quickIcon: {
    width: 56, height: 56, borderRadius: Radius.lg,
    alignItems: 'center', justifyContent: 'center', marginBottom: 7,
    ...Elevation.low,
  },
  quickLabel: {fontSize: 11, fontWeight: '700', letterSpacing: 0.1, textAlign: 'center'},

  // Cards
  card: {marginBottom: Spacing.md},
  groupRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  groupText: {flex: 1, fontSize: 13, fontWeight: '600', color: Colors.textPrimary},

  // Hôm nay — feed hàng ngang icon + info + meta
  todayRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10},
  todayIconWrap: {
    width: 36, height: 36, borderRadius: Radius.sm,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  todayInfo: {flex: 1},
  todayTitle: {fontSize: 14, fontWeight: '600', color: Colors.textPrimary},
  todaySub: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},
  todayMeta: {fontSize: 11, color: Colors.textMuted, fontWeight: '600', marginLeft: 8},

  // Upcoming (sau hôm nay)
  upcomingRow: {flexDirection: 'row', gap: 10, marginBottom: 10},
  upcomingCardWrap: {flex: 1},
  upcomingCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 12, minHeight: 80,
    justifyContent: 'space-between', ...Elevation.low,
  },
  upcomingTitle: {fontSize: 13, fontWeight: '700', color: Colors.textPrimary},
  upcomingBadge: {marginTop: 8},

  // List rows (lời chúc)
  listRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10},
  listDivider: {borderTopWidth: 1, borderTopColor: Colors.border},
  listTextBlock: {flex: 1, marginLeft: 10},
  listTitle: {fontSize: 14, fontWeight: '600', color: Colors.textPrimary},
  listSub: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},

  emptyRow: {fontSize: 13, color: Colors.textMuted, fontStyle: 'italic', paddingVertical: 8},

  // Kỷ niệm gần đây — lưới 2 cột lớn + dải nhỏ cuộn ngang nếu còn thêm
  memGrid: {flexDirection: 'row', gap: 10, marginBottom: 10},
  memCardWrap: {flex: 1},
  memImg: {width: '100%', aspectRatio: 1, borderRadius: Radius.lg, backgroundColor: Colors.border},
  memImgSmall: {width: 90, height: 90, borderRadius: Radius.md, backgroundColor: Colors.border},
  memImgPlaceholder: {alignItems: 'center', justifyContent: 'center'},
  memScrim: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderBottomLeftRadius: Radius.lg, borderBottomRightRadius: Radius.lg,
    backgroundColor: 'rgba(20,10,4,0.55)',
    paddingHorizontal: 10, paddingVertical: 8,
  },
  memTitle: {fontSize: 12, color: Colors.white, fontWeight: '700'},
  memDate: {fontSize: 10, color: 'rgba(255,255,255,0.85)', marginTop: 1},
  memListWrap: {height: 90, marginBottom: 10},
  memList: {paddingRight: 4},
  memThumb: {marginRight: 8},

  // Storage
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
