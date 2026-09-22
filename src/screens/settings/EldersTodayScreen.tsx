import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, ScrollView, StyleSheet, RefreshControl} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {familyService} from '../../services/familyService';
import {familyGroupService, ElderTodaySummary} from '../../services/familyGroupService';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

// "Ông bà cả họ hôm nay thế nào" (ADR-0012) — gồm TẤT CẢ ông bà người gọi xem được trong dòng họ, kể
// cả nhánh của chính mình (1 danh sách duy nhất, không tách nhánh mình/nhánh khác thành 2 màn).
export default function EldersTodayScreen() {
  const familyId = useFamilyStore(s => s.familyId);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elders, setElders] = useState<ElderTodaySummary[]>([]);

  const loadAll = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      // family_group_id không có sẵn trong useFamilyStore (state phẳng, chỉ 1 gia đình đang chọn) —
      // lấy trực tiếp từ GET /families/:id, giống cách FamilyGroupScreen.tsx đã làm (TASK-016).
      const familyRes = await familyService.getDetail(familyId);
      const fam = familyRes.data.data.family;
      if (!fam.family_group_id) {
        throw new Error('Gia đình chưa thuộc dòng họ nào');
      }
      const res = await familyGroupService.getEldersToday(fam.family_group_id);
      setElders(res.data.data.elders);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không tải được thông tin sức khỏe cả dòng họ'));
    } finally {
      setLoading(false);
    }
  }, [familyId]);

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
    return <LoadingScreen message="Đang tải..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadAll} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Ông bà cả họ hôm nay" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {elders.length === 0 ? (
          <EmptyState
            icon="heart-outline"
            title="Chưa có ông bà nào"
            message="Chưa có ông bà nào chia sẻ thông tin sức khỏe với bạn trong dòng họ này."
          />
        ) : (
          elders.map((e, index) => {
            const stepsPct = e.steps ? Math.min(1, e.steps.steps / Math.max(1, e.steps.goal)) : 0;
            return (
              <ListReveal key={`${e.family_id}-${e.person.id}`} index={index}>
                <Card style={styles.elderCard}>
                  <View style={styles.elderHeader}>
                    <Text style={styles.elderName}>{e.person.name ?? 'Ông/Bà'}</Text>
                    <Badge label={e.family_name} variant="neutral" />
                  </View>

                  <View style={styles.statRow}>
                    <Icon name="medkit-outline" size={16} color={Colors.textSecondary} />
                    <Text style={styles.statText}>
                      Thuốc: {e.medications.taken}/{e.medications.total} đã uống
                      {e.medications.missed > 0 ? ` · ${e.medications.missed} bị lỡ` : ''}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <Icon name="water-outline" size={16} color={Colors.textSecondary} />
                    <Text style={styles.statText}>
                      Nước: {e.water.ml}ml / {e.water.goal_ml}ml
                    </Text>
                  </View>

                  {e.steps && (
                    <View style={styles.stepsBlock}>
                      <View style={styles.statRow}>
                        <Icon name="walk-outline" size={16} color={Colors.textSecondary} />
                        <Text style={styles.statText}>
                          Bước chân: {e.steps.steps}/{e.steps.goal}
                        </Text>
                      </View>
                      <ProgressBar progress={stepsPct} style={styles.progressBar} />
                    </View>
                  )}
                </Card>
              </ListReveal>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.background},
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.md, paddingBottom: Spacing.xxl},
  elderCard: {marginBottom: Spacing.sm, gap: Spacing.xs},
  elderHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  elderName: {fontSize: 16, fontWeight: '800', color: Colors.textPrimary},
  statRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs},
  statText: {fontSize: 13, color: Colors.textSecondary, fontWeight: '600'},
  stepsBlock: {marginTop: 2},
  progressBar: {marginTop: 6},
});
