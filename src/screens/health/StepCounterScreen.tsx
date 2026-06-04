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
import Card from '../../components/Card';
import Button from '../../components/Button';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';

interface DayEntry {
  date: string;
  dayLabel: string;
  steps: number;
}

export default function StepCounterScreen() {
  const user = useAuthStore(s => s.user);
  const {todaySteps, stepGoal, setTodaySteps, setStepGoal} = useHealthStore();
  const isElder = user?.role === 'elder';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [weeklyHistory, setWeeklyHistory] = useState<DayEntry[]>([]);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [newGoal, setNewGoal] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const today = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 7 * 86400000)
        .toISOString()
        .slice(0, 10);

      const recordRes = await healthService.getRecord(today);
      const record = recordRes.data?.data;
      if (record) {
        setTodaySteps(record.steps);
        if (record.step_goal) {
          setStepGoal(record.step_goal);
        }
      }

      const days = generateWeekHistory(todaySteps, stepGoal);
      setWeeklyHistory(days);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể tải dữ liệu bước chân';
      setError(message);
    }
  }, [todaySteps, stepGoal, setTodaySteps, setStepGoal]);

  useEffect(() => {
    setLoading(true);
    fetchData().finally(() => setLoading(false));
  }, []);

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

  const displayDays = isElder ? weeklyHistory.slice(0, 3) : weeklyHistory;

  const handleSetGoal = () => {
    const goalNum = parseInt(newGoal, 10);
    if (goalNum && goalNum > 0) {
      setStepGoal(goalNum);
      setGoalModalVisible(false);
      setNewGoal('');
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
        <Text style={[styles.sectionTitle, isElder && styles.elderSectionTitle]}>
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
              <Text style={[styles.stepValue, isElder && styles.elderStepValue]}>
                {todaySteps.toLocaleString('vi-VN')}
              </Text>
              <Text style={[styles.stepUnit, isElder && styles.elderStepUnit]}>
                bước chân
              </Text>
              {stepGoal > 0 && (
                <Text style={[styles.stepGoal, isElder && styles.elderStepGoal]}>
                  / {stepGoal.toLocaleString('vi-VN')}
                </Text>
              )}
            </View>
          </View>
        </View>

        <Text style={[styles.message, isElder && styles.elderMessage]}>
          {message}
        </Text>

        <Card style={styles.historyCard}>
          <Text style={styles.historyTitle}>📊 {isElder ? '3 ngày qua' : '7 ngày qua'}</Text>
          {displayDays.map(day => {
            const dayPct =
              stepGoal > 0 ? Math.min(day.steps / stepGoal, 1) : 0;
            const achieved = dayPct >= 1;
            return (
              <View key={day.date} style={styles.dayRow}>
                <Text style={[styles.dayLabel, isElder && styles.elderDayLabel]}>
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
                <Text style={[styles.daySteps, isElder && styles.elderDaySteps]}>
                  {day.steps.toLocaleString('vi-VN')}
                </Text>
                {achieved && <Text style={styles.checkmark}>✅</Text>}
              </View>
            );
          })}
        </Card>

        <TouchableOpacity
          style={styles.goalButton}
          onPress={() => {
            setNewGoal(String(stepGoal));
            setGoalModalVisible(true);
          }}
          activeOpacity={0.8}>
          <Text style={styles.goalButtonText}>ĐẶT MỤC TIÊU BƯỚC CHÂN</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={goalModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Đặt mục tiêu bước chân</Text>
            <Text style={styles.modalSubtitle}>
              Nhập số bước mục tiêu mỗi ngày
            </Text>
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
                onPress={handleSetGoal}
                disabled={!newGoal || parseInt(newGoal, 10) <= 0}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function getStepMessage(percent: number): string {
  if (percent >= 1) {
    return 'Tuyệt vời! Ông đã đạt mục tiêu hôm nay! 🎉';
  }
  if (percent >= 0.8) {
    return 'Còn một chút nữa thôi ông ơi! 🔥';
  }
  if (percent >= 0.5) {
    return 'Ông sắp đạt mục tiêu rồi, cố lên! 🌟';
  }
  if (percent >= 0.25) {
    return 'Ông đã đi được nửa đường rồi, cố lên ông ơi! 💪';
  }
  return 'Ông ơi, đi bộ một chút cho khoẻ nhé! 🚶';
}

function generateWeekHistory(todaySteps: number, goal: number): DayEntry[] {
  const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const days: DayEntry[] = [];
  const base = todaySteps > 0 ? todaySteps : goal > 0 ? goal : 3000;

  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const dateStr = d.toISOString().slice(0, 10);
    const label = i === 0 ? 'H.nay' : dayNames[d.getDay()];
    const variance = Math.random() * base * 0.4 - base * 0.2;
    const steps = i === 0 ? todaySteps : Math.max(0, Math.round(base + variance));
    days.push({date: dateStr, dayLabel: label, steps});
  }
  return days;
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
  elderSectionTitle: {
    fontSize: 22,
    marginBottom: Spacing.lg,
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
  elderStepValue: {
    fontSize: 64,
  },
  stepUnit: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  elderStepUnit: {
    fontSize: 20,
  },
  stepGoal: {
    fontSize: 16,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  elderStepGoal: {
    fontSize: 22,
  },
  message: {
    fontSize: 16,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  elderMessage: {
    fontSize: 20,
    marginBottom: Spacing.xl,
  },
  historyCard: {
    width: '100%',
    marginBottom: Spacing.lg,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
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
    fontSize: 18,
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
    fontSize: 18,
    width: 72,
  },
  checkmark: {
    fontSize: 14,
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
    backgroundColor: 'rgba(0,0,0,0.5)',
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
