import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {calendarService, CalendarEvent, EventType} from '../../services/calendarService';
import {formatLunarDate} from '../../utils/lunarCalendar';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';

const EVENT_ICONS: Record<EventType, string> = {
  death_anniversary: '🕯',
  birthday: '🎂',
  anniversary: '💍',
  holiday: '🎄',
  other: '📋',
};

const EVENT_LABELS: Record<EventType, string> = {
  death_anniversary: 'Giỗ',
  birthday: 'Sinh nhật',
  anniversary: 'Kỷ niệm',
  holiday: 'Lễ',
  other: 'Khác',
};

const GROUP_COLORS: Record<number, string> = {
  0: Colors.danger,
  1: Colors.warning,
  3: Colors.secondary,
  7: Colors.primary,
  14: Colors.textSecondary,
  30: Colors.textSecondary,
};

interface EventGroup {
  daysUntil: number;
  events: CalendarEvent[];
}

interface SwipeableEventItemProps {
  event: CalendarEvent;
  onDelete: (eventId: string) => void;
}

function SwipeableEventItem({event, onDelete}: SwipeableEventItemProps) {
  const translateX = new Animated.Value(0);
  let startX = 0;
  let currentX = 0;

  const onTouchStart = useCallback(() => {
    startX = currentX;
  }, [currentX]);

  const onTouchMove = useCallback(
    (dx: number) => {
      const newX = Math.min(0, Math.max(-100, startX + dx));
      translateX.setValue(newX);
    },
    [translateX],
  );

  const onTouchEnd = useCallback(
    (dx: number) => {
      const newX = startX + dx;
      if (newX < -60) {
        Animated.spring(translateX, {
          toValue: -100,
          useNativeDriver: true,
        }).start();
        currentX = -100;
      } else {
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
        currentX = 0;
      }
    },
    [translateX],
  );

  const handleDelete = useCallback(() => {
    Alert.alert(
      'Xoá sự kiện',
      `Bạn có chắc muốn xoá "${event.title}"?`,
      [
        {text: 'Huỷ', style: 'cancel'},
        {
          text: 'Xoá',
          style: 'destructive',
          onPress: () => onDelete(event.id),
        },
      ],
    );
  }, [event, onDelete]);

  const formatSolarDate = (dateStr: string): string => {
    const d = new Date(dateStr);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  };

  return (
    <View style={styles.swipeContainer}>
      <TouchableOpacity
        style={styles.deleteBackground}
        onPress={handleDelete}
        activeOpacity={0.8}>
        <Text style={styles.deleteText}>🗑 Xoá</Text>
      </TouchableOpacity>

      <Animated.View
        style={[
          styles.eventItem,
          {transform: [{translateX}]},
        ]}>
        <TouchableOpacity
          activeOpacity={0.95}
          onPressIn={onTouchStart}
          onPress={() => {}}
          style={styles.eventTouchable}
          onTouchStart={(e) => {
            startX = currentX;
          }}
          onTouchMove={(e) => {
            const dx = (e.nativeEvent.pageX || 0) - (startX === 0 ? startX : 0);
            // Simplified swipe handling
          }}>
          <Card style={styles.eventCard}>
            <View style={styles.eventContent}>
              <Text style={styles.eventIcon}>
                {EVENT_ICONS[event.event_type]}
              </Text>
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                <Text style={styles.eventDate}>
                  {formatSolarDate(event.solar_date)}
                  {'  '}({formatLunarDate(event.lunar_month, event.lunar_day, event.is_leap_month)})
                </Text>
                {event.remind_days_before !== undefined && (
                  <Text style={styles.reminderInfo}>
                    Nhắc: trước {event.remind_days_before} ngày
                    {event.remind_morning ? ' + sáng' : ''}
                  </Text>
                )}
              </View>
              <Text style={styles.eventTypeBadge}>
                {EVENT_LABELS[event.event_type]}
              </Text>
            </View>
          </Card>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

interface UpcomingEventsScreenProps {
  navigation: {goBack: () => void};
}

export default function UpcomingEventsScreen({navigation}: UpcomingEventsScreenProps) {
  const {familyId} = useFamilyStore();

  const [eventGroups, setEventGroups] = useState<EventGroup[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const response = await calendarService.getUpcomingEvents(familyId, 30);
      if (response.data.success) {
        const events = response.data.data.events;
        const grouped = groupByDaysUntil(events);
        setEventGroups(grouped);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể tải sự kiện');
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleDelete = useCallback(
    async (eventId: string) => {
      if (!familyId) return;
      try {
        await calendarService.deleteEvent(familyId, eventId);
        setEventGroups(prev =>
          prev
            .map(g => ({
              ...g,
              events: g.events.filter(e => e.id !== eventId),
            }))
            .filter(g => g.events.length > 0),
        );
      } catch (err: unknown) {
        Alert.alert('Lỗi', 'Không thể xoá sự kiện');
      }
    },
    [familyId],
  );

  const getGroupHeaderColor = (daysUntil: number): string => {
    if (daysUntil <= 0) return GROUP_COLORS[0];
    if (daysUntil <= 1) return GROUP_COLORS[1];
    if (daysUntil <= 3) return GROUP_COLORS[3];
    if (daysUntil <= 7) return GROUP_COLORS[7];
    return GROUP_COLORS[30];
  };

  const getDaysLabel = (days: number): string => {
    if (days === 0) return 'Hôm nay';
    if (days === 1) return 'Ngày mai';
    return `Còn ${days} ngày`;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.loadingContainer}>
        <EmptyState
          icon="⚠️"
          title="Không thể tải sự kiện"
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

  if (eventGroups.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← Trang chủ</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sự kiện sắp tới</Text>
          <View style={styles.headerSpacer} />
        </View>
        <EmptyState
          icon="📅"
          title="Không có sự kiện sắp tới"
          message="Tất cả sự kiện trong 30 ngày tới đã được hiển thị"
        />
      </View>
    );
  }

  const flattenedData = eventGroups.flatMap(g =>
    [{type: 'header' as const, daysUntil: g.daysUntil}] as const,
    [{type: 'event' as const, group: g}] as const,
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Trang chủ</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sự kiện sắp tới</Text>
        <View style={styles.headerSpacer} />
      </View>

      <FlatList
        data={eventGroups}
        keyExtractor={item => `group-${item.daysUntil}`}
        contentContainerStyle={styles.listContent}
        renderItem={({item: group}) => (
          <View style={styles.groupContainer}>
            <View
              style={[
                styles.groupHeader,
                {backgroundColor: getGroupHeaderColor(group.daysUntil)},
              ]}>
              {group.daysUntil <= 3 && (
                <Text style={styles.groupEmoji}>
                  {group.daysUntil === 0 ? '🔴' : group.daysUntil === 1 ? '🟡' : '🟠'}
                </Text>
              )}
              <Text style={styles.groupHeaderText}>
                {getDaysLabel(group.daysUntil)}
              </Text>
            </View>
            {group.events.map(event => (
              <SwipeableEventItem
                key={event.id}
                event={event}
                onDelete={handleDelete}
              />
            ))}
          </View>
        )}
      />
    </View>
  );
}

function groupByDaysUntil(events: CalendarEvent[]): EventGroup[] {
  const map = new Map<number, CalendarEvent[]>();

  const sorted = [...events].sort((a, b) => a.days_until - b.days_until);

  for (const event of sorted) {
    const key = event.days_until;
    if (!map.has(key)) {
      map.set(key, []);
    }
    map.get(key)!.push(event);
  }

  return Array.from(map.entries()).map(([daysUntil, events]) => ({
    daysUntil,
    events,
  }));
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
  backText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  headerSpacer: {
    width: 80,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  groupContainer: {
    marginBottom: Spacing.lg,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    marginBottom: Spacing.sm,
  },
  groupEmoji: {
    fontSize: 14,
    marginRight: Spacing.sm,
  },
  groupHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  swipeContainer: {
    marginBottom: Spacing.sm,
    position: 'relative',
  },
  deleteBackground: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 80,
    backgroundColor: Colors.danger,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '600',
  },
  eventItem: {
    backgroundColor: 'transparent',
  },
  eventTouchable: {
    flex: 1,
  },
  eventCard: {
    marginBottom: 0,
  },
  eventContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventIcon: {
    fontSize: 28,
    marginRight: Spacing.md,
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
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  reminderInfo: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    fontStyle: 'italic',
  },
  eventTypeBadge: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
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
