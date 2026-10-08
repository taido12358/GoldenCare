import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useHealthStore} from '../../store/useHealthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {healthService} from '../../services/healthService';
import {toast} from '../../store/useToastStore';
import {logger} from '../../utils/logger';
import {todayYMD} from '../../utils/dateFormatter';
import type {HealthStackParamList} from '../../navigation/AppNavigator';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import HealthStat from '../../components/HealthStat';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import Avatar from '../../components/Avatar';
import MedicationManagerScreen from './MedicationManagerScreen';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';

interface MedicationSummary {
  id: string;
  logId: string | null;
  medication_name: string;
  dosage: string | null;
  reminder_time: string;
  status: 'taken' | 'skipped' | 'pending' | 'missed';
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
  // Bug thật: các style elderXxx bên dưới trước đây hardcode fontSize cố định (thiết kế theo mức
  // x-large), bỏ qua hẳn 3 mức "Cỡ chữ" thật của người dùng (user.font_size) — cùng lỗi đã tìm và
  // sửa ở WaterTrackerScreen.tsx/StepCounterScreen.tsx. Co giãn theo đúng tỉ lệ.
  const fontSizeScale = useFontSizeScale();
  const elderFontSizes = {
    title: scaledElderFontSize(30, fontSizeScale, 'headline'),
    sosButtonText: scaledElderFontSize(19, fontSizeScale, 'subtitle'),
    medTitle: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
    medDosage: scaledElderFontSize(16, fontSizeScale, 'body1'),
    medTakenText: scaledElderFontSize(18, fontSizeScale, 'body1'),
  };
  const elders = members.filter(m => m.role === 'elder');
  const [selectedElderId, setSelectedElderId] = useState<string | null>(
    elders[0]?.user_id ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [medications, setMedications] = useState<MedicationSummary[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'medication'>('overview');
  // Bug thật: `bmi` trong useHealthStore chỉ được set khi người dùng bấm "Tính" ở BMITDEEScreen —
  // store này không persist, nên mỗi lần mở lại app, bmi reset về null và thẻ BMI ở Tổng quan luôn
  // hiện "--" dù server đã có sẵn weight_kg/height_cm (record vừa fetch bên dưới đã có 2 trường
  // này, chỉ là trước đây bị bỏ qua). Tính tạm BMI từ record làm fallback khi chưa tính trong phiên.
  const [recordBmi, setRecordBmi] = useState<number | null>(null);

  // Danh sách thành viên (elders) có thể nạp SAU khi màn hình này đã mount (gọi song song lúc
  // đăng nhập) — nếu chỉ khởi tạo 1 lần trong useState, selectedElderId sẽ kẹt ở null mãi mãi
  // và không có dữ liệu nào tải được dù server đã có dữ liệu thật.
  useEffect(() => {
    if (!selectedElderId && elders.length > 0) {
      setSelectedElderId(elders[0].user_id);
    }
  }, [elders, selectedElderId]);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const today = todayYMD();   // ngày LOCAL — không dùng UTC (lệch 1 ngày lúc 0h–7h sáng)
      const targetId = isElder ? user?.id : selectedElderId;
      if (!targetId) {
        return;
      }

      const recordRes = await healthService.getRecord(today, targetId);
      const record = recordRes.data?.data;
      if (record) {
        setTodaySteps(record.steps ?? 0);
        setWaterData(record.water_intake_ml ?? 0, record.water_goal_ml ?? 0);
        setRecordBmi(
          record.weight_kg && record.height_cm
            ? record.weight_kg / (record.height_cm / 100) ** 2
            : null,
        );
      }

      // Chỉ Ông/Bà cần thẻ nhắc thuốc ngay trên Tổng quan — Con cháu quản lý thuốc ở tab "Thuốc" riêng.
      if (isElder) {
        const [medRes, logRes] = await Promise.all([
          healthService.getMedications(targetId),
          healthService.getMedicationLogs(targetId, today),
        ]);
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
      }
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải dữ liệu sức khoẻ'));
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

  // Bug thật: TouchableOpacity "Đã uống rồi" (bên dưới) trước đây không hề chặn double-tap — bấm 2
  // lần liên tiếp (rất tự nhiên, nhất là với Ông/Bà thao tác chậm) gửi 2 request gần như đồng thời,
  // gây trừ tồn thuốc 2 lần cho 1 liều thật (xem race fix ở server/src/routes/health.ts). Thêm cờ
  // đang xử lý để chặn tap thứ 2 khi request đầu chưa xong.
  const markingRef = useRef(false);
  const handleMarkMedication = useCallback(
    async (logId: string | null, status: 'taken' | 'skipped') => {
      if (!logId) {
        toast.warning('Lịch uống thuốc hôm nay chưa sẵn sàng.');
        return;
      }
      if (markingRef.current) {return;}
      markingRef.current = true;
      try {
        await healthService.updateMedicationLog(logId, status);
        await fetchData();
      } catch (err: unknown) {
        logger.warn('HealthDashboard: cập nhật log thuốc thất bại', err);
        toast.error(getFriendlyErrorMessage(err, 'Không cập nhật được. Vui lòng thử lại.'));
      } finally {
        markingRef.current = false;
      }
    },
    [fetchData],
  );

  const firstPendingMed = medications.find(m => m.status === 'pending');

  // Gọi thẳng tổng đài cấp cứu 115 (Việt Nam) — chưa có API gửi cảnh báo tới cả gia
  // đình (backend hiện chưa có endpoint broadcast/push thật), nên KHÔNG giả vờ "đã báo
  // cho người thân". Đây là hành động thật, hoạt động ngay cả khi offline.
  const handleSOS = useCallback(() => {
    Alert.alert(
      'Gọi cấp cứu 115?',
      'Cuộc gọi sẽ được thực hiện tới tổng đài cấp cứu y tế quốc gia.',
      [
        {text: 'Huỷ', style: 'cancel'},
        {
          text: 'Gọi ngay',
          style: 'destructive',
          onPress: () => {
            Linking.openURL('tel:115').catch(() =>
              toast.error('Không mở được ứng dụng gọi điện.'),
            );
          },
        },
      ],
    );
  }, []);

  if (loading) {
    return <LoadingScreen message="Đang tải dữ liệu sức khoẻ..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  const stepMessage = getStepMessage(todaySteps, stepGoal);
  const waterPercent = waterGoal > 0 ? waterMl / waterGoal : 0;
  const displayBmi = bmi ?? recordBmi;

  return (
    <View style={styles.container}>
      {!isElder && (
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'overview' && styles.tabBtnActive]}
            activeOpacity={0.8}
            onPress={() => setActiveTab('overview')}>
            <Text
              style={[
                styles.tabBtnText,
                activeTab === 'overview' && styles.tabBtnTextActive,
              ]}>
              Tổng quan
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'medication' && styles.tabBtnActive]}
            activeOpacity={0.8}
            onPress={() => setActiveTab('medication')}>
            <View style={styles.tabBtnContent}>
              <Icon
                name="medkit-outline"
                size={15}
                color={activeTab === 'medication' ? Colors.primaryDark : Colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  activeTab === 'medication' && styles.tabBtnTextActive,
                ]}>
                Thuốc
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {!isElder && activeTab === 'medication' ? (
        <MedicationManagerScreen />
      ) : (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <Text style={[styles.title, isElder && {fontSize: elderFontSizes.title, marginBottom: Spacing.lg}]}>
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

        <FadeInView>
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
        </FadeInView>

        {!isElder && (
          <FadeInView delay={80}>
          <View style={styles.statRow}>
            <View style={styles.statHalf}>
              <Card style={styles.bmiCard} onPress={() => navigation.navigate('BMITDEE')}>
                <Icon name="body-outline" size={28} style={styles.statIcon} />
                <Text style={styles.statLabel}>BMI</Text>
                <Text style={styles.statValue}>
                  {displayBmi !== null ? displayBmi.toFixed(1) : '--'}
                </Text>
                {displayBmi !== null && (
                  <Text
                    style={[
                      styles.bmiCategory,
                      {color: getBMIColor(displayBmi)},
                    ]}>
                    {getBMICategory(displayBmi)}
                  </Text>
                )}
              </Card>
            </View>
            <View style={styles.statHalf}>
              <Card style={styles.waterMiniCard} onPress={() => navigation.navigate('WaterTracker')}>
                <Icon name="water-outline" size={28} style={styles.statIcon} />
                <Text style={styles.statLabel}>Nước</Text>
                <Text style={styles.statValue}>{waterMl}ml</Text>
                <Text style={styles.statSub}>/ {waterGoal}ml</Text>
                <ProgressBar
                  progress={waterPercent}
                  height={6}
                  style={styles.miniProgress}
                />
              </Card>
            </View>
          </View>
          </FadeInView>
        )}

        {isElder && firstPendingMed && (
          <Card style={styles.elderMedCard}>
            <Text style={[styles.elderMedTitle, {fontSize: elderFontSizes.medTitle}]}>
              <Icon name="medkit-outline" size={20} color={Colors.textPrimary} /> Đến giờ uống {firstPendingMed.medication_name} rồi ông/bà ơi!
            </Text>
            {firstPendingMed.dosage ? (
              <Text style={[styles.elderMedDosage, {fontSize: elderFontSizes.medDosage}]}>{firstPendingMed.dosage}</Text>
            ) : null}
            {/* UX ông bà: 1 thao tác = 1 hành động → chỉ 1 nút lớn. */}
            <TouchableOpacity
              style={styles.elderMedTaken}
              activeOpacity={0.8}
              onPress={() => handleMarkMedication(firstPendingMed.logId, 'taken')}>
              <View style={styles.elderMedTakenContent}>
                <Icon name="checkmark-circle" size={18} color={Colors.white} />
                <Text style={[styles.elderMedTakenText, {fontSize: elderFontSizes.medTakenText}]}>Đã uống rồi</Text>
              </View>
            </TouchableOpacity>
          </Card>
        )}

        <FadeInView delay={140}>
          <TouchableOpacity
            style={[styles.sosButton, isElder && styles.sosButtonElder]}
            activeOpacity={0.85}
            onPress={handleSOS}
            accessibilityLabel="Gọi cấp cứu 115"
            accessibilityRole="button">
            <Icon name="alert-circle" size={isElder ? 30 : 22} color={Colors.white} />
            <Text style={[styles.sosButtonText, isElder && {fontSize: elderFontSizes.sosButtonText}]}>
              SOS Khẩn cấp — Gọi 115
            </Text>
          </TouchableOpacity>
        </FadeInView>

      </ScrollView>
      )}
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
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabBtnActive: {
    backgroundColor: Colors.primaryLight,
  },
  tabBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  tabBtnTextActive: {
    color: Colors.primaryDark,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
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
  elderMedTaken: {
    backgroundColor: Colors.success,
    borderRadius: 16,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    minWidth: 140,
    alignItems: 'center',
  },
  elderMedTakenContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  elderMedTakenText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  sosButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.danger,
    borderRadius: 16,
    height: 56,
    marginTop: Spacing.lg,
  },
  sosButtonElder: {
    height: 72,
    borderRadius: 20,
  },
  sosButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: 0.3,
  },
});
