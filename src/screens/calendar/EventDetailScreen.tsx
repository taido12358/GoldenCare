import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {useNavigation, useRoute, useFocusEffect} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {
  calendarService,
  CalendarEvent,
  EventTodo,
  EventInvitee,
  Recurrence,
} from '../../services/calendarService';
import {formatShort} from '../../utils/dateFormatter';
import {toast} from '../../store/useToastStore';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import Card from '../../components/Card';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import EmptyState from '../../components/EmptyState';
import type {CalendarStackParamList} from '../../navigation/AppNavigator';

const RECURRENCE_LABELS: Record<Recurrence, string> = {
  none: 'Không lặp',
  daily: 'Lặp hằng ngày',
  weekly: 'Lặp hằng tuần',
  monthly: 'Lặp hằng tháng',
  yearly: 'Hằng năm (Dương lịch)',
  lunar_yearly: 'Hằng năm (Âm lịch)',
};

const STATUS_LABELS: Record<EventInvitee['status'], string> = {
  pending: 'Chưa mời',
  invited: 'Đã mời',
  confirmed: 'Sẽ đến',
  declined: 'Không đến',
};

const STATUS_ORDER: EventInvitee['status'][] = ['pending', 'invited', 'confirmed', 'declined'];

export default function EventDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CalendarStackParamList>>();
  const route = useRoute<RouteProp<CalendarStackParamList, 'EventDetail'>>();
  const {eventId} = route.params;
  const {familyId} = useFamilyStore();

  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [todos, setTodos] = useState<EventTodo[]>([]);
  const [invitees, setInvitees] = useState<EventInvitee[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [newTodo, setNewTodo] = useState<string>('');
  const [newInvitee, setNewInvitee] = useState<string>('');

  const isHoliday = eventId.startsWith('holiday:');

  const load = useCallback(async () => {
    if (!familyId) {
      return;
    }
    try {
      setLoading(true);
      if (isHoliday) {
        setLoading(false);
        return;
      }
      const [evRes, tdRes, inRes] = await Promise.all([
        calendarService.getEvent(familyId, eventId),
        calendarService.getTodos(familyId, eventId),
        calendarService.getInvitees(familyId, eventId),
      ]);
      if (evRes.data.success) {
        setEvent(evRes.data.data.event);
      }
      if (tdRes.data.success) {
        setTodos(tdRes.data.data.todos);
      }
      if (inRes.data.success) {
        setInvitees(inRes.data.data.invitees);
      }
    } catch {
      toast.error('Không tải được chi tiết sự kiện');
    } finally {
      setLoading(false);
    }
  }, [familyId, eventId, isHoliday]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const addTodo = useCallback(async () => {
    if (!familyId || newTodo.trim().length === 0) {
      return;
    }
    try {
      const res = await calendarService.addTodo(familyId, eventId, newTodo.trim());
      if (res.data.success) {
        setTodos(prev => [...prev, res.data.data.todo]);
        setNewTodo('');
      }
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thêm được việc cần làm'));
    }
  }, [familyId, eventId, newTodo]);

  const applyTemplate = useCallback(async () => {
    if (!familyId) {
      return;
    }
    try {
      const res = await calendarService.applyTodoTemplate(familyId, eventId, event?.event_type);
      if (res.data.success) {
        setTodos(res.data.data.todos);
      }
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không áp dụng được mẫu việc cần làm'));
    }
  }, [familyId, eventId, event]);

  const toggleTodo = useCallback(
    async (todo: EventTodo) => {
      if (!familyId) {
        return;
      }
      const wasDone = todo.is_done === 1 || todo.is_done === true;
      const next = !wasDone;
      setTodos(prev =>
        prev.map(t => (t.id === todo.id ? {...t, is_done: next ? 1 : 0} : t)),
      );
      try {
        await calendarService.updateTodo(familyId, eventId, todo.id, {is_done: next});
      } catch (err: unknown) {
        setTodos(prev =>
          prev.map(t => (t.id === todo.id ? {...t, is_done: wasDone ? 1 : 0} : t)),
        );
        toast.error(getFriendlyErrorMessage(err, 'Không cập nhật được việc cần làm'));
      }
    },
    [familyId, eventId],
  );

  const removeTodo = useCallback(
    async (todoId: string) => {
      if (!familyId) {
        return;
      }
      const prevTodos = todos;
      setTodos(prev => prev.filter(t => t.id !== todoId));
      try {
        await calendarService.deleteTodo(familyId, eventId, todoId);
      } catch (err: unknown) {
        setTodos(prevTodos);
        toast.error(getFriendlyErrorMessage(err, 'Không xoá được việc cần làm'));
      }
    },
    [familyId, eventId, todos],
  );

  const addInvitee = useCallback(async () => {
    if (!familyId || newInvitee.trim().length === 0) {
      return;
    }
    try {
      const res = await calendarService.addInvitee(familyId, eventId, {name: newInvitee.trim()});
      if (res.data.success) {
        setInvitees(prev => [...prev, res.data.data.invitee]);
        setNewInvitee('');
      }
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thêm được người cần mời'));
    }
  }, [familyId, eventId, newInvitee]);

  const cycleStatus = useCallback(
    async (inv: EventInvitee) => {
      if (!familyId) {
        return;
      }
      const idx = STATUS_ORDER.indexOf(inv.status);
      const next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
      setInvitees(prev => prev.map(i => (i.id === inv.id ? {...i, status: next} : i)));
      try {
        await calendarService.updateInvitee(familyId, eventId, inv.id, {status: next});
      } catch (err: unknown) {
        setInvitees(prev => prev.map(i => (i.id === inv.id ? {...i, status: inv.status} : i)));
        toast.error(getFriendlyErrorMessage(err, 'Không cập nhật được trạng thái mời'));
      }
    },
    [familyId, eventId],
  );

  const removeInvitee = useCallback(
    async (inviteeId: string) => {
      if (!familyId) {
        return;
      }
      const prevInvitees = invitees;
      setInvitees(prev => prev.filter(i => i.id !== inviteeId));
      try {
        await calendarService.deleteInvitee(familyId, eventId, inviteeId);
      } catch (err: unknown) {
        setInvitees(prevInvitees);
        toast.error(getFriendlyErrorMessage(err, 'Không xoá được người cần mời'));
      }
    },
    [familyId, eventId, invitees],
  );

  const handleDelete = useCallback(() => {
    if (!familyId) {
      return;
    }
    Alert.alert('Xoá sự kiện', 'Bạn chắc chắn muốn xoá sự kiện này?', [
      {text: 'Huỷ', style: 'cancel'},
      {
        text: 'Xoá',
        style: 'destructive',
        onPress: async () => {
          try {
            await calendarService.deleteEvent(familyId, eventId);
            navigation.goBack();
          } catch (err: unknown) {
            toast.error(getFriendlyErrorMessage(err, 'Không xoá được sự kiện'));
          }
        },
      },
    ]);
  }, [familyId, eventId, navigation]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  // Bug thật (cùng lớp lỗi với EventDetailPage.tsx bên web, đã sửa): trước đây không có nhánh
  // "không tìm thấy" — khi load() lỗi (404 sự kiện đã xoá, link hỏng, hoặc từ khi sửa luật riêng tư
  // ở calendar.ts, 1 sự kiện riêng tư của người khác), `event` giữ nguyên null nhưng màn hình vẫn
  // render nguyên khối "Việc cần làm"/"Người cần mời" trống kèm nút thêm/xoá còn sống bên dưới —
  // chỉ có 1 toast thoáng qua báo lỗi, dễ bị bỏ lỡ. Header (nút "Quay lại") giữ nguyên vì màn này tự
  // quản lý header riêng (headerShown: false ở CalendarStackNavigator).
  if (!isHoliday && !event) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
            <Text style={styles.backText}>‹ Quay lại</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>Sự kiện</Text>
          <View style={styles.headerSpacer} />
        </View>
        <EmptyState
          icon="calendar-outline"
          title="Không tìm thấy sự kiện"
          message="Sự kiện này có thể đã bị xoá hoặc bạn không có quyền xem."
        />
      </View>
    );
  }

  const doneCount = todos.filter(t => t.is_done === 1 || t.is_done === true).length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>‹ Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {event?.title || route.params.title || 'Sự kiện'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Thông tin sự kiện */}
        <FadeInView>
        <Card style={styles.card}>
          <View style={styles.titleRow}>
            {event?.category_icon ? (
              <Text style={styles.eventIcon}>{event.category_icon}</Text>
            ) : (
              <Icon name="calendar-outline" size={30} style={styles.eventIconFallback} />
            )}
            <View style={styles.flex1}>
              <Text style={styles.eventTitle}>{event?.title || route.params.title}</Text>
              {event && (
                <Text style={styles.eventDate}>
                  {formatShort(event.solar_date)} ({event.lunar_day}/{event.lunar_month}
                  {event.is_leap_month ? ' nhuận' : ''} ÂL)
                </Text>
              )}
            </View>
          </View>
          {event && (
            <View style={styles.metaRow}>
              {event.category_name ? (
                <View style={[styles.pill, {backgroundColor: (event.category_color || Colors.primary) + '22'}]}>
                  <Text style={[styles.pillText, {color: event.category_color || Colors.primary}]}>
                    {event.category_icon} {event.category_name}
                  </Text>
                </View>
              ) : null}
              <View style={styles.pill}>
                <Icon name="repeat-outline" size={12} color={Colors.textSecondary} />
                <Text style={styles.pillText}>{RECURRENCE_LABELS[event.recurrence || 'none']}</Text>
              </View>
              {event.is_private ? (
                <View style={[styles.pill, styles.pillPrivate]}>
                  <Icon name="lock-closed-outline" size={12} color={Colors.secondary} />
                  <Text style={[styles.pillText, styles.pillTextPrivate]}>Riêng tư</Text>
                </View>
              ) : null}
              {event.family_id && event.family_id !== familyId && event.family_name ? (
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{event.family_name}</Text>
                </View>
              ) : null}
            </View>
          )}
          {event?.notes ? <Text style={styles.notes}>{event.notes}</Text> : null}
        </Card>
        </FadeInView>

        {isHoliday ? (
          <Text style={styles.holidayNote}>
            Đây là ngày lễ truyền thống được thêm tự động. Không thể chỉnh sửa.
          </Text>
        ) : (
          <>
            {/* Việc cần làm */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Việc cần làm {todos.length > 0 ? `(${doneCount}/${todos.length})` : ''}
              </Text>
              {todos.length === 0 && (
                <TouchableOpacity onPress={applyTemplate}>
                  <Text style={styles.linkText}>+ Dùng mẫu</Text>
                </TouchableOpacity>
              )}
            </View>
            <Card style={styles.card}>
              {todos.length === 0 ? (
                <Text style={styles.emptyText}>Chưa có việc nào. Thêm mới hoặc dùng mẫu gợi ý.</Text>
              ) : (
                todos.map((todo, index) => {
                  const done = todo.is_done === 1 || todo.is_done === true;
                  return (
                    <ListReveal key={todo.id} index={index} style={styles.todoRow}>
                      <TouchableOpacity
                        style={styles.todoCheck}
                        onPress={() => toggleTodo(todo)}
                        hitSlop={8}>
                        <View style={[styles.checkbox, done && styles.checkboxChecked]}>
                          {done && <Text style={styles.checkmark}>✓</Text>}
                        </View>
                        <Text style={[styles.todoText, done && styles.todoDone]}>{todo.title}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => removeTodo(todo.id)}
                        hitSlop={8}
                        accessibilityLabel={`Xoá việc "${todo.title}"`}
                        accessibilityRole="button">
                        <Text style={styles.removeText}>✕</Text>
                      </TouchableOpacity>
                    </ListReveal>
                  );
                })
              )}
              <View style={styles.addRow}>
                <TextInput
                  style={styles.addInput}
                  value={newTodo}
                  onChangeText={setNewTodo}
                  placeholder="Thêm việc cần làm..."
                  placeholderTextColor={Colors.textLight}
                  onSubmitEditing={addTodo}
                  returnKeyType="done"
                />
                <TouchableOpacity style={styles.addBtn} onPress={addTodo}>
                  <Text style={styles.addBtnText}>Thêm</Text>
                </TouchableOpacity>
              </View>
            </Card>

            {/* Người cần mời */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Người cần mời ({invitees.length})</Text>
            </View>
            <Card style={styles.card}>
              {invitees.length === 0 ? (
                <Text style={styles.emptyText}>Chưa có ai trong danh sách mời.</Text>
              ) : (
                invitees.map((inv, index) => (
                  <ListReveal key={inv.id} index={index} style={styles.todoRow}>
                    <View style={styles.flex1}>
                      <Text style={styles.todoText}>{inv.name}</Text>
                      {inv.phone ? <Text style={styles.subText}>{inv.phone}</Text> : null}
                    </View>
                    <TouchableOpacity
                      style={styles.statusPill}
                      onPress={() => cycleStatus(inv)}
                      hitSlop={6}>
                      <Text style={styles.statusText}>{STATUS_LABELS[inv.status]}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => removeInvitee(inv.id)}
                      hitSlop={8}
                      accessibilityLabel={`Xoá ${inv.name} khỏi danh sách mời`}
                      accessibilityRole="button">
                      <Text style={styles.removeText}>✕</Text>
                    </TouchableOpacity>
                  </ListReveal>
                ))
              )}
              <View style={styles.addRow}>
                <TextInput
                  style={styles.addInput}
                  value={newInvitee}
                  onChangeText={setNewInvitee}
                  placeholder="Thêm người cần mời..."
                  placeholderTextColor={Colors.textLight}
                  onSubmitEditing={addInvitee}
                  returnKeyType="done"
                />
                <TouchableOpacity style={styles.addBtn} onPress={addInvitee}>
                  <Text style={styles.addBtnText}>Thêm</Text>
                </TouchableOpacity>
              </View>
            </Card>

            <Button
              title="XOÁ SỰ KIỆN"
              variant="danger"
              onPress={handleDelete}
              style={styles.deleteButton}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  loadingContainer: {flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.white,
  },
  backText: {fontSize: 15, color: Colors.primary, fontWeight: '600'},
  headerTitle: {flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: Colors.textPrimary},
  headerSpacer: {width: 60},
  scrollContent: {padding: Spacing.md, paddingBottom: Spacing.xxl},
  card: {marginBottom: Spacing.sm, padding: Spacing.md},
  titleRow: {flexDirection: 'row', alignItems: 'center'},
  eventIcon: {fontSize: 30, marginRight: Spacing.sm},
  eventIconFallback: {marginRight: Spacing.sm},
  flex1: {flex: 1},
  eventTitle: {fontSize: 17, fontWeight: '700', color: Colors.textPrimary},
  eventDate: {fontSize: 13, color: Colors.textSecondary, marginTop: 2},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.sm},
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primarySoft,
    borderRadius: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  pillText: {fontSize: 12, color: Colors.textSecondary, fontWeight: '600'},
  pillPrivate: {backgroundColor: Colors.warningLight},
  pillTextPrivate: {color: Colors.secondary},
  notes: {fontSize: 14, color: Colors.textSecondary, marginTop: Spacing.sm, lineHeight: 20},
  holidayNote: {fontSize: 13, color: Colors.textSecondary, padding: Spacing.md, fontStyle: 'italic'},
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {fontSize: 16, fontWeight: '700', color: Colors.textPrimary},
  linkText: {fontSize: 14, color: Colors.primary, fontWeight: '600'},
  emptyText: {fontSize: 13, color: Colors.textSecondary, paddingVertical: Spacing.sm},
  todoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: Spacing.sm,
  },
  todoCheck: {flexDirection: 'row', alignItems: 'center', flex: 1},
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  checkboxChecked: {backgroundColor: Colors.success, borderColor: Colors.success},
  checkmark: {color: Colors.white, fontSize: 13, fontWeight: '700'},
  todoText: {fontSize: 15, color: Colors.textPrimary, flexShrink: 1},
  todoDone: {textDecorationLine: 'line-through', color: Colors.textMuted},
  subText: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},
  removeText: {fontSize: 16, color: Colors.textMuted, paddingHorizontal: Spacing.xs},
  statusPill: {backgroundColor: Colors.primaryLight, borderRadius: 12, paddingHorizontal: Spacing.sm, paddingVertical: 4},
  statusText: {fontSize: 12, color: Colors.primaryDark, fontWeight: '600'},
  addRow: {flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, gap: Spacing.sm},
  addInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  addBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
  },
  addBtnText: {color: Colors.white, fontWeight: '700', fontSize: 14},
  deleteButton: {marginTop: Spacing.lg},
});
