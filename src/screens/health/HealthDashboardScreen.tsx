import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useHealthStore} from '../../store/useHealthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {healthService} from '../../services/healthService';
import {logger} from '../../utils/logger';
import {todayYMD} from '../../utils/dateFormatter';
import type {HealthStackParamList} from '../../navigation/AppNavigator';
import Card from '../../components/Card';
import HealthStat from '../../components/HealthStat';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import Avatar from '../../components/Avatar';

interface MedicationSummary {
  id: string;
  logId: string | null;
  medication_name: string;
  dosage: string | null;
  reminder_time: string;
  status: 'taken' | 'skipped' | 'pending';
}

export default function HealthDashboardScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<HealthStackParamList>>();
  const user = useAuthStore(s => s.user);
  const members = useFamilyStore(s => s.members);
  const {
    todaySteps,
    stepGoal,
    waterMl,
    waterGoal,
    bmi,
    setTodaySteps,
    setWaterData,
  } = useHealthStore();

  const isElder = user?.role === 'elder';
  const elders = members.filter(m => m.role === 'elder');
  const [selectedElderId, setSelectedElderId] = useState<string | null>(
    elders[0]?.user_id ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [medications, setMedications] = useState<MedicationSummary[]>([]);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const today = todayYMD();   // ngày LOCAL — không dùng UTC (lệch 1 ngày lúc 0h–7h sáng)
      const targetId = isElder ? user?.id : selectedElderId;
      if (!targetId) {
        return;
      }

      const [recordRes, medRes, logRes] = await Promise.all([
        healthService.getRecord(today, targetId),
        healthService.getMedications(targetId),
        healthService.getMedicationLogs(targetId, today),
      ]);

      const record = recordRes.data?.data;
      if (record) {
        setTodaySteps(record.steps ?? 0);
        setWaterData(record.water_intake_ml ?? 0, record.water_goal_ml ?? 0);
      }

      const logs = logRes.data?.data?.logs ?? [];
      const meds = medRes.data?.data?.medications ?? [];
      const todayMeds: MedicationSummary[] = meds
        .filter(m => m.is_active)
        .flatMap(m =>
          m.reminder_times.map(time => {
            // Ghép với log để biết đã uống/bỏ qua (theo reminder + giờ).
            const log = logs.find(
              l => l.medication_id === m.id && (l.scheduled_time ?? '').includes(time),
            );
            return {
              id: m.id,
              logId: log?.id ?? null,
              medication_name: m.medication_name,
              dosage: m.dosage,
              reminder_time: time,
              status: log?.status ?? ('pending' as const),
            };
          }),
        );
      setMedications(todayMeds);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải dữ liệu sức khoẻ';
      setError(message);
    }
  }, [isElder, selectedElderId, user?.id, setTodaySteps, setWaterData]);

  useEffect(() => {
    setLoading(true);
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const handleMarkMedication = useCallback(
    async (logId: string | null, status: 'taken' | 'skipped') => {
      if (!logId) {
        Alert.alert('Chưa thể cập nhật', 'Lịch uống thuốc hôm nay chưa sẵn sàng.');
        return;
      }
      try {
        await healthService.updateMedicationLog(logId, status);
        await fetchData();
      } catch (err: unknown) {
        logger.warn('HealthDashboard: cập nhật log thuốc thất bại', err);
        Alert.alert('Lỗi', 'Không cập nhật được. Vui lòng thử lại.');
      }
    },
    [fetchData],
  );

  const targetUserId = isElder ? user?.id : selectedElderId;
  const firstPendingMed = medications.find(m => m.status === 'pending');

  if (loading) {
    return <LoadingScreen message="Đang tải dữ liệu sức khoẻ..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  const stepMessage = getStepMessage(todaySteps, stepGoal);
  const waterPercent = waterGoal > 0 ? waterMl / waterGoal : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <Text style={[styles.title, isElder && styles.elderTitle]}>
          {isElder ? 'Sức khoẻ của Ông' : 'Sức khoẻ gia đình'}
        </Text>

        {!isElder && elders.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.memberSelector}
            contentContainerStyle={styles.memberSelectorContent}>
            {elders.map(elder => (
              <TouchableOpacity
                key={elder.user_id}
                style={[
                  styles.memberChip,
                  selectedElderId === elder.user_id && styles.memberChipActive,
                ]}
                onPress={() => setSelectedElderId(elder.user_id)}>
                <Avatar name={elder.name} size={28} />
                <Text
                  style={[
                    styles.memberChipText,
                    selectedElderId === elder.user_id &&
                      styles.memberChipTextActive,
                  ]}>
                  {elder.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate('StepCounter')}>
          <HealthStat
            type="steps"
            value={todaySteps}
            goal={stepGoal}
            friendlyMessage={stepMessage}
            isElderMode={isElder}
          />
        </TouchableOpacity>

        {!isElder && (
          <View style={styles.statRow}>
            <View style={styles.statHalf}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.navigate('BMITDEE')}>
                <Card style={styles.bmiCard}>
                  <Text style={styles.statIcon}>🏋️</Text>
                  <Text style={styles.statLabel}>BMI</Text>
                  <Text style={styles.statValue}>
                    {bmi !== null ? bmi.toFixed(1) : '--'}
                  </Text>
                  {bmi !== null && (
                    <Text
                      style={[
                        styles.bmiCategory,
                        {color: getBMIColor(bmi)},
                      ]}>
                      {getBMICategory(bmi)}
                    </Text>
                  )}
                </Card>
              </TouchableOpacity>
            </View>
            <View style={styles.statHalf}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.navigate('WaterTracker')}>
                <Card style={styles.waterMiniCard}>
                  <Text style={styles.statIcon}>💧</Text>
                  <Text style={styles.statLabel}>Nước</Text>
                  <Text style={styles.statValue}>{waterMl}ml</Text>
                  <Text style={styles.statSub}>/ {waterGoal}ml</Text>
                  <ProgressBar
                    progress={waterPercent}
                    height={6}
                    style={styles.miniProgress}
                  />
                </Card>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isElder && firstPendingMed && (
          <Card style={styles.elderMedCard}>
            <Text style={styles.elderMedTitle}>
              💊 Đến giờ uống {firstPendingMed.medication_name} rồi ông/bà ơi!
            </Text>
            {firstPendingMed.dosage ? (
              <Text style={styles.elderMedDosage}>{firstPendingMed.dosage}</Text>
            ) : null}
            {/* UX ông bà: 1 thao tác = 1 hành động → chỉ 1 nút lớn. */}
            <TouchableOpacity
              style={styles.elderMedTaken}
              activeOpacity={0.8}
              onPress={() => handleMarkMedication(firstPendingMed.logId, 'taken')}>
              <Text style={styles.elderMedTakenText}>✅ Đã uống rồi</Text>
            </TouchableOpacity>
          </Card>
        )}

        {!isElder && medications.length > 0 && (
          <Card style={styles.medCard}>
            <View style={styles.medHeaderRow}>
              <Text style={styles.sectionTitle}>💊 Thuốc hôm nay</Text>
              {targetUserId && (
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('MedicationManager', {elderId: targetUserId})
                  }>
                  <Text style={styles.medManageLink}>Quản lý</Text>
                </TouchableOpacity>
              )}
            </View>
            {medications.map(med => (
              <TouchableOpacity
                key={`${med.id}-${med.reminder_time}`}
                style={styles.medRow}
                activeOpacity={0.7}
                disabled={!med.logId || med.status !== 'pending'}
                onPress={() =>
                  Alert.alert(med.medication_name, `Giờ uống: ${med.reminder_time}`, [
                    {text: 'Đã uống', onPress: () => handleMarkMedication(med.logId, 'taken')},
                    {text: 'Bỏ qua', style: 'destructive', onPress: () => handleMarkMedication(med.logId, 'skipped')},
                    {text: 'Huỷ', style: 'cancel'},
                  ])
                }>
                <Text style={styles.medStatus}>
                  {med.status === 'taken'
                    ? '✅'
                    : med.status === 'skipped'
                    ? '❌'
                    : '⏳'}
                </Text>
                <Text style={styles.medTime}>{med.reminder_time}</Text>
                <Text style={styles.medName}>{med.medication_name}</Text>
                {med.dosage && (
                  <Text style={styles.medDosage}>{med.dosage}</Text>
                )}
                <Text style={styles.medStatusLabel}>
                  {med.status === 'taken'
                    ? 'Đã uống'
                    : med.status === 'skipped'
                    ? 'Bỏ qua'
                    : 'Chờ'}
                </Text>
              </TouchableOpacity>
            ))}
          </Card>
        )}

        {!isElder && medications.length === 0 && (
          <>
            <EmptyState
              icon="💊"
              title="Chưa có lịch thuốc"
              message="Thêm lịch uống thuốc cho Ông/Bà để theo dõi sức khoẻ tốt hơn"
            />
            {targetUserId && (
              <TouchableOpacity
                style={styles.addMedButton}
                activeOpacity={0.8}
                onPress={() =>
                  navigation.navigate('MedicationManager', {elderId: targetUserId})
                }>
                <Text style={styles.addMedButtonText}>+ Thêm lịch uống thuốc</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function getStepMessage(steps: number, goal: number): string {
  if (goal <= 0) {
    return 'Hãy đặt mục tiêu bước chân nhé! 🚶';
  }
  const pct = steps / goal;
  if (pct >= 1) {
    return 'Tuyệt vời! Bạn đã đạt mục tiêu hôm nay! 🎉';
  }
  if (pct >= 0.8) {
    return 'Còn một chút nữa thôi, cố lên! 🔥';
  }
  if (pct >= 0.5) {
    return 'Bạn sắp đạt mục tiêu rồi, cố lên! 🌟';
  }
  if (pct >= 0.25) {
    return 'Bạn đã đi được một phần tư chặng đường! 💪';
  }
  return 'Đi bộ một chút cho khoẻ nhé! 🚶';
}

function getBMICategory(bmi: number): string {
  if (bmi < 18.5) {
    return 'Gầy';
  }
  if (bmi < 25) {
    return 'Bình thường';
  }
  if (bmi < 30) {
    return 'Thừa cân';
  }
  return 'Béo phì';
}

function getBMIColor(bmi: number): string {
  if (bmi < 18.5) {
    return Colors.warning;
  }
  if (bmi < 25) {
    return Colors.success;
  }
  if (bmi < 30) {
    return Colors.warning;
  }
  return Colors.danger;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  elderTitle: {
    fontSize: 30,
    marginBottom: Spacing.lg,
  },
  memberSelector: {
    marginBottom: Spacing.md,
  },
  memberSelectorContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  memberChipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  memberChipText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  memberChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '600',
  },
  statRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  statHalf: {
    flex: 1,
  },
  bmiCard: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  waterMiniCard: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  statIcon: {
    fontSize: 28,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  statSub: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  bmiCategory: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  miniProgress: {
    width: '80%',
  },
  medCard: {
    marginTop: Spacing.md,
  },
  medHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  medManageLink: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  addMedButton: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  addMedButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  medStatus: {
    fontSize: 16,
  },
  medTime: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  medName: {
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
  },
  medDosage: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  medStatusLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  elderMedCard: {
    marginTop: Spacing.lg,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  elderMedTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  elderMedDosage: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  elderMedButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  elderMedTaken: {
    backgroundColor: Colors.success,
    borderRadius: 16,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    minWidth: 140,
    alignItems: 'center',
  },
  elderMedTakenText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  elderMedRemind: {
    backgroundColor: Colors.border,
    borderRadius: 16,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    minWidth: 140,
    alignItems: 'center',
  },
  elderMedRemindText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});
