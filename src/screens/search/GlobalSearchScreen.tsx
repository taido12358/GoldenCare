import React, {useEffect, useRef, useState} from 'react';
import {View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {CompositeNavigationProp} from '@react-navigation/native';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {searchService, GlobalSearchResult} from '../../services/searchService';
import {logger} from '../../utils/logger';
import type {HomeStackParamList, MainTabParamList} from '../../navigation/AppNavigator';
import Icon from '../../components/Icon';
import {useDebouncedValue} from '../../hooks/useDebouncedValue';

type NavProp = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'GlobalSearch'>,
  BottomTabNavigationProp<MainTabParamList>
>;

const EMPTY: GlobalSearchResult = {memories: [], events: [], members: [], greetings: []};

const EVENT_ICON: Record<string, string> = {
  birthday: 'gift-outline',
  death_anniversary: 'flame-outline',
  anniversary: 'heart-outline',
  holiday: 'sparkles-outline',
  other: 'bookmark-outline',
};

/**
 * Tìm kiếm toàn cục — gộp kỷ niệm/sự kiện/thành viên/lời chúc trong 1 màn, thay vì
 * chỉ tìm được sự kiện lịch như `SearchEventsScreen` cũ (vẫn giữ riêng cho màn Lịch).
 * Chỉ dùng ở giao diện Con cháu — xem docs/project/ui-ux-upgrade-plan.md mục 5 (P1).
 */
export default function GlobalSearchScreen() {
  const navigation = useNavigation<NavProp>();
  const familyId = useFamilyStore(state => state.familyId);

  const [q, setQ] = useState('');
  const [result, setResult] = useState<GlobalSearchResult>(EMPTY);
  const [loading, setLoading] = useState(false);
  const debouncedQ = useDebouncedValue(q, 300);
  // Đếm thứ tự request để bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước
  // (mạng có thể trả kết quả không đúng thứ tự gửi đi) — trước đây không có bảo vệ này,
  // gõ nhanh có thể khiến kết quả của từ khoá CŨ hiện đè lên kết quả của từ khoá MỚI.
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (!debouncedQ.trim() || !familyId) {
      setResult(EMPTY);
      setLoading(false);
      return;
    }
    const seq = ++requestSeqRef.current;
    setLoading(true);
    searchService.search(familyId, debouncedQ.trim())
      .then(res => {
        if (seq !== requestSeqRef.current) {return;}
        setResult(res.data?.data ?? EMPTY);
      })
      .catch(err => {
        if (seq !== requestSeqRef.current) {return;}
        logger.warn('GlobalSearchScreen: tìm kiếm thất bại', err);
        setResult(EMPTY);
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {setLoading(false);}
      });
  }, [debouncedQ, familyId]);

  const hasResults = result.memories.length + result.events.length + result.members.length + result.greetings.length > 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          value={q}
          onChangeText={setQ}
          placeholder="Tìm kỷ niệm, sự kiện, thành viên, lời chúc..."
          placeholderTextColor={Colors.textLight}
          autoFocus
          returnKeyType="search"
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {!q.trim() && <Text style={styles.hint}>Gõ từ khoá để tìm trong cả gia đình.</Text>}
        {q.trim().length > 0 && loading && <ActivityIndicator color={Colors.primary} style={styles.loader} />}
        {q.trim().length > 0 && !loading && !hasResults && (
          <Text style={styles.hint}>Không tìm thấy kết quả nào khớp "{q}".</Text>
        )}

        {result.memories.length > 0 && (
          <Section title="Kỷ niệm">
            {result.memories.map(m => (
              <ResultRow
                key={m.id}
                icon="camera-outline"
                title={m.title}
                subtitle={new Date(m.event_date).toLocaleDateString('vi-VN')}
                onPress={() => navigation.navigate('TimelineTab', {screen: 'MemoryDetail', params: {memoryId: m.id}})}
              />
            ))}
          </Section>
        )}

        {result.events.length > 0 && (
          <Section title="Sự kiện">
            {result.events.map(ev => (
              <ResultRow
                key={ev.id}
                icon={EVENT_ICON[ev.event_type] ?? 'bookmark-outline'}
                title={ev.title}
                subtitle={new Date(ev.solar_date).toLocaleDateString('vi-VN')}
                onPress={() => navigation.navigate('CalendarTab', {screen: 'EventDetail', params: {eventId: ev.id}})}
              />
            ))}
          </Section>
        )}

        {result.members.length > 0 && (
          <Section title="Thành viên">
            {result.members.map(m => (
              <ResultRow
                key={m.id}
                icon="person-outline"
                title={m.name}
                subtitle={m.role === 'elder' ? 'Ông bà' : m.role === 'admin' ? 'Quản trị' : 'Thành viên'}
                onPress={() => navigation.navigate('SettingsTab', {screen: 'MemberManagement'})}
              />
            ))}
          </Section>
        )}

        {result.greetings.length > 0 && (
          <Section title="Lời chúc">
            {result.greetings.map(g => (
              <ResultRow
                key={g.id}
                icon="mail-outline"
                title={g.content}
                subtitle={`${g.sender.name} → ${g.receiver.name}`}
                onPress={() => navigation.navigate('HomeTab', {screen: 'GrandchildHome'})}
              />
            ))}
          </Section>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ResultRow({icon, title, subtitle, onPress}: {icon: string; title: string; subtitle: string; onPress: () => void}) {
  return (
    <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={onPress}>
      <View style={styles.iconCircle}>
        <Icon name={icon} size={17} color={Colors.primary} />
      </View>
      <View style={styles.rowTextBlock}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  backText: {fontSize: 30, color: Colors.textPrimary, fontWeight: '300', lineHeight: 30},
  input: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  scrollContent: {paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl},
  hint: {fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.xl, fontStyle: 'italic'},
  loader: {marginTop: Spacing.xl},
  section: {marginBottom: Spacing.md},
  sectionTitle: {fontSize: 12, fontWeight: '800', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: Spacing.xs},
  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: 9},
  iconCircle: {
    width: 38, height: 38, borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  rowTextBlock: {flex: 1},
  rowTitle: {fontSize: 14, fontWeight: '700', color: Colors.textPrimary},
  rowSubtitle: {fontSize: 12, color: Colors.textSecondary, marginTop: 1},
});
