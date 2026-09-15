import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Image,
  TouchableOpacity,
  Animated,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import type {CompositeNavigationProp} from '@react-navigation/native';
import {useAuthStore} from '../../store/useAuthStore';
import {useWidgetStore} from '../../store/useWidgetStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import Card from '../../components/Card';
import ProgressBar from '../../components/ProgressBar';
import FadeInView from '../../components/FadeInView';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import VoiceReminderCard from '../../components/VoiceReminderCard';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';
import {widgetService} from '../../services/widgetService';
import {healthService, HealthRecord, MedicationLog} from '../../services/healthService';
import {syncMedicationReminders} from '../../services/medicationReminderService';
import {readTodayStepsFromSensor} from '../../services/stepSensorService';
import {calendarService, CalendarEvent} from '../../services/calendarService';
import {formatLunarDate} from '../../utils/lunarCalendar';
import {todayYMD} from '../../utils/dateFormatter';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import type {HomeStackParamList, MainTabParamList} from '../../navigation/AppNavigator';
import Icon from '../../components/Icon';
import {useRefetchOnFocus} from '../../hooks/useRefetchOnFocus';

const AnimatedIcon = Animated.createAnimatedComponent(Icon);

type ElderNavProp = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'ElderHome'>,
  BottomTabNavigationProp<MainTabParamList>
>;

interface ElderWidgetData {
  photoUrl: string | null;
  greetingContent: string | null;
  greetingSenderName: string | null;
  eventReminder: string | null;
}

const EVENT_TYPE_ICON: Record<string, string> = {
  death_anniversary: 'flame-outline',
  birthday: 'gift-outline',
  anniversary: 'heart-outline',
  holiday: 'sparkles-outline',
  other: 'document-text-outline',
};

