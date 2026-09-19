import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useHealthStore} from '../../store/useHealthStore';
import {healthService} from '../../services/healthService';
import {toast} from '../../store/useToastStore';
import Card from '../../components/Card';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';

interface WaterLog {
  time: string;
  amountMl: number;
}

interface DayEntry {
  date: string;
  dayLabel: string;
  intakeMl: number;
}

const QUICK_ADD_AMOUNTS = [
  {ml: 100, label: '+100\nml'},
  {ml: 250, label: '+250\nml'},
  {ml: 500, label: '+500\nml'},
];

const HISTORY_DAYS = 14;
const UNDO_PORTION_ML = 250;
const DAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function WaterTrackerScreen() {
  const user = useAuthStore(s => s.user);
  const {waterMl, waterGoal, addWater} = useHealthStore();
  const isElder = user?.role === 'elder';
  // Bug thật: các style elderXxx bên dưới trước đây hardcode fontSize cố định (thiết kế theo mức
  // x-large), bỏ qua hẳn 3 mức "Cỡ chữ" thật của người dùng (user.font_size) — cùng lỗi đã tìm và
  // sửa ở các màn Ông/Bà khác (ElderGreetingsScreen, ElderHomeScreen...). Co giãn theo đúng tỉ lệ.
  const fontSizeScale = useFontSizeScale();
  const elderFontSizes = {
    title: scaledElderFontSize(30, fontSizeScale, 'headline'),
    waterValue: scaledElderFontSize(36, fontSizeScale, 'headline'),
    waterGoal: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
    encourageMessage: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
    addTitle: scaledElderFontSize(22, fontSizeScale, 'title'),
    quickAddText: scaledElderFontSize(18, fontSizeScale, 'body1'),
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [todayLogs, setTodayLogs] = useState<WaterLog[]>([]);
  const [history, setHistory] = useState<DayEntry[]>([]);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const now = new Date();
      const today = toYMD(now);
      const from = toYMD(new Date(now.getTime() - (HISTORY_DAYS - 1) * 86400000));

      const [res, historyRes] = await Promise.all([
        healthService.getRecord(today),
        healthService.getRecords(from, today),
      ]);
      const record = res.data?.data;
      if (record) {
        useHealthStore.getState().setWaterData(
          record.water_intake_ml,
          record.water_goal_ml,
        );
      }

      // Lịch sử 14 ngày từ server — ngày không có bản ghi hiển thị 0ml.
      const recMap = new Map<string, number>();
      for (const r of historyRes.data?.data?.records ?? []) {
        recMap.set((r.record_date ?? '').slice(0, 10), r.water_intake_ml ?? 0);
      }
      const days: DayEntry[] = [];
      for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const dateStr = toYMD(d);
        days.push({
          date: dateStr,
          dayLabel: i === 0 ? 'H.nay' : DAY_NAMES[d.getDay()],
          intakeMl:
            i === 0
              ? record?.water_intake_ml ?? recMap.get(dateStr) ?? 0
              : recMap.get(dateStr) ?? 0,
        });
      }
      setHistory(days);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải dữ liệu nước'));
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const handleAddWater = useCallback(
    async (ml: number) => {
      // Ghi optimistic (cập nhật giao diện ngay) — lỡ lưu server thất bại thì
      // hoàn tác lại để không hiển thị sai số đã uống thật.
      const prevWaterMl = useHealthStore.getState().waterMl;
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      addWater(ml);
      setTodayLogs(prev => [{time: timeStr, amountMl: ml}, ...prev]);
      try {
        // Ngày LOCAL — phải khớp với ngày đang đọc ở fetchData (toYMD), không dùng UTC.
        const today = toYMD(new Date());
        const total = useHealthStore.getState().waterMl;
        await healthService.upsertRecord(today, {water_intake_ml: total});
        setHistory(prev =>
          prev.map(d => (d.date === today ? {...d, intakeMl: total} : d)),
        );
      } catch (err: unknown) {
        // Lưu thất bại — hoàn tác về trạng thái trước đó, báo cho người dùng biết.
        useHealthStore.getState().setWaterData(prevWaterMl, useHealthStore.getState().waterGoal);
        setTodayLogs(prev => prev.slice(1));
        toast.error(getFriendlyErrorMessage(err, 'Không lưu được lượng nước. Vui lòng thử lại.'));
      }
    },
    [addWater],
  );

  // Hoàn tác cốc vừa uống (lỡ bấm nhầm) — trừ 1 phần nước và lưu lại server.
  const handleUndo = useCallback(async () => {
    const state = useHealthStore.getState();
    const prevWaterMl = state.waterMl;
    const next = Math.max(0, prevWaterMl - UNDO_PORTION_ML);
    let removedLog: WaterLog | undefined;
    state.setWaterData(next, state.waterGoal);
    setTodayLogs(prev => {
      removedLog = prev[0];
      return prev.slice(1);
    });
    try {
      const today = toYMD(new Date());
      await healthService.upsertRecord(today, {water_intake_ml: next});
      setHistory(prev =>
        prev.map(d => (d.date === today ? {...d, intakeMl: next} : d)),
      );
    } catch (err: unknown) {
      // Lưu thất bại — hoàn tác về trạng thái trước đó, báo cho người dùng biết.
      useHealthStore.getState().setWaterData(prevWaterMl, state.waterGoal);
      if (removedLog) {
        const restored = removedLog;
        setTodayLogs(prev => [restored, ...prev]);
      }
      toast.error(getFriendlyErrorMessage(err, 'Không hoàn tác được. Vui lòng thử lại.'));
    }
  }, []);

  if (loading) {
    return <LoadingScreen message="Đang tải dữ liệu nước..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  const waterPercent = waterGoal > 0 ? Math.min(waterMl / waterGoal, 1) : 0;
  const glassFillHeight = Math.min(waterPercent * 100, 100);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isElder && styles.elderScrollContent,
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        <Text style={[styles.title, isElder && {fontSize: elderFontSizes.title, marginBottom: Spacing.lg}]}>
          Uống nước
        </Text>

        <Card style={[styles.glassCard, isElder && styles.elderGlassCard]}>
          <View
            style={[styles.glassContainer, isElder && styles.elderGlassContainer]}>
            <View
              style={[
                styles.glassWater,
                {height: `${glassFillHeight}%`},
              ]}
            />
            <View style={styles.glassContent}>
              <Icon name="water-outline" size={32} color={Colors.primary} style={styles.waterEmoji} />
              <Text style={[styles.waterValue, isElder && {fontSize: elderFontSizes.waterValue}]}>
                {waterMl.toLocaleString('vi-VN')} ml
              </Text>
              <Text style={[styles.waterGoal, isElder && {fontSize: elderFontSizes.waterGoal}]}>
                / {waterGoal.toLocaleString('vi-VN')} ml
              </Text>
              <ProgressBar
                progress={waterPercent}
                height={isElder ? 12 : 8}
                style={styles.waterProgress}
              />
            </View>
          </View>
        </Card>

        <Text style={[styles.encourageMessage, isElder && {fontSize: elderFontSizes.encourageMessage, marginVertical: Spacing.lg}]}>
          {getWaterMessage(waterPercent)}
        </Text>

        <Text style={[styles.addTitle, isElder && {fontSize: elderFontSizes.addTitle}]}>
          Thêm nước:
        </Text>
        <View style={styles.quickAddRow}>
          {QUICK_ADD_AMOUNTS.map(({ml, label}) => (
            <TouchableOpacity
              key={ml}
              style={[
                styles.quickAddButton,
                isElder && styles.elderQuickAddButton,
              ]}
              onPress={() => handleAddWater(ml)}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.quickAddText,
                  isElder && {fontSize: elderFontSizes.quickAddText},
                ]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {waterMl > 0 && (
          <TouchableOpacity
            style={styles.undoButton}
            onPress={handleUndo}
            activeOpacity={0.7}>
            <Text style={styles.undoButtonText}>
              <Icon name="arrow-undo-outline" size={14} color={Colors.danger} /> Hoàn tác cốc nước vừa uống (−{UNDO_PORTION_ML}ml)
            </Text>
          </TouchableOpacity>
        )}

        {!isElder && (
          <Card style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.logTitle}>
                <Icon name="bar-chart-outline" size={16} color={Colors.primary} /> {HISTORY_DAYS} ngày gần đây
              </Text>
              <View style={styles.avgChip}>
                <Text style={styles.avgChipText}>
                  TB{' '}
                  {Math.round(
                    history.reduce((s, d) => s + d.intakeMl, 0) /
                      Math.max(history.length, 1),
                  ).toLocaleString('vi-VN')}{' '}
                  ml/ngày
                </Text>
              </View>
            </View>
            {history.map(day => {
              const pct = waterGoal > 0 ? Math.min(day.intakeMl / waterGoal, 1) : 0;
              const achieved = pct >= 1;
              return (
                <View key={day.date} style={styles.historyRow}>
                  <Text style={styles.historyDayLabel}>{day.dayLabel}</Text>
                  <View style={styles.historyBarContainer}>
                    <View
                      style={[
                        styles.historyBar,
                        {
                          width: `${Math.max(pct * 100, 4)}%`,
                          backgroundColor: achieved ? Colors.success : Colors.info,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.historyAmount}>
                    {day.intakeMl.toLocaleString('vi-VN')}
                  </Text>
                  {achieved && (
                    <Icon name="checkmark-circle" size={12} color={Colors.success} />
                  )}
                </View>
              );
            })}
          </Card>
        )}

        <Card style={styles.logCard}>
          <Text style={styles.logTitle}>
            <Icon name="bar-chart-outline" size={16} color={Colors.primary} /> Hôm nay
          </Text>
          {todayLogs.length === 0 ? (
            <Text style={styles.emptyLog}>
              {// Bug thật: server chỉ lưu 1 tổng water_intake_ml/ngày, không lưu từng lần uống —
              // todayLogs chỉ là state cục bộ, luôn rỗng khi vừa mở lại màn hình dù waterMl (tổng)
              // đã > 0 từ trước (thêm lúc khác trong ngày, hoặc phiên trước). Trước đây luôn hiện
              // "Chưa uống nước hôm nay" trong trường hợp đó — mâu thuẫn trực tiếp với tổng+cốc nước
              // hiển thị ngay phía trên. Đổi thông điệp theo waterMl thực tế thay vì giả định rỗng.
              waterMl > 0
                ? `Đã ghi nhận ${waterMl.toLocaleString('vi-VN')}ml hôm nay — chưa có chi tiết từng lần uống trong phiên này.`
                : 'Chưa uống nước hôm nay. Hãy uống một cốc nước nhé!'}
            </Text>
          ) : (
            todayLogs.map((log, idx) => (
              <ListReveal key={idx} index={idx} style={styles.logRow}>
                <Text style={styles.logTime}>
                  <Icon name="time-outline" size={14} color={Colors.primary} /> {log.time}
                </Text>
                <Text style={styles.logAmount}>+{log.amountMl}ml</Text>
              </ListReveal>
            ))
          )}
        </Card>
        </FadeInView>
      </ScrollView>
    </View>
  );
}

function getWaterMessage(percent: number): string {
  if (percent >= 1) {
    return 'Tuyệt vời! Bạn đã uống đủ nước hôm nay! 💧';
  }
  if (percent >= 0.7) {
    return 'Sắp đạt mục tiêu rồi, cố lên! 💪';
  }
  if (percent >= 0.4) {
    return 'Đã được một nửa, uống thêm nhé! 🌟';
  }
  if (percent > 0) {
    return 'Nhanh tay thêm một cốc nước nào!';
  }
  return 'Bắt đầu uống nước cho một ngày khoẻ mạnh! 💧';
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
  elderScrollContent: {
    padding: Spacing.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
    alignSelf: 'flex-start',
  },
  glassCard: {
    width: '100%',
    alignItems: 'center',
  },
  elderGlassCard: {
    padding: Spacing.lg,
  },
  glassContainer: {
    width: 160,
    height: 200,
    backgroundColor: Colors.border,
    borderRadius: 16,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderWidth: 3,
    borderColor: Colors.primaryLight,
  },
  elderGlassContainer: {
    width: 200,
    height: 250,
    borderBottomLeftRadius: 50,
    borderBottomRightRadius: 50,
  },
  glassWater: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.primary,
    opacity: 0.5,
    borderBottomLeftRadius: 37,
    borderBottomRightRadius: 37,
  },
  glassContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  waterEmoji: {
    marginBottom: Spacing.xs,
  },
  waterValue: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  waterGoal: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  waterProgress: {
    width: '80%',
  },
  encourageMessage: {
    fontSize: 16,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginVertical: Spacing.md,
  },
  addTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    alignSelf: 'flex-start',
  },
  quickAddRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
    width: '100%',
  },
  quickAddButton: {
    flex: 1,
    height: 64,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  elderQuickAddButton: {
    height: 80,
    width: 80,
    borderRadius: 20,
  },
  quickAddText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
    textAlign: 'center',
  },
  undoButton: {
    width: '100%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  undoButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.danger,
  },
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
    marginBottom: Spacing.sm,
  },
  avgChip: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  avgChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  historyDayLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    width: 40,
  },
  historyBarContainer: {
    flex: 1,
    height: 16,
    backgroundColor: Colors.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  historyBar: {
    height: '100%',
    borderRadius: 8,
  },
  historyAmount: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
    width: 52,
    textAlign: 'right',
  },
  logCard: {
    width: '100%',
  },
  logTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  emptyLog: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: Spacing.md,
    fontStyle: 'italic',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  logTime: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  logAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
});
