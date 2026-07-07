import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Image,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuthStore} from '../../store/useAuthStore';
import {useWidgetStore} from '../../store/useWidgetStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import Card from '../../components/Card';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import VoiceReminderCard from '../../components/VoiceReminderCard';
import {widgetService} from '../../services/widgetService';
import {healthService, HealthRecord} from '../../services/healthService';
import {todayYMD} from '../../utils/dateFormatter';

interface ElderWidgetData {
  photoUrl: string | null;
  greetingContent: string | null;
  greetingSenderName: string | null;
  eventReminder: string | null;
}

export default function ElderHomeScreen() {
  const user = useAuthStore(state => state.user);
  const familyId = useFamilyStore(s => s.familyId);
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

  const fetchData = useCallback(async () => {
    if (!user?.id || !familyId) {return;}
    try {
      setError(null);
      // Widget ghép từ API thật (ảnh + lời chúc + sự kiện); sức khỏe lấy song song,
      // lỗi phần sức khỏe không kéo sập cả màn hình.
      const [wData, healthRes] = await Promise.all([
        widgetService.getWidgetData(familyId),
        healthService
          .getRecord(todayYMD())
          .catch(() => null),
      ]);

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
      if (hData) {
        setTodaySteps(hData.steps ?? 0);
        setStepGoal(hData.step_goal ?? 5000);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu');
    }
  }, [user?.id, familyId, persistWidget]);

  useEffect(() => {
    fetchData().finally(() => setIsLoading(false));
  }, [fetchData]);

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
  const timeEmoji = hour < 12 ? '🌅' : hour < 18 ? '☀️' : '🌙';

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
            <Text style={styles.headerSub}>{timeEmoji} Nhà mình</Text>
            <Text style={styles.headerName}>Chào {firstName}!</Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* ── Nhắc bằng giọng nói hôm nay ── */}
          {familyId ? <VoiceReminderCard familyId={familyId} isElder /> : null}

          {/* ── Event reminder ── */}
          {eventReminder ? (
            <View style={styles.reminderCard}>
              <Text style={styles.reminderIcon}>📅</Text>
              <Text style={styles.reminderText}>{eventReminder}</Text>
            </View>
          ) : null}

          {/* ── Family Photo + Greeting ── */}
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
                <Text style={styles.photoPlaceholderEmoji}>🌸</Text>
                <Text style={styles.photoPlaceholderText}>Chào ngày mới, {firstName}!</Text>
              </View>
            )}

            <View style={styles.greetingBox}>
              <Text style={styles.greetingQuote}>
                "{widgetData.greetingContent ?? `Chúc ${firstName} một ngày an vui và khoẻ mạnh!`}"
              </Text>
              <View style={styles.greetingFrom}>
                <Text style={styles.greetingHeart}>❤️</Text>
                <Text style={styles.greetingName}>
                  — {widgetData.greetingSenderName ?? 'Gia đình'}
                </Text>
              </View>
            </View>
          </Card>

          {/* ── Step Counter ── */}
          <Card style={styles.stepCard} elevation="low">
            <Text style={styles.stepTitle}>🚶 Hôm nay {firstName} đã đi</Text>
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
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  headerContent: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg},
  headerSub: {fontSize: 18, color: Colors.primaryLight, fontWeight: '500'},
  headerName: {fontSize: 36, fontWeight: '800', color: Colors.white, marginTop: 4, letterSpacing: 0.2},

  body: {backgroundColor: Colors.background, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md},

  // Reminder
  reminderCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.secondaryLight,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.secondary,
  },
  reminderIcon: {fontSize: 30, marginRight: Spacing.md},
  reminderText: {fontSize: 20, fontWeight: '600', color: Colors.textPrimary, flex: 1, lineHeight: 28},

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
