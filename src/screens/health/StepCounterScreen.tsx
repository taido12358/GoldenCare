import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  RefreshControl,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useHealthStore} from '../../store/useHealthStore';
import {healthService} from '../../services/healthService';
import {readTodayStepsFromSensor} from '../../services/stepSensorService';
import {toast} from '../../store/useToastStore';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';

interface DayEntry {
  date: string;
  dayLabel: string;
  steps: number;
}

const HISTORY_DAYS = 14;
const DAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function StepCounterScreen() {
  const user = useAuthStore(s => s.user);
  const {todaySteps, stepGoal, setTodaySteps, setStepGoal} = useHealthStore();
  const isElder = user?.role === 'elder';
  // Bug thật: các style elderXxx bên dưới trước đây hardcode fontSize cố định (thiết kế theo mức
  // x-large), bỏ qua hẳn 3 mức "Cỡ chữ" thật của người dùng (user.font_size) — cùng lỗi đã tìm và
  // sửa ở WaterTrackerScreen.tsx. Co giãn theo đúng tỉ lệ.
  const fontSizeScale = useFontSizeScale();
  const elderFontSizes = {
    sectionTitle: scaledElderFontSize(22, fontSizeScale, 'title'),
    stepValue: scaledElderFontSize(64, fontSizeScale, 'headline'),
    stepUnit: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
    stepGoal: scaledElderFontSize(22, fontSizeScale, 'title'),
    message: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
    statPillValue: scaledElderFontSize(24, fontSizeScale, 'title'),
    statPillLabel: scaledElderFontSize(15, fontSizeScale, 'caption'),
    dayLabel: scaledElderFontSize(18, fontSizeScale, 'body1'),
    daySteps: scaledElderFontSize(18, fontSizeScale, 'body1'),
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [weeklyHistory, setWeeklyHistory] = useState<DayEntry[]>([]);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [newGoal, setNewGoal] = useState('');
  const [newSteps, setNewSteps] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const now = new Date();
      const today = toYMD(now);
      const from = toYMD(new Date(now.getTime() - (HISTORY_DAYS - 1) * 86400000));

      const [recordRes, historyRes, sensorSteps] = await Promise.all([
        healthService.getRecord(today),
        healthService.getRecords(from, today),
        readTodayStepsFromSensor(), // null nếu không có cảm biến/quyền → dùng số server
      ]);

      const record = recordRes.data?.data;
      let steps = record?.steps ?? 0;
      // Cảm biến đếm được nhiều hơn số đang lưu → đồng bộ lên server (giữ max để
      // không ghi đè số nhập tay cao hơn, vd đi bộ lúc không mang điện thoại).
      if (sensorSteps !== null && sensorSteps > steps) {
        steps = sensorSteps;
        healthService.upsertRecord(today, {steps}).catch(() => {});
      }
      // Luôn cập nhật store dù chưa có bản ghi hôm nay (steps đã gộp cảm biến ở trên) —
      // chỉ step_goal mới cần record thật vì lấy trực tiếp từ đó.
      setTodaySteps(steps);
      if (record?.step_goal) {
        setStepGoal(record.step_goal);
      }

      // Lịch sử thật từ server — ngày không có bản ghi hiển thị 0 bước.
      const recMap = new Map<string, number>();
      for (const r of historyRes.data?.data?.records ?? []) {
        recMap.set((r.record_date ?? '').slice(0, 10), r.steps ?? 0);
      }
      const days: DayEntry[] = [];
      for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const dateStr = toYMD(d);
        days.push({
          date: dateStr,
          dayLabel: i === 0 ? 'H.nay' : DAY_NAMES[d.getDay()],
          steps: i === 0 ? steps : recMap.get(dateStr) ?? 0,
        });
      }
      setWeeklyHistory(days);
    } catch (err: unknown) {
      // Bug thật: err instanceof Error luôn đúng với lỗi Axios nên err.message luôn được dùng — đó
      // là chuỗi kỹ thuật tiếng Anh của Axios, không phải thông điệp server thật trả về. Dùng
      // getFriendlyErrorMessage (đã import sẵn, dùng đúng ở chỗ khác trong chính file này).
      setError(getFriendlyErrorMessage(err, 'Không thể tải dữ liệu bước chân'));
    }
  }, [setTodaySteps, setStepGoal]);

  useEffect(() => {
    setLoading(true);
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  if (loading) {
    return <LoadingScreen message="Đang tải dữ liệu bước chân..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  const stepPercent = stepGoal > 0 ? Math.min(todaySteps / stepGoal, 1) : 0;
  const message = getStepMessage(stepPercent);
  const progressColor =
    stepPercent >= 1
      ? Colors.success
      : stepPercent >= 0.8
      ? Colors.secondary
      : stepPercent >= 0.5
      ? Colors.warning
      : Colors.info;

  // Ông bà chỉ xem 3 ngày gần nhất cho gọn; con cháu xem đủ 14 ngày.
  const displayDays = isElder ? weeklyHistory.slice(-3) : weeklyHistory;
  const avgSteps = weeklyHistory.length > 0
    ? Math.round(weeklyHistory.reduce((s, d) => s + d.steps, 0) / weeklyHistory.length)
    : 0;
  const daysReached = weeklyHistory.filter(d => d.steps > 0 && d.steps >= stepGoal).length;

  // Ước tính đơn giản từ số bước (chưa có cảm biến đo trực tiếp calo/khoảng cách/thời gian) —
  // hệ số phổ biến cho ước tính đi bộ: ~40 kcal & ~0.7km mỗi 1.000 bước, nhịp ~100 bước/phút.
  const estimatedKcal = Math.round(todaySteps * 0.04);
  const estimatedKm = (todaySteps * 0.0007).toFixed(1);
  const estimatedMinutes = Math.round(todaySteps / 100);

  const handleSave = async () => {
    const goalNum = parseInt(newGoal, 10);
    const stepsNum = parseInt(newSteps, 10);
    if (!goalNum || goalNum <= 0) {return;}

    setSaving(true);
    try {
      // Lưu lên server để lịch sử/biểu đồ và các thiết bị khác cùng thấy.
      // Ngày LOCAL (toYMD) — phải khớp với ngày đang đọc ở fetchData, không dùng UTC.
      await healthService.upsertRecord(toYMD(new Date()), {
        steps: Number.isFinite(stepsNum) && stepsNum >= 0 ? stepsNum : todaySteps,
        step_goal: goalNum,
      });
      setStepGoal(goalNum);
      if (Number.isFinite(stepsNum) && stepsNum >= 0) {
        setTodaySteps(stepsNum);
      }
      setGoalModalVisible(false);
      setNewGoal('');
      setNewSteps('');
      await fetchData();
    } catch (err: unknown) {
      // Giữ modal mở để người dùng thử lại
      toast.error(getFriendlyErrorMessage(err, 'Không lưu được bước chân/mục tiêu. Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        <Text style={[styles.sectionTitle, isElder && {fontSize: elderFontSizes.sectionTitle, marginBottom: Spacing.lg}]}>
          HÔM NAY
        </Text>

        <View style={styles.circleContainer}>
          <View
            style={[
              styles.circle,
              isElder && styles.elderCircle,
              {borderColor: progressColor},
            ]}>
            <View
              style={[
                styles.circleFill,
                {
                  width: isElder ? 200 : 160,
                  height: isElder ? 200 : 160,
                  borderRadius: isElder ? 100 : 80,
                  borderWidth: isElder ? 12 : 8,
                  borderColor: progressColor,
                },
              ]}
            />
            <View style={styles.circleContent}>
              <Text style={[styles.stepValue, isElder && {fontSize: elderFontSizes.stepValue}]}>
                {todaySteps.toLocaleString('vi-VN')}
              </Text>
              <Text style={[styles.stepUnit, isElder && {fontSize: elderFontSizes.stepUnit}]}>
                bước chân
              </Text>
              {stepGoal > 0 && (
                <Text style={[styles.stepGoal, isElder && {fontSize: elderFontSizes.stepGoal}]}>
                  / {stepGoal.toLocaleString('vi-VN')}
                </Text>
              )}
            </View>
          </View>
        </View>

        <Text style={[styles.message, isElder && {fontSize: elderFontSizes.message, marginBottom: Spacing.xl}]}>
          {message}
        </Text>

        {/* Ước tính từ số bước — app chưa đo trực tiếp calo/quãng đường/thời gian vận động. */}
        <View style={styles.statRow}>
          <View style={styles.statPill}>
            <Text style={[styles.statPillValue, isElder && {fontSize: elderFontSizes.statPillValue}]}>{estimatedKcal}</Text>
            <Text style={[styles.statPillLabel, isElder && {fontSize: elderFontSizes.statPillLabel}]}>kcal</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={[styles.statPillValue, isElder && {fontSize: elderFontSizes.statPillValue}]}>{estimatedKm}</Text>
            <Text style={[styles.statPillLabel, isElder && {fontSize: elderFontSizes.statPillLabel}]}>km</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={[styles.statPillValue, isElder && {fontSize: elderFontSizes.statPillValue}]}>{estimatedMinutes}</Text>
            <Text style={[styles.statPillLabel, isElder && {fontSize: elderFontSizes.statPillLabel}]}>phút</Text>
          </View>
        </View>

        <Card style={styles.historyCard}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>
              <Icon name="bar-chart-outline" size={16} color={Colors.primary} />{' '}
              {isElder ? '3 ngày qua' : `${HISTORY_DAYS} ngày qua`}
            </Text>
            {!isElder && (
              <View style={styles.statChips}>
                <View style={styles.statChip}>
                  <Text style={styles.statChipText}>TB {avgSteps.toLocaleString('vi-VN')}</Text>
                </View>
                <View style={[styles.statChip, styles.statChipGood]}>
                  <Text style={styles.statChipText}>
                    <Icon name="flame-outline" size={12} color={Colors.primary} />{' '}
                    {daysReached}/{HISTORY_DAYS} đạt
                  </Text>
                </View>
              </View>
            )}
          </View>
          {displayDays.map(day => {
            const dayPct =
              stepGoal > 0 ? Math.min(day.steps / stepGoal, 1) : 0;
            const achieved = dayPct >= 1;
            return (
              <View key={day.date} style={styles.dayRow}>
                <Text style={[styles.dayLabel, isElder && styles.elderDayLabel, isElder && {fontSize: elderFontSizes.dayLabel}]}>
                  {day.dayLabel}
                </Text>
                <View style={styles.dayBarContainer}>
                  <View
                    style={[
                      styles.dayBar,
                      {
                        width: `${Math.max(dayPct * 100, 5)}%`,
                        backgroundColor: achieved
                          ? Colors.success
                          : Colors.primary,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.daySteps, isElder && styles.elderDaySteps, isElder && {fontSize: elderFontSizes.daySteps}]}>
                  {day.steps.toLocaleString('vi-VN')}
                </Text>
                {achieved && (
                  <Icon name="checkmark-circle" size={14} color={Colors.success} />
                )}
              </View>
            );
          })}
        </Card>

        <TouchableOpacity
          style={styles.goalButton}
          onPress={() => {
            setNewGoal(String(stepGoal));
            setNewSteps(String(todaySteps));
            setGoalModalVisible(true);
          }}
          activeOpacity={0.8}>
          <Text style={styles.goalButtonText}>CẬP NHẬT BƯỚC CHÂN & MỤC TIÊU</Text>
        </TouchableOpacity>
        </FadeInView>
      </ScrollView>

      <Modal
        visible={goalModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cập nhật bước chân</Text>
            <Text style={styles.modalSubtitle}>Số bước đi hôm nay</Text>
            <TextInput
              style={styles.modalInput}
              value={newSteps}
              onChangeText={setNewSteps}
              keyboardType="number-pad"
              placeholder="Ví dụ: 3500"
              placeholderTextColor={Colors.textLight}
              selectTextOnFocus
            />
            <Text style={styles.modalSubtitle}>Mục tiêu mỗi ngày</Text>
            <TextInput
              style={styles.modalInput}
              value={newGoal}
              onChangeText={setNewGoal}
              keyboardType="number-pad"
              placeholder="Ví dụ: 5000"
              placeholderTextColor={Colors.textLight}
              selectTextOnFocus
            />
            <View style={styles.modalButtons}>
              <Button
                title="HUỶ"
                variant="ghost"
                onPress={() => setGoalModalVisible(false)}
                style={styles.modalButton}
              />
              <Button
                title="LƯU"
                variant="primary"
                onPress={handleSave}
                loading={saving}
                disabled={saving || !newGoal || parseInt(newGoal, 10) <= 0}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Cùng bộ thông điệp với HealthDashboardScreen.tsx (dùng chung cho cả 2 vai) — trước đây màn
// này gọi cứng "Ông" dù StepCounter cũng được Con cháu dùng để xem bước chân của chính mình
// (HealthTab không bị chặn theo role, xem AppNavigator.tsx), làm sai ngữ cảnh cho Con cháu.
function getStepMessage(percent: number): string {
  if (percent >= 1) {
    return 'Tuyệt vời! Bạn đã đạt mục tiêu hôm nay! 🎉';
  }
  if (percent >= 0.8) {
    return 'Còn một chút nữa thôi, cố lên! 🔥';
  }
  if (percent >= 0.5) {
    return 'Bạn sắp đạt mục tiêu rồi, cố lên! 🌟';
  }
  if (percent >= 0.25) {
    return 'Bạn đã đi được một phần tư chặng đường! 💪';
  }
  return 'Đi bộ một chút cho khoẻ nhé! 🚶';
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
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 2,
    marginBottom: Spacing.md,
  },
  circleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  circle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 8,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  elderCircle: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 12,
  },
  circleFill: {
    position: 'absolute',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  circleContent: {
    alignItems: 'center',
  },
  stepValue: {
    fontSize: 48,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  stepUnit: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  stepGoal: {
    fontSize: 16,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  message: {
    fontSize: 16,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  statRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  statPill: {alignItems: 'center'},
  statPillValue: {fontSize: 18, fontWeight: '700', color: Colors.textPrimary},
  statPillLabel: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},
  historyCard: {
    width: '100%',
    marginBottom: Spacing.lg,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  statChips: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  statChip: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  statChipGood: {
    backgroundColor: Colors.primaryLight,
  },
  statChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  dayLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    width: 36,
  },
  elderDayLabel: {
    width: 48,
  },
  dayBarContainer: {
    flex: 1,
    height: 20,
    backgroundColor: Colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  dayBar: {
    height: '100%',
    borderRadius: 10,
  },
  daySteps: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    width: 60,
    textAlign: 'right',
  },
  elderDaySteps: {
    width: 72,
  },
  goalButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  goalButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlayDark,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  modalContent: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: Spacing.lg,
    width: '100%',
    maxWidth: 340,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  modalSubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Spacing.md,
    fontSize: 18,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
    marginBottom: Spacing.lg,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  modalButton: {
    flex: 1,
  },
});
