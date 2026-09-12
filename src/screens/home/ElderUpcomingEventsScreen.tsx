import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {calendarService, CalendarEvent, EventType} from '../../services/calendarService';
import {formatLunarDate} from '../../utils/lunarCalendar';
import {formatShort} from '../../utils/dateFormatter';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import Card from '../../components/Card';
import ListReveal from '../../components/ListReveal';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';
import type {HomeStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import Icon from '../../components/Icon';

const EVENT_ICONS: Record<EventType, string> = {
  death_anniversary: 'flame-outline',
  birthday: 'gift-outline',
  anniversary: 'heart-outline',
  holiday: 'sparkles-outline',
  other: 'document-text-outline',
};

// Ông/Bà chỉ xem — không sửa/xoá được sự kiện (con cháu quản lý).
export default function ElderUpcomingEventsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const familyId = useFamilyStore(s => s.familyId);
  const fontSizeScale = useFontSizeScale();
  const fs = useCallback(
    (basePx: number, key: Parameters<typeof scaledElderFontSize>[2] = 'body1') =>
      scaledElderFontSize(basePx, fontSizeScale, key),
    [fontSizeScale],
  );

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    try {
      setError(null);
      const res = await calendarService.getUpcomingEvents(familyId, 60);
      const list = res.data?.data?.events ?? [];
      setEvents([...list].sort((a, b) => a.days_until - b.days_until));
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải sự kiện'));
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  if (loading) {return <LoadingScreen message="Đang tải sự kiện..." />;}
  if (error) {return <ErrorState message={error} onRetry={fetchEvents} />;}

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.8}
          onPress={() => navigation.goBack()}>
          <Text style={[styles.backText, {fontSize: fs(20, 'subtitle')}]}>‹ Quay lại</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, {fontSize: fs(28, 'headline')}]}>Sự kiện sắp tới</Text>
      </View>

      {events.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="Chưa có sự kiện nào"
          message="Con cháu sẽ thêm ngày giỗ, sinh nhật, lễ vào lịch nhà mình"
        />
      ) : (
        <FlashList
          data={events}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          renderItem={({item, index}) => (
            <ListReveal index={index}>
              <Card style={styles.eventCard} elevation="low">
                <Icon
                  name={EVENT_ICONS[item.event_type] ?? 'calendar-outline'}
                  color={Colors.primary}
                  size={36}
                  style={styles.eventIcon}
                />
                <View style={styles.eventTextBlock}>
                  <Text style={[styles.eventTitle, {fontSize: fs(20, 'subtitle')}]}>{item.title}</Text>
                  <Text style={[styles.eventDate, {fontSize: fs(16, 'body1')}]}>
                    {formatShort(item.solar_date)}
                    {'  ·  '}
                    {formatLunarDate(item.lunar_month, item.lunar_day, item.is_leap_month)}
                  </Text>
                  <Text style={[styles.eventDays, {fontSize: fs(16, 'body1')}]}>
                    {item.days_until === 0
                      ? 'Hôm nay'
                      : item.days_until === 1
                        ? 'Ngày mai'
                        : `Còn ${item.days_until} ngày`}
                  </Text>
                </View>
              </Card>
            </ListReveal>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.background},
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {alignSelf: 'flex-start', paddingVertical: Spacing.xs, minHeight: 44, justifyContent: 'center'},
  backText: {fontSize: 20, fontWeight: '700', color: Colors.primary},
  headerTitle: {fontSize: 28, fontWeight: '800', color: Colors.textPrimary, marginTop: Spacing.xs},
  list: {padding: Spacing.lg, paddingBottom: Spacing.xxl},
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
  },
  eventIcon: {fontSize: 36, marginRight: Spacing.md},
  eventTextBlock: {flex: 1},
  eventTitle: {fontSize: 20, fontWeight: '700', color: Colors.textPrimary},
  eventDate: {fontSize: 16, color: Colors.textSecondary, marginTop: 4},
  eventDays: {fontSize: 16, fontWeight: '700', color: Colors.primary, marginTop: 4},
});
