import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useHealthStore} from '../../store/useHealthStore';
import {healthService, BMITDEEResult, HealthRecord} from '../../services/healthService';
import {authService} from '../../services/authService';
import {calcAge} from '../../utils/age';
import Card from '../../components/Card';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';

const TREND_DAYS = 90;

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

const ACTIVITY_OPTIONS: {value: ActivityLevel; label: string}[] = [
  {value: 'sedentary', label: 'Ít vận động'},
  {value: 'light', label: 'Nhẹ nhàng'},
  {value: 'moderate', label: 'Vừa phải'},
  {value: 'active', label: 'Năng động'},
];

type Gender = 'male' | 'female';

// Chỉ dùng để chọn đúng công thức Harris-Benedict tính TDEE (nam/nữ chênh lệch vài trăm kcal/ngày)
// — không lưu vào hồ sơ. Trước đây server luôn dùng công thức nam cho MỌI người vì app không có
// trường giới tính ở đâu cả, khiến TDEE sai có hệ thống với người dùng nữ.
const GENDER_OPTIONS: {value: Gender; label: string}[] = [
  {value: 'male', label: 'Nam'},
  {value: 'female', label: 'Nữ'},
];

export default function BMITDEEScreen() {
  const user = useAuthStore(s => s.user);
  const setUser = useAuthStore(s => s.setUser);
  const {weightKg, heightCm, setBodyMetrics, setBMITDEE} = useHealthStore();
  const isElder = user?.role === 'elder';
  // Bug thật: các style elderXxx bên dưới trước đây hardcode fontSize cố định (thiết kế theo mức
  // x-large), bỏ qua hẳn 3 mức "Cỡ chữ" thật của người dùng (user.font_size) — cùng lỗi đã tìm và
  // sửa ở WaterTrackerScreen.tsx/StepCounterScreen.tsx/HealthDashboardScreen.tsx. Co giãn đúng tỉ lệ.
  const fontSizeScale = useFontSizeScale();
  const elderFontSizes = {
    title: scaledElderFontSize(30, fontSizeScale, 'headline'),
    input: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
    ageHint: scaledElderFontSize(18, fontSizeScale, 'body1'),
    radioLabel: scaledElderFontSize(20, fontSizeScale, 'subtitle'),
  };

  const [weight, setWeight] = useState(weightKg?.toString() ?? '');
  const [height, setHeight] = useState(heightCm?.toString() ?? '');
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '');
  const [activityLevel, setActivityLevel] =
    useState<ActivityLevel>('light');
  const [gender, setGender] = useState<Gender | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [result, setResult] = useState<BMITDEEResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HealthRecord[]>([]);

  // Tuổi tự tính từ ngày sinh (không nhập tay như trước).
  const age = birthDate ? calcAge(birthDate) : null;

  const loadHistory = useCallback(() => {
    const now = new Date();
    healthService
      .getRecords(toYMD(new Date(now.getTime() - (TREND_DAYS - 1) * 86400000)), toYMD(now))
      .then(res => setHistory(res.data?.data?.records ?? []))
      .catch(() => undefined);
  }, []);

  // Gợi ý cân nặng/chiều cao từ bản ghi gần nhất + tải xu hướng 90 ngày.
  useEffect(() => {
    loadHistory();
    healthService
      .getRecord(toYMD(new Date()))
      .then(res => {
        const r = res.data?.data;
        if (r?.weight_kg) {setWeight(prev => prev || String(r.weight_kg));}
        if (r?.height_cm) {setHeight(prev => prev || String(r.height_cm));}
      })
      .catch(() => undefined);
  }, [loadHistory]);

  // Điểm dữ liệu cân nặng cho biểu đồ xu hướng (chỉ ngày có ghi cân nặng).
  const weightPoints = useMemo(
    () =>
      history
        .filter(r => r.weight_kg != null)
        .map(r => ({
          label: (r.record_date ?? '').slice(5, 10),
          value: Number(r.weight_kg),
        })),
    [history],
  );
  const weightDelta =
    weightPoints.length >= 2
      ? +(weightPoints[weightPoints.length - 1].value - weightPoints[0].value).toFixed(1)
      : 0;

  const handleCalculate = useCallback(async () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);

    if (!w || !h || age === null) {
      setError('Vui lòng nhập cân nặng, chiều cao và ngày sinh hợp lệ');
      return;
    }
    if (!gender) {
      setError('Vui lòng chọn giới tính để tính TDEE chính xác');
      return;
    }

    setCalculating(true);
    setError(null);

    try {
      const res = await healthService.calculateBMI({
        weight_kg: w,
        height_cm: h,
        age,
        activity_level: activityLevel,
        gender,
      });

      const data = res.data?.data;
      if (data) {
        setResult(data);
        setBodyMetrics(w, h);
        setBMITDEE(data.bmi, data.tdee_kcal);

        // Ngày LOCAL (không dùng UTC) — khớp với ngày các màn khác đọc/ghi.
        const today = toYMD(new Date());
        await healthService.upsertRecord(today, {weight_kg: w, height_cm: h});
        loadHistory();

        // Lưu ngày sinh vào hồ sơ để lần sau tự điền + màn khác dùng chung.
        if (user && birthDate && birthDate !== user.birth_date) {
          try {
            const pr = await authService.updateProfile({
              name: user.name ?? '',
              role: (user.role ?? 'grandchild') as 'grandchild' | 'elder',
              font_size: user.font_size,
              birth_date: birthDate,
            });
            setUser(pr.data.data.user);
          } catch {
            /* lưu hồ sơ lỗi — vẫn hiển thị kết quả, không chặn người dùng */
          }
        }
      }
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tính BMI'));
    } finally {
      setCalculating(false);
    }
  }, [weight, height, age, birthDate, activityLevel, gender, user, setUser, setBodyMetrics, setBMITDEE, loadHistory]);

  const bmiCategoryColor = result
    ? getBMIColor(result.bmi_category)
    : Colors.textSecondary;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, isElder && styles.elderScrollContent]}
        keyboardShouldPersistTaps="handled">
        <FadeInView>
        <Text style={[styles.title, isElder && {fontSize: elderFontSizes.title, marginBottom: Spacing.lg}]}>
          BMI & TDEE
        </Text>

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Card style={styles.formCard}>
          <Text style={styles.sectionTitle}>Nhập thông tin</Text>

          <Text style={styles.inputLabel}>Cân nặng (kg)</Text>
          <TextInput
            style={[styles.input, isElder && styles.elderInput, isElder && {fontSize: elderFontSizes.input}]}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            placeholder="Ví dụ: 65.5"
            placeholderTextColor={Colors.textLight}
          />

          <Text style={styles.inputLabel}>Chiều cao (cm)</Text>
          <TextInput
            style={[styles.input, isElder && styles.elderInput, isElder && {fontSize: elderFontSizes.input}]}
            value={height}
            onChangeText={setHeight}
            keyboardType="decimal-pad"
            placeholder="Ví dụ: 168"
            placeholderTextColor={Colors.textLight}
          />

          <Text style={styles.inputLabel}>Ngày sinh (YYYY-MM-DD)</Text>
          <TextInput
            style={[styles.input, isElder && styles.elderInput, isElder && {fontSize: elderFontSizes.input}]}
            value={birthDate ?? ''}
            onChangeText={setBirthDate}
            placeholder="Ví dụ: 1955-03-20"
            placeholderTextColor={Colors.textLight}
            autoCapitalize="none"
          />
          {age !== null && (
            <Text style={[styles.ageHint, isElder && {fontSize: elderFontSizes.ageHint}]}>{age} tuổi</Text>
          )}

          <Text style={styles.inputLabel}>Giới tính (chỉ để tính TDEE)</Text>
          {GENDER_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={styles.radioRow}
              onPress={() => setGender(option.value)}
              activeOpacity={0.7}>
              <View
                style={[
                  styles.radio,
                  gender === option.value && styles.radioSelected,
                ]}>
                {gender === option.value && <View style={styles.radioInner} />}
              </View>
              <Text
                style={[
                  styles.radioLabel,
                  isElder && {fontSize: elderFontSizes.radioLabel},
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.inputLabel}>Mức vận động</Text>
          {ACTIVITY_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={styles.radioRow}
              onPress={() => setActivityLevel(option.value)}
              activeOpacity={0.7}>
              <View
                style={[
                  styles.radio,
                  activityLevel === option.value && styles.radioSelected,
                ]}>
                {activityLevel === option.value && (
                  <View style={styles.radioInner} />
                )}
              </View>
              <Text
                style={[
                  styles.radioLabel,
                  isElder && {fontSize: elderFontSizes.radioLabel},
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </Card>

        <Button
          title="TÍNH BMI & TDEE"
          variant="primary"
          onPress={handleCalculate}
          loading={calculating}
          disabled={
            calculating || !weight || !height || age === null
          }
          style={styles.calculateButton}
        />

        {result && (
          <Card style={styles.resultCard}>
            <Text style={styles.resultTitle}>Kết quả</Text>

            <View style={styles.resultRow}>
              <View style={styles.resultItem}>
                <Text style={styles.resultLabel}>BMI</Text>
                <Text
                  style={[
                    styles.resultValue,
                    {color: bmiCategoryColor},
                  ]}>
                  {result.bmi.toFixed(1)}
                </Text>
                <Text
                  style={[
                    styles.resultCategory,
                    {color: bmiCategoryColor},
                  ]}>
                  {result.bmi_category} 😊
                </Text>
              </View>
              <View style={styles.resultItem}>
                <Text style={styles.resultLabel}>TDEE</Text>
                <Text style={styles.resultValue}>
                  {result.tdee_kcal.toLocaleString('vi-VN')}
                </Text>
                <Text style={styles.resultCategory}>kcal/ngày</Text>
              </View>
            </View>

            <View style={styles.friendlyMessage}>
              <Text style={styles.friendlyText}>
                {result.friendly_message}
              </Text>
            </View>
          </Card>
        )}

        {result && (
          <Card style={styles.nutritionCard}>
            <View style={styles.sectionTitleRow}>
              <Icon name="nutrition-outline" size={17} />
              <Text style={styles.sectionTitle}>Gợi ý dinh dưỡng</Text>
            </View>
            <View style={styles.nutritionItem}>
              <Icon name="leaf-outline" size={20} style={styles.nutritionIcon} />
              <Text style={styles.nutritionText}>
                Rau xanh: ~300g/ngày
              </Text>
            </View>
            <View style={styles.nutritionItem}>
              <Icon name="restaurant-outline" size={20} style={styles.nutritionIcon} />
              <Text style={styles.nutritionText}>
                Protein: ~{Math.round(result.tdee_kcal * 0.15 / 4)}g/ngày
              </Text>
            </View>
            <View style={styles.nutritionItem}>
              <Icon name="nutrition-outline" size={20} style={styles.nutritionIcon} />
              <Text style={styles.nutritionText}>
                Tinh bột: ~{Math.round(result.tdee_kcal * 0.55 / 4)}g/ngày
              </Text>
            </View>
            <View style={styles.nutritionItem}>
              <Icon name="water-outline" size={20} style={styles.nutritionIcon} />
              <Text style={styles.nutritionText}>
                Nước: ~2.000ml/ngày
              </Text>
            </View>
          </Card>
        )}

        {result && (
          <Card style={styles.scaleCard}>
            <Text style={styles.sectionTitle}>Thang đo BMI tiêu chuẩn</Text>
            <View style={styles.scaleBar}>
              <View style={[styles.scaleSegment, {backgroundColor: Colors.info}]} />
              <View style={[styles.scaleSegment, {backgroundColor: Colors.success}]} />
              <View style={[styles.scaleSegment, {backgroundColor: Colors.warning}]} />
              <View style={[styles.scaleSegment, {backgroundColor: Colors.danger}]} />
            </View>
            <View style={styles.scaleLabels}>
              <Text style={styles.scaleLabel}>Thiếu</Text>
              <Text style={styles.scaleLabel}>Bình thường</Text>
              <Text style={styles.scaleLabel}>Thừa cân</Text>
              <Text style={styles.scaleLabel}>Béo phì</Text>
            </View>
          </Card>
        )}

        {/* Xu hướng cân nặng 90 ngày — chỉ hiện khi có từ 2 lần ghi */}
        {weightPoints.length >= 2 && (
          <Card style={styles.trendCard}>
            <View style={styles.trendHeader}>
              <View>
                <View style={styles.sectionTitleRow}>
                  <Icon name="trending-down-outline" size={17} />
                  <Text style={styles.sectionTitle}>Xu hướng cân nặng</Text>
                </View>
                <Text style={styles.trendSub}>
                  {weightPoints.length} lần ghi · {TREND_DAYS} ngày
                </Text>
              </View>
              {weightDelta !== 0 && (
                <View
                  style={[
                    styles.trendChip,
                    {backgroundColor: weightDelta < 0 ? Colors.successLight : Colors.dangerLight},
                  ]}>
                  <Text
                    style={[
                      styles.trendChipText,
                      {color: weightDelta < 0 ? Colors.success : Colors.danger},
                    ]}>
                    {weightDelta > 0 ? '▲ Tăng' : '▼ Giảm'} {Math.abs(weightDelta)} kg
                  </Text>
                </View>
              )}
            </View>
            <WeightTrendChart points={weightPoints} />
            <View style={styles.trendRange}>
              <Text style={styles.trendRangeText}>{weightPoints[0].label}</Text>
              <Text style={styles.trendRangeText}>
                {weightPoints[weightPoints.length - 1].label} ·{' '}
                {weightPoints[weightPoints.length - 1].value}kg
              </Text>
            </View>
          </Card>
        )}
        </FadeInView>
      </ScrollView>
    </View>
  );
}

interface TrendPoint {
  label: string;
  value: number;
}

/** Biểu đồ cột đơn giản cho xu hướng cân nặng — chuẩn hoá theo min/max để thấy rõ thay đổi nhỏ. */
function WeightTrendChart({points}: {points: TrendPoint[]}) {
  const values = points.map(p => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return (
    <View style={styles.chartRow}>
      {points.map((p, idx) => {
        const ratio = 0.25 + ((p.value - min) / range) * 0.75;
        const isLast = idx === points.length - 1;
        return (
          <View key={`${p.label}-${idx}`} style={styles.chartBarSlot}>
            <Text style={styles.chartBarValue} numberOfLines={1}>
              {isLast ? p.value : ''}
            </Text>
            <View
              style={[
                styles.chartBar,
                {
                  height: `${ratio * 100}%`,
                  backgroundColor: isLast ? Colors.primary : Colors.primaryLight,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

function getBMIColor(category: string): string {
  switch (category) {
    case 'Bình thường':
      return Colors.success;
    case 'Gầy':
    case 'Thừa cân':
      return Colors.warning;
    case 'Béo phì':
      return Colors.danger;
    default:
      return Colors.textSecondary;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scaleCard: {
    marginTop: Spacing.md,
  },
  scaleBar: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: Spacing.sm,
  },
  scaleSegment: {
    flex: 1,
  },
  scaleLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  scaleLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  trendCard: {
    marginTop: Spacing.md,
  },
  trendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  trendSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  trendChip: {
    borderRadius: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  trendChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 120,
    gap: 3,
    marginTop: Spacing.sm,
  },
  chartBarSlot: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  chartBarValue: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  chartBar: {
    width: '100%',
    borderRadius: 3,
    minHeight: 4,
  },
  trendRange: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  trendRangeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  elderScrollContent: {
    padding: Spacing.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  errorBanner: {
    backgroundColor: Colors.danger,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  formCard: {
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.md,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.md,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Spacing.md,
    fontSize: 16,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  elderInput: {
    padding: Spacing.lg,
    borderRadius: 16,
  },
  ageHint: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: Spacing.xs,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  radioSelected: {
    borderColor: Colors.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  radioLabel: {
    fontSize: 15,
    color: Colors.textPrimary,
  },
  calculateButton: {
    marginBottom: Spacing.md,
  },
  resultCard: {
    marginBottom: Spacing.md,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.md,
  },
  resultItem: {
    alignItems: 'center',
  },
  resultLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  resultValue: {
    fontSize: 32,
    fontWeight: '700',
  },
  resultCategory: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  friendlyMessage: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: Spacing.md,
  },
  friendlyText: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 22,
    textAlign: 'center',
  },
  nutritionCard: {
    marginBottom: Spacing.md,
  },
  nutritionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  nutritionIcon: {
    marginRight: Spacing.sm,
  },
  nutritionText: {
    fontSize: 15,
    color: Colors.textPrimary,
  },
});
