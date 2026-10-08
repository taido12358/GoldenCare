import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {calendarService, CalendarEvent, EventType} from '../../services/calendarService';
import {toast} from '../../store/useToastStore';
import {formatLunarDate} from '../../utils/lunarCalendar';
import type {CalendarStackParamList} from '../../navigation/AppNavigator';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

const EVENT_ICONS: Record<EventType, string> = {
  death_anniversary: 'flame-outline',
  birthday: 'gift-outline',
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
  onPress: (event: CalendarEvent) => void;
  onDelete: (eventId: string) => void;
}

// Trước đây có "vuốt để xoá" (Animated.Value translateX + nền xoá ẩn phía sau) nhưng không có
// PanResponder/gesture handler nào set giá trị đó — translateX luôn bằng 0 nên nền xoá bị thẻ sự
// kiện che kín vĩnh viễn, không ai chạm tới được (nút xoá tồn tại trong cây view nhưng vô dụng
// thật sự). Thay bằng nút xoá hiện rõ ngay trên thẻ — chắc chắn bấm được, không giả vờ có gesture.
function SwipeableEventItem({event, onPress, onDelete}: SwipeableEventItemProps) {
  const familyId = useFamilyStore(s => s.familyId);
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
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPress(event)}>
      <Card style={styles.eventCard}>
        <View style={styles.eventContent}>
          <Icon name={EVENT_ICONS[event.event_type]} size={28} style={styles.eventIcon} />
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
            {event.family_id && event.family_id !== familyId && event.family_name && (
              <Badge label={event.family_name} variant="neutral" style={styles.eventFamilyBadge} />
            )}
          </View>
          <Text style={styles.eventTypeBadge}>
            {EVENT_LABELS[event.event_type]}
          </Text>
          <TouchableOpacity
            onPress={handleDelete}
            hitSlop={8}
            style={styles.deleteButton}
            accessibilityLabel={`Xoá sự kiện "${event.title}"`}
            accessibilityRole="button">
            <Icon name="trash-outline" size={18} />
          </TouchableOpacity>
        </View>
      </Card>
    </TouchableOpacity>
  );
}

export default function UpcomingEventsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<CalendarStackParamList>>();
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
      setError(getFriendlyErrorMessage(err, 'Không thể tải sự kiện'));
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleDelete = useCallback(
    async (eventId: string) => {
      if (!familyId) {return;}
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
        toast.error('Không thể xoá sự kiện');
      }
    },
    [familyId],
  );

  const getGroupHeaderColor = (daysUntil: number): string => {
    if (daysUntil <= 0) {return GROUP_COLORS[0];}
    if (daysUntil <= 1) {return GROUP_COLORS[1];}
    if (daysUntil <= 3) {return GROUP_COLORS[3];}
    if (daysUntil <= 7) {return GROUP_COLORS[7];}
    return GROUP_COLORS[30];
  };

  const getDaysLabel = (days: number): string => {
    if (days === 0) {return 'Hôm nay';}
    if (days === 1) {return 'Ngày mai';}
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
          icon="alert-circle-outline"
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
          icon="calendar-outline"
          title="Không có sự kiện sắp tới"
          message="Tất cả sự kiện trong 30 ngày tới đã được hiển thị"
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Trang chủ</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sự kiện sắp tới</Text>
        <View style={styles.headerSpacer} />
      </View>

      <FlashList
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
                <Icon
                  name="ellipse"
                  size={10}
                  color={Colors.white}
                  style={styles.groupEmoji}
                />
              )}
              <Text style={styles.groupHeaderText}>
                {getDaysLabel(group.daysUntil)}
              </Text>
            </View>
            {group.events.map((event, index) => (
              <ListReveal key={event.id} index={index}>
                <SwipeableEventItem
                  event={event}
                  onPress={ev => navigation.navigate('EventDetail', {eventId: ev.id, title: ev.title})}
                  onDelete={handleDelete}
                />
              </ListReveal>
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
    marginRight: Spacing.sm,
  },
  groupHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  eventCard: {
    marginBottom: Spacing.sm,
  },
  deleteButton: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  eventContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventIcon: {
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
  eventFamilyBadge: {marginTop: 4, alignSelf: 'flex-start'},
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
