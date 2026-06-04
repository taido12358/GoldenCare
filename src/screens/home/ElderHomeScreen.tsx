import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuthStore} from '../../store/useAuthStore';
import {useWidgetStore} from '../../store/useWidgetStore';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import {widgetService} from '../../services/widgetService';
import {healthService, HealthRecord} from '../../services/healthService';

interface ElderWidgetData {
  photoUrl: string | null;
  greetingContent: string | null;
  greetingSenderName: string | null;
  eventReminder: string | null;
}

export default function ElderHomeScreen() {
  const user = useAuthStore(state => state.user);
  const widgetStore = useWidgetStore();

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [widgetData, setWidgetData] = useState<ElderWidgetData>({
    photoUrl: widgetStore.latestPhoto,
    greetingContent: widgetStore.latestGreeting,
    greetingSenderName: widgetStore.greetingSender,
    eventReminder: widgetStore.eventReminder,
  });

  const [todaySteps, setTodaySteps] = useState(0);
  const [stepGoal, setStepGoal] = useState(5000);
  const [eventReminder, setEventReminder] = useState<string | null>(
    widgetStore.eventReminder,
  );

  const fetchData = useCallback(async () => {
    if (!user?.id) return;
    try {
      setError(null);

      const [widgetRes, healthRes] = await Promise.all([
        widgetService.getWidgetData(user.id),
        healthService.getRecord(new Date().toISOString().split('T')[0]),
      ]);

      const wData = widgetRes.data?.data;
      if (wData) {
        const data: ElderWidgetData = {
          photoUrl: wData.photo_url,
          greetingContent: wData.greeting_content,
          greetingSenderName: wData.greeting_sender_name,
          eventReminder: wData.event_reminder,
        };
        setWidgetData(data);
        setEventReminder(wData.event_reminder);

        widgetStore.setWidgetData({
          photo_url: wData.photo_url,
          greeting_content: wData.greeting_content,
          greeting_sender_name: wData.greeting_sender_name,
          event_reminder: wData.event_reminder,
          updated_at: wData.updated_at,
        });
      }

      const hData: HealthRecord = healthRes.data?.data;
      if (hData) {
        setTodaySteps(hData.steps ?? 0);
        setStepGoal(hData.step_goal ?? 5000);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi tải dữ liệu';
      setError(message);
    }
  }, [user?.id, widgetStore]);

  useEffect(() => {
    fetchData().finally(() => setIsLoading(false));
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  if (isLoading) {
    return <LoadingScreen message="Đang tải..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  const stepPercent =
    stepGoal > 0 ? Math.min(todaySteps / stepGoal, 1) : 0;
  const stepRemaining = Math.max(stepGoal - todaySteps, 0);
  const hasEventReminder = eventReminder && eventReminder.length > 0;

  const userName = user?.name ?? 'Ông/Bà';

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
            <Text style={styles.greetingText}>👋 Chào {userName}!</Text>
            <Text style={styles.homeLabel}>Nhà mình</Text>
          </View>
          <TouchableOpacity
            style={styles.notificationButton}
            activeOpacity={0.7}
            accessibilityLabel="Thông báo"
            accessibilityRole="button">
            <Text style={styles.notificationIcon}>🔔</Text>
          </TouchableOpacity>
        </View>

        {/* Family Photo Card - takes ~60% of screen */}
        <Card style={styles.photoCard}>
          {widgetData.photoUrl ? (
            <Image
              source={{uri: widgetData.photoUrl}}
              style={styles.familyPhoto}
              resizeMode="cover"
              accessibilityLabel="Ảnh gia đình hôm nay"
            />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoPlaceholderIcon}>📷</Text>
              <Text style={styles.photoPlaceholderText}>
                Chào ngày mới {userName} nhé!
              </Text>
              <Text style={styles.photoPlaceholderSub}>🌸</Text>
            </View>
          )}

          {/* Greeting message */}
          {widgetData.greetingContent ? (
            <View style={styles.greetingOverlay}>
              <Text style={styles.greetingMessage} numberOfLines={3}>
                "{widgetData.greetingContent}"
              </Text>
              {widgetData.greetingSenderName && (
                <View style={styles.greetingSenderRow}>
                  <Text style={styles.greetingHeart}>❤️</Text>
                  <Text style={styles.greetingSender}>
                    — {widgetData.greetingSenderName}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.greetingOverlay}>
              <Text style={styles.greetingMessage}>
                Chúc {userName} một ngày an vui và khoẻ mạnh!
              </Text>
              <View style={styles.greetingSenderRow}>
                <Text style={styles.greetingHeart}>🌸</Text>
                <Text style={styles.greetingSender}>— Gia đình</Text>
              </View>
            </View>
          )}
        </Card>

        {/* Step Counter */}
        <Card style={styles.stepCard}>
          <Text style={styles.stepTitle}>🚶 Hôm nay {userName} đi</Text>
          <View style={styles.stepValueRow}>
            <Text style={styles.stepValue}>
              {todaySteps.toLocaleString('vi-VN')}
            </Text>
            <Text style={styles.stepUnit}>
              / {stepGoal.toLocaleString('vi-VN')} bước
            </Text>
          </View>
          <ProgressBar
            progress={stepPercent}
            height={14}
            style={styles.stepProgress}
          />
          <Text
            style={[
              styles.stepMessage,
              stepPercent >= 0.8 && styles.stepMessageGood,
            ]}>
            {stepPercent >= 1
              ? `🎉 Tuyệt vời! ${userName} đã đạt mục tiêu hôm nay!`
              : stepPercent >= 0.8
                ? `💪 Sắp đạt rồi, chỉ còn ${stepRemaining.toLocaleString('vi-VN')} bước nữa thôi ${userName} ơi!`
                : `🚶 Còn ${stepRemaining.toLocaleString('vi-VN')} bước nữa để đạt mục tiêu nhé ${userName}!`}
          </Text>
        </Card>

        {/* Event Reminder - only if within 2 days */}
        {hasEventReminder && (
          <TouchableOpacity style={styles.eventCard} activeOpacity={0.8}>
            <Text style={styles.eventIcon}>📅</Text>
            <Text style={styles.eventText}>{eventReminder}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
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
    paddingBottom: Spacing.md,
  },
  headerLeft: {
    flex: 1,
  },
  greetingText: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  homeLabel: {
    fontSize: 18,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  notificationButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  notificationIcon: {
    fontSize: 28,
  },
  // Photo Card
  photoCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: 0,
    overflow: 'hidden',
  },
  familyPhoto: {
    width: '100%',
    height: 320,
    backgroundColor: Colors.border,
  },
  photoPlaceholder: {
    width: '100%',
    height: 320,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  photoPlaceholderIcon: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  photoPlaceholderText: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.primaryDark,
    textAlign: 'center',
  },
  photoPlaceholderSub: {
    fontSize: 36,
    marginTop: Spacing.sm,
  },
  greetingOverlay: {
    padding: Spacing.lg,
  },
  greetingMessage: {
    fontSize: 20,
    color: Colors.textPrimary,
    lineHeight: 28,
    fontStyle: 'italic',
  },
  greetingSenderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  greetingHeart: {
    fontSize: 22,
    marginRight: Spacing.xs,
  },
  greetingSender: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.primary,
  },
  // Step Card
  stepCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  stepValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: Spacing.md,
  },
  stepValue: {
    fontSize: 48,
    fontWeight: '800',
    color: Colors.primary,
  },
  stepUnit: {
    fontSize: 20,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  stepProgress: {
    marginBottom: Spacing.md,
    borderRadius: 7,
  },
  stepMessage: {
    fontSize: 18,
    color: Colors.textSecondary,
    lineHeight: 26,
  },
  stepMessageGood: {
    color: Colors.success,
    fontWeight: '600',
  },
  // Event reminder
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
    backgroundColor: Colors.secondaryLight,
    borderRadius: 16,
    minHeight: 56,
  },
  eventIcon: {
    fontSize: 28,
    marginRight: Spacing.md,
  },
  eventText: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.primaryDark,
    flex: 1,
  },
});
