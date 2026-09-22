import React, {useState, useEffect, useCallback, useRef, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {calendarService, CalendarEvent, EventType} from '../../services/calendarService';
import {solarToLunar} from '../../utils/lunarCalendar';
import {formatShort} from '../../utils/dateFormatter';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import {Radius} from '../../theme/spacing';

// Tint nền cho icon-tile theo loại sự kiện — khớp EVENT_TYPE_ICONS bên dưới.
const EVENT_TYPE_TINTS: Record<EventType, string> = {
  birthday: Colors.tintYellow,
  death_anniversary: Colors.tintRed,
  anniversary: Colors.tintBlue,
  holiday: Colors.tintGreen,
  other: Colors.backgroundAlt,
};

const MONTH_NAMES = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4',
  'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8',
  'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

type CalMode = 'lunar' | 'solar';

const EVENT_DOT_COLORS: Record<EventType, string> = {
  death_anniversary: Colors.danger,
  birthday: Colors.secondary,
  anniversary: Colors.info,
  holiday: Colors.success,
  other: Colors.textSecondary,
};

// Icon Ionicons theo loại sự kiện — khớp mapping trong AddEventScreen (EVENT_TYPES) để nhất quán.
const EVENT_TYPE_ICONS: Record<EventType, string> = {
  birthday: 'gift-outline',
  death_anniversary: 'flame-outline',
  anniversary: 'heart-outline',
  holiday: 'star-outline',
  other: 'document-text-outline',
};

const EVENT_LABELS: Record<EventType, string> = {
  death_anniversary: 'Giỗ',
  birthday: 'Sinh nhật',
  anniversary: 'Kỷ niệm',
  holiday: 'Lễ',
  other: 'Khác',
};

interface DayCell {
  solarDay: number;
  lunarDay: number;
  lunarMonth: number;
  isLeapMonth: boolean;
  date: Date;
  isToday: boolean;
  isCurrentMonth: boolean;
  dotColors: string[];
}

/** Màu chấm sự kiện: ưu tiên màu phân loại, mặc định theo loại sự kiện. */
function dotColorOf(event: CalendarEvent): string {
  return event.category_color || EVENT_DOT_COLORS[event.event_type];
}

interface CalendarScreenProps {
  navigation: {navigate: (screen: string, params?: Record<string, unknown>) => void};
}

export default function CalendarScreen({navigation}: CalendarScreenProps) {
  const {familyId} = useFamilyStore();

  const today = useMemo(() => new Date(), []);
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth());
  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [calMode, setCalMode] = useState<CalMode>('lunar'); // mặc định hiển thị Âm lịch

  const scrollRef = useRef<ScrollView>(null);

  const fetchEvents = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const monthStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
      const response = await calendarService.getEventsByMonth(familyId, monthStr);
      if (response.data.success) {
        setEvents(response.data.data.events);
      }
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải sự kiện. Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  }, [familyId, currentYear, currentMonth]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const buildEventMap = useCallback((): Record<string, string[]> => {
    const map: Record<string, string[]> = {};
    for (const event of events) {
      const key = event.solar_date;
      if (!map[key]) {
        map[key] = [];
      }
      const color = dotColorOf(event);
      if (map[key].length < 4 && !map[key].includes(color)) {
        map[key].push(color);
      }
    }
    return map;
  }, [events]);

  const buildCalendarGrid = useCallback((): DayCell[] => {
    const cells: DayCell[] = [];
    const eventMap = buildEventMap();

    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const totalDays = lastDay.getDate();
    const startDayOfWeek = firstDay.getDay();

    const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const date = new Date(currentYear, currentMonth - 1, d);
      const lunar = solarToLunar(date.getFullYear(), date.getMonth() + 1, date.getDate());
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      cells.push({
        solarDay: d,
        lunarDay: lunar.lunarDay,
        lunarMonth: lunar.lunarMonth,
        isLeapMonth: lunar.isLeapMonth,
        date,
        isToday: false,
        isCurrentMonth: false,
        dotColors: eventMap[key] || [],
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const date = new Date(currentYear, currentMonth, d);
      const lunar = solarToLunar(date.getFullYear(), date.getMonth() + 1, date.getDate());
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      cells.push({
        solarDay: d,
        lunarDay: lunar.lunarDay,
        lunarMonth: lunar.lunarMonth,
        isLeapMonth: lunar.isLeapMonth,
        date,
        isToday:
          date.getFullYear() === today.getFullYear() &&
          date.getMonth() === today.getMonth() &&
          date.getDate() === today.getDate(),
        isCurrentMonth: true,
        dotColors: eventMap[key] || [],
      });
    }

    const remainingCells = 42 - cells.length;
    for (let d = 1; d <= remainingCells; d++) {
      const date = new Date(currentYear, currentMonth + 1, d);
      const lunar = solarToLunar(date.getFullYear(), date.getMonth() + 1, date.getDate());
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      cells.push({
        solarDay: d,
        lunarDay: lunar.lunarDay,
        lunarMonth: lunar.lunarMonth,
        isLeapMonth: lunar.isLeapMonth,
        date,
        isToday: false,
        isCurrentMonth: false,
        dotColors: eventMap[key] || [],
      });
    }

    return cells;
  }, [currentYear, currentMonth, today, buildEventMap]);

  const goToPrevMonth = useCallback(() => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonth(m => m - 1);
    }
  }, [currentMonth]);

  const goToNextMonth = useCallback(() => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonth(m => m + 1);
    }
  }, [currentMonth]);

  const handleAddEvent = useCallback(() => {
    navigation.navigate('AddEvent', {});
  }, [navigation]);

  const handleDayPress = useCallback((cell: DayCell) => {
    const eventDateStr = `${cell.date.getFullYear()}-${String(cell.date.getMonth() + 1).padStart(2, '0')}-${String(cell.date.getDate()).padStart(2, '0')}`;
    const dayEvents = events.filter(e => e.solar_date === eventDateStr);
    if (dayEvents.length > 0) {
      const eventList = dayEvents
        .map(e => `${EVENT_LABELS[e.event_type]}: ${e.title}`)
        .join('\n');
      Alert.alert(
        `Sự kiện ngày ${cell.solarDay}/${cell.date.getMonth() + 1}`,
        eventList,
        [{text: 'Đóng'}],
      );
    }
  }, [events]);

  const calendarGrid = buildCalendarGrid();

  const currentMonthEvents = events.filter(e => {
    const d = new Date(e.solar_date);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  if (loading && events.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Đang tải lịch...</Text>
      </View>
    );
  }

  if (error && events.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <EmptyState
          icon="alert-circle-outline"
          title="Không thể tải lịch"
          message={error}
        />
        <TouchableOpacity
          style={styles.retryButton}
          onPress={fetchEvents}>
          <Text style={styles.retryText}>Thử lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FadeInView style={styles.header}>
        <Text style={styles.title}>Lịch gia đình</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => navigation.navigate('SearchEvents')}
            activeOpacity={0.7}>
            <Icon name="search-outline" size={17} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addButton}
            onPress={handleAddEvent}
            activeOpacity={0.7}>
            <Icon name="add" size={15} color={Colors.white} />
            <Text style={styles.addButtonText}>Tạo sự kiện</Text>
          </TouchableOpacity>
        </View>
      </FadeInView>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <FadeInView delay={70}>
        <Card style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <TouchableOpacity
              onPress={goToPrevMonth}
              style={styles.navButton}
              activeOpacity={0.5}
              hitSlop={{top: 12, bottom: 12, left: 12, right: 12}}>
              <Text style={styles.navButtonText}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.monthYearText}>
              {MONTH_NAMES[currentMonth]}, {currentYear}
            </Text>
            <TouchableOpacity
              onPress={goToNextMonth}
              style={styles.navButton}
              activeOpacity={0.5}
              hitSlop={{top: 12, bottom: 12, left: 12, right: 12}}>
              <Text style={styles.navButtonText}>▶</Text>
            </TouchableOpacity>
          </View>

          {/* Chuyển Âm / Dương lịch — chỉ hiện số của lịch đang chọn */}
          <View style={styles.calModeToggle}>
            {(
              [
                ['lunar', 'moon-outline', 'Âm'],
                ['solar', 'sunny-outline', 'Dương'],
              ] as [CalMode, string, string][]
            ).map(([m, iconName, label]) => (
              <TouchableOpacity
                key={m}
                style={[styles.calModeOption, calMode === m && styles.calModeOptionActive]}
                onPress={() => setCalMode(m)}
                activeOpacity={0.7}>
                <Icon
                  name={iconName}
                  size={14}
                  color={calMode === m ? Colors.primary : Colors.textSecondary}
                />
                <Text
                  style={[styles.calModeText, calMode === m && styles.calModeTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((day, i) => (
              <View key={day} style={styles.weekdayCell}>
                <Text
                  style={[
                    styles.weekdayText,
                    i === 0 && styles.sundayText,
                  ]}>
                  {day}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.grid}>
            {calendarGrid.map((cell, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.dayCell,
                  cell.isToday && styles.todayCell,
                  !cell.isCurrentMonth && styles.otherMonthCell,
                ]}
                activeOpacity={cell.dotColors.length > 0 ? 0.6 : 1}
                onPress={() => handleDayPress(cell)}>
                <Text
                  style={[
                    styles.solarDay,
                    cell.isToday && styles.todayText,
                    !cell.isCurrentMonth && styles.otherMonthText,
                  ]}>
                  {calMode === 'lunar'
                    ? cell.lunarDay === 1
                      ? `${cell.lunarDay}/${cell.lunarMonth}`
                      : cell.lunarDay
                    : cell.solarDay}
                </Text>
                {cell.dotColors.length > 0 && (
                  <View style={styles.dotRow}>
                    {cell.dotColors.map((color, i) => (
                      <View
                        key={`${color}-${i}`}
                        style={[styles.eventDot, {backgroundColor: color}]}
                      />
                    ))}
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Card>
        </FadeInView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Sự kiện trong {MONTH_NAMES[currentMonth]}
          </Text>
        </View>

        {currentMonthEvents.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="Chưa có sự kiện nào"
            message="Nhấn '+ Thêm' để thêm ngày quan trọng cho gia đình"
            style={styles.emptyEvents}
          />
        ) : (
          currentMonthEvents.map((event, index) => (
            <ListReveal key={`${event.id}-${event.solar_date}`} index={index}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('EventDetail', {eventId: event.id, title: event.title})
              }>
              <Card style={styles.eventCard}>
                <View style={styles.eventRow}>
                  <View style={[styles.eventIconTile, {backgroundColor: EVENT_TYPE_TINTS[event.event_type]}]}>
                    <Icon
                      name={EVENT_TYPE_ICONS[event.event_type]}
                      size={18}
                      color={dotColorOf(event)}
                    />
                  </View>
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle}>
                      {event.category_icon ? `${event.category_icon} ` : ''}
                      {event.title}
                      {event.is_private ? (
                        <>
                          {' '}
                          <Icon name="lock-closed-outline" size={12} />
                        </>
                      ) : (
                        ''
                      )}
                    </Text>
                    <Text style={styles.eventDate}>
                      {formatShort(event.solar_date)}
                      {' '}({event.lunar_day}/{event.lunar_month}
                      {event.is_leap_month ? ' nhuận' : ''} ÂL)
                    </Text>
                    {event.family_id && event.family_id !== familyId && event.family_name && (
                      <Badge label={event.family_name} variant="neutral" style={styles.eventFamilyBadge} />
                    )}
                  </View>
                  <Badge label={event.category_name || EVENT_LABELS[event.event_type]} variant="neutral" />
                </View>
              </Card>
            </TouchableOpacity>
            </ListReveal>
          ))
        )}
      </ScrollView>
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
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  searchButtonText: {
    fontSize: 17,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  addButtonText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  calendarCard: {
    marginTop: Spacing.md,
    padding: Spacing.sm,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  navButtonText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '700',
  },
  monthYearText: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  calModeToggle: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    padding: 3,
    marginTop: Spacing.xs,
  },
  calModeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: 9,
  },
  calModeOptionActive: {
    backgroundColor: Colors.white,
  },
  calModeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  calModeTextActive: {
    color: Colors.primary,
  },
  weekdayRow: {
    flexDirection: 'row',
    paddingVertical: Spacing.xs,
    marginTop: Spacing.xs,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  sundayText: {
    color: Colors.danger,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  todayCell: {
    borderRadius: 999,
    backgroundColor: Colors.primary,
  },
  otherMonthCell: {
    opacity: 0.35,
  },
  solarDay: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  todayText: {
    color: Colors.white,
    fontWeight: '700',
  },
  otherMonthText: {
    color: Colors.textLight,
  },
  lunarDay: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  dotRow: {
    flexDirection: 'row',
    marginTop: 2,
    gap: 2,
  },
  eventDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  sectionHeader: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  emptyEvents: {
    marginTop: Spacing.lg,
    minHeight: 120,
  },
  eventCard: {
    marginBottom: Spacing.sm,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventIconTile: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  eventInfo: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  eventDate: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  eventFamilyBadge: {marginTop: 4, alignSelf: 'flex-start'},
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  retryButton: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  retryText: {
    color: Colors.white,
    fontWeight: '600',
  },
});