export default function ElderHomeScreen() {
  const navigation = useNavigation<ElderNavProp>();
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(s => s.familyId);
  // "Cỡ chữ" đã chọn ở Cài đặt — co giãn các chữ chính trên màn hình này theo
  // đúng tỉ lệ (xem `scaledElderFontSize`), không đổi hình dạng ở mức x-large mặc định.
  const fontSizeScale = useFontSizeScale();
  const fs = useCallback(
    (basePx: number, key: Parameters<typeof scaledElderFontSize>[2] = 'body1') =>
      scaledElderFontSize(basePx, fontSizeScale, key),
    [fontSizeScale],
  );
  // Chỉ subscribe action persist — tránh re-render/loop khi state widget đổi.
  const persistWidget = useWidgetStore(s => s.setWidgetData);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [widgetData, setWidgetData] = useState<ElderWidgetData>(() => {
    const s = useWidgetStore.getState();
    return {
      photoUrl: s.latestPhoto,
      greetingContent: s.latestGreeting,
      greetingSenderName: s.greetingSender,
      eventReminder: s.eventReminder,
    };
  });

  const [todaySteps, setTodaySteps] = useState(0);
  const [stepGoal, setStepGoal] = useState(5000);
  const [eventReminder, setEventReminder] = useState<string | null>(
    () => useWidgetStore.getState().eventReminder,
  );
  const [pendingMed, setPendingMed] = useState<MedicationLog | null>(null);
  const [nextEvent, setNextEvent] = useState<CalendarEvent | null>(null);

  // Icon 💊 "thở" nhẹ (scale 1↔1.08) để hút mắt ông bà vào việc quan trọng nhất.
  // Vòng lặp native driver — chạy trên UI thread, không tốn JS frame nào.
  const medPulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!pendingMed) {
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(medPulse, {toValue: 1.08, duration: 900, useNativeDriver: true}),
        Animated.timing(medPulse, {toValue: 1, duration: 900, useNativeDriver: true}),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pendingMed, medPulse]);

  // Chặn 2 lệnh gọi fetchData chồng nhau (vd bấm "Thử lại" liên tục, hoặc quay lại màn
  // trong lúc pull-to-refresh đang chạy) — mỗi lần gọi đã kéo 6 request song song
  // (Promise.all bên dưới), gọi trùng nghĩa là 12 request thay vì 6.
  const isFetchingRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (!user?.id || !familyId || isFetchingRef.current) {return;}
    isFetchingRef.current = true;
    try {
      setError(null);
      // Widget ghép từ API thật (ảnh + lời chúc + sự kiện); sức khỏe/thuốc/sự kiện lấy
      // song song, lỗi từng phần không kéo sập cả màn hình.
      const [wData, healthRes, medRes, eventsRes, medListRes, sensorSteps] = await Promise.all([
        widgetService.getWidgetData(familyId),
        healthService.getRecord(todayYMD()).catch(() => null),
        healthService.getMedicationsToday(user.id).catch(() => null),
        calendarService.getUpcomingEvents(familyId, 14).catch(() => null),
        healthService.getMedications(user.id).catch(() => null),
        readTodayStepsFromSensor(), // tự đếm từ cảm biến — null nếu máy không hỗ trợ
      ]);

      // Đặt/đồng bộ lịch nhắc uống thuốc cục bộ trên máy (notifee) — reo cả khi
      // không mở app. Không await: hỏng phần nhắc không chặn hiển thị trang chủ.
      const medList = medListRes?.data?.data?.medications;
      if (medList) {
        void syncMedicationReminders(medList);
      }

      if (wData) {
        setWidgetData({
          photoUrl: wData.photo_url,
          greetingContent: wData.greeting_content,
          greetingSenderName: wData.greeting_sender_name,
          eventReminder: wData.event_reminder,
        });
        setEventReminder(wData.event_reminder);
        persistWidget({
          photo_url: wData.photo_url,
          greeting_content: wData.greeting_content,
          greeting_sender_name: wData.greeting_sender_name,
          event_reminder: wData.event_reminder,
          updated_at: wData.updated_at,
        });
      }

      const hData: HealthRecord | undefined = healthRes?.data?.data;
      let steps = hData?.steps ?? 0;
      // Cảm biến đếm nhiều hơn số server → lấy số cảm biến + đồng bộ lên server để
      // con cháu xem cũng thấy (giữ max, không ghi đè số nhập tay cao hơn).
      if (sensorSteps !== null && sensorSteps > steps) {
        steps = sensorSteps;
        healthService.upsertRecord(todayYMD(), {steps}).catch(() => {});
      }
      setTodaySteps(steps);
      if (hData) {
        setStepGoal(hData.step_goal ?? 5000);
      }

      const logs = medRes?.data?.data?.logs ?? [];
      setPendingMed(logs.find(l => l.status === 'pending') ?? null);

      const events = eventsRes?.data?.data?.events ?? [];
      const sorted = [...events].sort((a, b) => a.days_until - b.days_until);
      setNextEvent(sorted[0] ?? null);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải dữ liệu. Vui lòng thử lại.'));
    } finally {
      isFetchingRef.current = false;
    }
  }, [user?.id, familyId, persistWidget]);

  useEffect(() => {
    fetchData().finally(() => setIsLoading(false));
  }, [fetchData]);

  // Về lại trang chủ sau khi đã uống thuốc / xem sự kiện → cập nhật ngay. useRefetchOnFocus
  // tự bỏ qua lần focus đầu tiên vì useEffect ở trên đã tải lúc mount — trước đây dùng
  // useFocusEffect trần không điều kiện nên gọi trùng (6 request x2) ngay lúc mở màn lần đầu.
  useRefetchOnFocus(fetchData);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  if (isLoading) {return <LoadingScreen message="Đang tải..." />;}
  if (error) {return <ErrorState message={error} onRetry={fetchData} />;}

  const stepPercent = stepGoal > 0 ? Math.min(todaySteps / stepGoal, 1) : 0;
  const stepRemaining = Math.max(stepGoal - todaySteps, 0);
  const name = user?.name ?? 'Ông/Bà';
  const firstName = name.split(' ').pop() ?? name;
  const hour = new Date().getHours();
  const timeEmoji = hour < 12 ? 'partly-sunny-outline' : hour < 18 ? 'sunny' : 'moon-outline';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} tintColor={Colors.primary} />
        }>

        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.headerBg}>
            <View style={styles.glowOne} />
            <View style={styles.glowTwo} />
          </View>
          <View style={styles.headerContent}>
            <Text style={[styles.headerSub, {fontSize: fs(18, 'subtitle')}]}>
              <Icon name={timeEmoji} color={Colors.primaryLight} size={fs(18, 'subtitle')} /> Nhà mình
            </Text>
            <Text style={[styles.headerName, {fontSize: fs(36, 'headline')}]}>Chào {firstName}!</Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* ── Nhắc bằng giọng nói hôm nay ── */}
          <FadeInView>
          {familyId ? <VoiceReminderCard familyId={familyId} isElder /> : null}

          {/* ── Event reminder (widget) ── */}
          {eventReminder ? (
            <View style={styles.reminderCard}>
              <Icon name="calendar-outline" color={Colors.primary} size={30} style={styles.reminderIcon} />
              <Text style={[styles.reminderText, {fontSize: fs(20, 'subtitle')}]}>{eventReminder}</Text>
            </View>
          ) : null}

          {/* ── Lịch uống thuốc hôm nay ── */}
          {pendingMed ? (
            <View style={styles.medCard}>
              <AnimatedIcon
                name="medkit-outline"
                color={Colors.danger}
                size={32}
                style={[styles.medIcon, {transform: [{scale: medPulse}]}]}
              />
              <View style={styles.medTextBlock}>
                <Text style={[styles.medTitle, {fontSize: fs(18, 'subtitle')}]}>
                  Đến giờ {pendingMed.scheduled_time} uống{' '}
                  {pendingMed.medication_name ?? 'thuốc'} rồi ạ!
                </Text>
                {pendingMed.dosage ? (
                  <Text style={[styles.medDosage, {fontSize: fs(15, 'body2')}]}>{pendingMed.dosage}</Text>
                ) : null}
              </View>
              <TouchableOpacity
                style={styles.medButton}
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('HealthTab', {
                    screen: 'ElderMedicationReminder',
                    params: {
                      logId: pendingMed.id,
                      medicationName: pendingMed.medication_name ?? 'Thuốc',
                      dosage: pendingMed.dosage ?? null,
                      scheduledTime: pendingMed.scheduled_time,
                      photoUrl: pendingMed.photo_url ?? null,
                    },
                  })
                }>
                <Text style={styles.medButtonText}>Uống ngay</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* ── Sự kiện sắp tới ── */}
          {nextEvent ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.eventCard}
              onPress={() => navigation.navigate('ElderUpcomingEvents')}>
              <Icon
                name={EVENT_TYPE_ICON[nextEvent.event_type] ?? 'calendar-outline'}
                color={Colors.primary}
                size={30}
                style={styles.eventIcon}
              />
              <View style={styles.medTextBlock}>
                <Text style={[styles.eventTitle, {fontSize: fs(18, 'subtitle')}]}>{nextEvent.title}</Text>
                <Text style={[styles.eventSub, {fontSize: fs(14, 'body2')}]}>
                  {formatLunarDate(nextEvent.lunar_month, nextEvent.lunar_day, nextEvent.is_leap_month)}
                  {'  ·  '}
                  {nextEvent.days_until === 0
                    ? 'Hôm nay'
                    : nextEvent.days_until === 1
                      ? 'Ngày mai'
                      : `còn ${nextEvent.days_until} ngày`}
                </Text>
              </View>
              <Text style={styles.eventChevron}>›</Text>
            </TouchableOpacity>
          ) : null}
          </FadeInView>

          {/* ── Family Photo + Greeting ── */}
          <FadeInView delay={80}>
          <Card style={styles.photoCard} elevation="mid" padding={0}>
            {widgetData.photoUrl ? (
              <Image
                source={{uri: widgetData.photoUrl}}
                style={styles.photoImg}
                resizeMode="cover"
                accessibilityLabel="Ảnh gia đình"
              />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Icon name="images-outline" color={Colors.primary} size={72} style={styles.photoPlaceholderEmoji} />
                <Text style={styles.photoPlaceholderText}>Chào ngày mới, {firstName}!</Text>
              </View>
            )}

            <View style={styles.greetingBox}>
              <Text style={[styles.greetingQuote, {fontSize: fs(22, 'title')}]}>
                "{widgetData.greetingContent ?? `Chúc ${firstName} một ngày an vui và khoẻ mạnh!`}"
              </Text>
              <View style={styles.greetingFrom}>
                <Icon name="heart" color={Colors.primary} size={22} style={styles.greetingHeart} />
                <Text style={styles.greetingName}>
                  — {widgetData.greetingSenderName ?? 'Gia đình'}
                </Text>
              </View>
            </View>
          </Card>
          </FadeInView>

          {/* ── Step Counter ── */}
          <FadeInView delay={160}>
          <Card style={styles.stepCard} elevation="low">
            <Text style={styles.stepTitle}>
              <Icon name="walk-outline" color={Colors.primary} size={22} /> Hôm nay {firstName} đã đi
            </Text>
            <View style={styles.stepValueRow}>
              <Text style={styles.stepValue}>{todaySteps.toLocaleString('vi-VN')}</Text>
              <Text style={styles.stepGoalText}>/ {stepGoal.toLocaleString('vi-VN')} bước</Text>
            </View>

            <ProgressBar progress={stepPercent} height={16} style={styles.stepBar} />

            <View style={styles.stepMsgBox}>
              <Text style={[styles.stepMsg, stepPercent >= 0.8 && styles.stepMsgGood]}>
                {stepPercent >= 1
                  ? `🎉 Tuyệt vời! ${firstName} đã đạt mục tiêu hôm nay!`
                  : stepPercent >= 0.8
                    ? `💪 Sắp xong rồi! Còn ${stepRemaining.toLocaleString('vi-VN')} bước nữa thôi!`
                    : `🚶 Còn ${stepRemaining.toLocaleString('vi-VN')} bước để đạt mục tiêu nhé!`}
              </Text>
            </View>
          </Card>
          </FadeInView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.primary},
  scroll: {paddingBottom: 40},

  // Header
  header: {position: 'relative', paddingBottom: 24},
  headerBg: {
    position: 'absolute', inset: 0,
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  glowOne: {
    position: 'absolute', top: -60, right: -40,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: Colors.primaryGlow,
  },
  glowTwo: {
    position: 'absolute', bottom: -70, left: -50,
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: Colors.glowSoft,
  },
  headerContent: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg},
  headerSub: {fontSize: 18, color: Colors.primaryLight, fontWeight: '500'},
  headerName: {fontSize: 36, fontWeight: '800', color: Colors.white, marginTop: 4, letterSpacing: 0.2},

  body: {backgroundColor: Colors.background, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md},

  // Reminder (widget text)
  reminderCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.secondaryLight,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.secondary,
  },
  reminderIcon: {fontSize: 30, marginRight: Spacing.md},
  reminderText: {fontSize: 20, fontWeight: '600', color: Colors.textPrimary, flex: 1, lineHeight: 28},

  // Medication reminder
  medCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.dangerLight,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.danger,
  },
  medIcon: {fontSize: 32, marginRight: Spacing.md},
  medTextBlock: {flex: 1, marginRight: Spacing.sm},
  medTitle: {fontSize: 18, fontWeight: '700', color: Colors.textPrimary, lineHeight: 24},
  medDosage: {fontSize: 15, color: Colors.textSecondary, marginTop: 2},
  medButton: {
    backgroundColor: Colors.danger, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    minHeight: 56, justifyContent: 'center',
  },
  medButtonText: {fontSize: 15, fontWeight: '700', color: Colors.white},

  // Upcoming event
  eventCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
  },
  eventIcon: {fontSize: 30, marginRight: Spacing.md},
  eventTitle: {fontSize: 18, fontWeight: '700', color: Colors.textPrimary},
  eventSub: {fontSize: 14, color: Colors.textSecondary, marginTop: 2},
  eventChevron: {fontSize: 26, color: Colors.textMuted, fontWeight: '700'},

  // Photo card
  photoCard: {marginBottom: Spacing.md, overflow: 'hidden'},
  photoImg: {width: '100%', height: 300, backgroundColor: Colors.border},
  photoPlaceholder: {
    width: '100%', height: 280,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
    padding: Spacing.lg,
  },
  photoPlaceholderEmoji: {fontSize: 72, marginBottom: Spacing.md},
  photoPlaceholderText: {fontSize: 24, fontWeight: '600', color: Colors.primaryDark, textAlign: 'center'},

  greetingBox: {padding: Spacing.lg},
  greetingQuote: {fontSize: 22, color: Colors.textPrimary, lineHeight: 32, fontStyle: 'italic'},
  greetingFrom: {flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm},
  greetingHeart: {fontSize: 22, marginRight: 6},
  greetingName: {fontSize: 20, fontWeight: '700', color: Colors.primary},

  // Step card
  stepCard: {marginBottom: Spacing.md, padding: Spacing.lg},
  stepTitle: {fontSize: 22, fontWeight: '600', color: Colors.textPrimary, marginBottom: Spacing.sm},
  stepValueRow: {flexDirection: 'row', alignItems: 'baseline', marginBottom: Spacing.md},
  stepValue: {fontSize: 52, fontWeight: '800', color: Colors.primary},
  stepGoalText: {fontSize: 20, color: Colors.textSecondary, marginLeft: 8},
  stepBar: {marginBottom: Spacing.md, borderRadius: 8},
  stepMsgBox: {
    backgroundColor: Colors.tintBlue, borderRadius: Radius.md,
    padding: Spacing.md,
  },
  stepMsg: {fontSize: 18, color: Colors.textSecondary, lineHeight: 26},
  stepMsgGood: {color: Colors.success, fontWeight: '600'},
});
