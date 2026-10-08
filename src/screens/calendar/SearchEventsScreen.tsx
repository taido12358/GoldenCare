import React, {useState, useCallback, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {calendarService, CalendarEvent} from '../../services/calendarService';
import {formatShort} from '../../utils/dateFormatter';
import {logger} from '../../utils/logger';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import type {CalendarStackParamList} from '../../navigation/AppNavigator';
import {useDebouncedValue} from '../../hooks/useDebouncedValue';

export default function SearchEventsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CalendarStackParamList>>();
  const {familyId} = useFamilyStore();

  const [query, setQuery] = useState<string>('');
  const [results, setResults] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searched, setSearched] = useState<boolean>(false);
  const debouncedQuery = useDebouncedValue(query, 300);
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — cùng lý do đã sửa ở
  // GlobalSearchScreen.tsx.
  const requestSeqRef = useRef(0);

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!familyId || trimmed.length === 0) {
        setResults([]);
        setSearched(false);
        return;
      }
      const seq = ++requestSeqRef.current;
      setLoading(true);
      try {
        const res = await calendarService.searchEvents(familyId, trimmed);
        if (seq !== requestSeqRef.current) {return;}
        if (res.data.success) {
          setResults(res.data.data.events);
        }
        setSearched(true);
      } catch (err: unknown) {
        // Bug thật: trước đây không có catch — lỗi mạng làm kết quả tìm kiếm CŨ (của lần tìm
        // trước đó thành công) vẫn hiển thị nguyên, trông như đang khớp với từ khoá MỚI vừa gõ,
        // không có dấu hiệu nào cho biết lần tìm này đã thất bại. Xoá kết quả cũ khi lỗi, cùng
        // pattern đã dùng ở GlobalSearchScreen.tsx.
        if (seq !== requestSeqRef.current) {return;}
        logger.warn('SearchEventsScreen: tìm kiếm thất bại', err);
        setResults([]);
        setSearched(true);
      } finally {
        if (seq === requestSeqRef.current) {setLoading(false);}
      }
    },
    [familyId],
  );

  // Gõ chữ → chờ debounce rồi tìm. Bấm "Tìm kiếm" trên bàn phím (onSubmitEditing) →
  // tìm ngay, không chờ debounce (xem JSX bên dưới).
  useEffect(() => {
    runSearch(debouncedQuery);
  }, [debouncedQuery, runSearch]);

  const onChange = useCallback((text: string) => {
    setQuery(text);
  }, []);

  const formatDaysUntil = (n: number): string => {
    if (n === 0) {
      return 'Hôm nay';
    }
    if (n === 1) {
      return 'Ngày mai';
    }
    if (n > 0) {
      return `Còn ${n} ngày`;
    }
    return `${-n} ngày trước`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={onChange}
          placeholder="Tìm sự kiện, vd: giỗ, sinh nhật..."
          placeholderTextColor={Colors.textLight}
          autoFocus
          returnKeyType="search"
          onSubmitEditing={() => runSearch(query)}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {loading && <ActivityIndicator color={Colors.primary} style={styles.loader} />}

        {!loading && searched && results.length === 0 && (
          <EmptyState
            icon="search-outline"
            title="Không tìm thấy"
            message={`Không có sự kiện nào khớp "${query}"`}
            style={styles.empty}
          />
        )}

        {!searched && !loading && (
          <Text style={styles.hint}>Nhập từ khoá để tìm sự kiện trong cả gia đình.</Text>
        )}

        {results.map((event, index) => (
          <ListReveal key={event.id} index={index}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('EventDetail', {eventId: event.id, title: event.title})
              }>
              <Card style={styles.resultCard}>
                {event.category_icon ? (
                  <Text style={styles.resultIcon}>{event.category_icon}</Text>
                ) : (
                  <Icon name="calendar-outline" size={24} style={styles.resultIconFallback} />
                )}
                <View style={styles.flex1}>
                  <Text style={styles.resultTitle}>{event.title}</Text>
                  <Text style={styles.resultDate}>{formatShort(event.solar_date)}</Text>
                  {event.family_id && event.family_id !== familyId && event.family_name && (
                    <Text style={styles.resultFamily}>{event.family_name}</Text>
                  )}
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{formatDaysUntil(event.days_until)}</Text>
                </View>
              </Card>
            </TouchableOpacity>
          </ListReveal>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    gap: Spacing.sm,
  },
  backText: {fontSize: 26, color: Colors.primary, fontWeight: '700', paddingHorizontal: Spacing.xs},
  searchInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  scrollContent: {padding: Spacing.md, paddingBottom: Spacing.xxl},
  loader: {marginTop: Spacing.lg},
  empty: {marginTop: Spacing.xl},
  hint: {fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.xl},
  resultCard: {flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm, padding: Spacing.md},
  resultIcon: {fontSize: 24, marginRight: Spacing.sm},
  resultIconFallback: {marginRight: Spacing.sm},
  flex1: {flex: 1},
  resultTitle: {fontSize: 15, fontWeight: '600', color: Colors.textPrimary},
  resultDate: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},
  resultFamily: {fontSize: 11, color: Colors.textLight, marginTop: 2},
  badge: {backgroundColor: Colors.primaryLight, borderRadius: 12, paddingHorizontal: Spacing.sm, paddingVertical: 4},
  badgeText: {fontSize: 11, color: Colors.primaryDark, fontWeight: '600'},
});
