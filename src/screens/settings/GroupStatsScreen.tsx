import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, ScrollView, StyleSheet, RefreshControl} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {RouteProp, useRoute} from '@react-navigation/native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {
  familyGroupService,
  GroupStatsTotals,
  GroupStatsBranch,
} from '../../services/familyGroupService';
import Card from '../../components/Card';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import ListReveal from '../../components/ListReveal';
import ScreenHeader from '../../components/ScreenHeader';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';

// Chỉ điều hướng tới từ FamilyGroupScreen khi groupRole==='group_admin' — nhưng server mới là nguồn
// xác thực thật (GET /:gid/stats trả 403 với vai trò khác), lớp gate ở màn hình chỉ là phòng thủ
// thêm, giống rule bất biến #2 đã áp dụng cho thanh toán ở FamilyGroupScreen.tsx.
export default function GroupStatsScreen() {
  const route = useRoute<RouteProp<SettingsStackParamList, 'GroupStats'>>();
  const groupId = route.params.groupId;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totals, setTotals] = useState<GroupStatsTotals | null>(null);
  const [branches, setBranches] = useState<GroupStatsBranch[]>([]);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const res = await familyGroupService.getStats(groupId);
      setTotals(res.data.data.totals);
      setBranches(res.data.data.branches);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không tải được thống kê dòng họ'));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    loadAll();
  }, [loadAll]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  if (loading) {
    return <LoadingScreen message="Đang tải thống kê..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadAll} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Thống kê dòng họ" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {totals && (
          <Card style={styles.totalsCard}>
            <Text style={styles.totalsTitle}>Tổng cả dòng họ</Text>
            <View style={styles.totalsGrid}>
              <Text style={styles.totalsItem}>{totals.family_count} nhánh</Text>
              <Text style={styles.totalsItem}>{totals.member_count} thành viên</Text>
              <Text style={styles.totalsItem}>{totals.elder_count} ông bà</Text>
              <Text style={styles.totalsItem}>{totals.memory_count} kỷ niệm</Text>
              <Text style={styles.totalsItem}>{totals.event_count} sự kiện</Text>
            </View>
          </Card>
        )}

        <Text style={styles.sectionTitle}>So sánh từng nhánh</Text>
        {branches.map((b, index) => (
          <ListReveal key={b.id} index={index}>
            <Card style={styles.branchCard}>
              <Text style={styles.branchName}>{b.name}</Text>
              <Text style={styles.branchMeta}>
                {b.member_count} thành viên · {b.elder_count} ông bà
              </Text>
              <Text style={styles.branchMeta}>
                {b.memory_count} kỷ niệm · {b.event_count} sự kiện
              </Text>
            </Card>
          </ListReveal>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.background},
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.md, paddingBottom: Spacing.xxl},
  totalsCard: {marginBottom: Spacing.lg},
  totalsTitle: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm},
  totalsGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm},
  totalsItem: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    backgroundColor: Colors.primaryLight,
    borderRadius: 10,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },
  sectionTitle: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm},
  branchCard: {marginBottom: Spacing.sm, gap: 2},
  branchName: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary},
  branchMeta: {fontSize: 12, color: Colors.textSecondary},
});
