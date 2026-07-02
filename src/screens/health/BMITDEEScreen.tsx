import React, {useCallback, useState} from 'react';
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
import {healthService, BMITDEEResult} from '../../services/healthService';
import {authService} from '../../services/authService';
import {calcAge} from '../../utils/age';
import Card from '../../components/Card';
import Button from '../../components/Button';

type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

const ACTIVITY_OPTIONS: {value: ActivityLevel; label: string}[] = [
  {value: 'sedentary', label: 'Ít vận động'},
  {value: 'light', label: 'Nhẹ nhàng'},
  {value: 'moderate', label: 'Vừa phải'},
  {value: 'active', label: 'Năng động'},
];

export default function BMITDEEScreen() {
  const user = useAuthStore(s => s.user);
  const setUser = useAuthStore(s => s.setUser);
  const {weightKg, heightCm, setBodyMetrics, setBMITDEE} = useHealthStore();
  const isElder = user?.role === 'elder';

  const [weight, setWeight] = useState(weightKg?.toString() ?? '');
  const [height, setHeight] = useState(heightCm?.toString() ?? '');
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '');
  const [activityLevel, setActivityLevel] =
    useState<ActivityLevel>('light');
  const [calculating, setCalculating] = useState(false);
  const [result, setResult] = useState<BMITDEEResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tuổi tự tính từ ngày sinh (không nhập tay như trước).
  const age = birthDate ? calcAge(birthDate) : null;

  const handleCalculate = useCallback(async () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);

    if (!w || !h || age === null) {
      setError('Vui lòng nhập cân nặng, chiều cao và ngày sinh hợp lệ');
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
      });

      const data = res.data?.data;
      if (data) {
        setResult(data);
        setBodyMetrics(w, h);
        setBMITDEE(data.bmi, data.tdee_kcal);

        const today = new Date().toISOString().slice(0, 10);
        await healthService.upsertRecord(today, {weight_kg: w, height_cm: h});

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
      const message =
        err instanceof Error ? err.message : 'Không thể tính BMI';
      setError(message);
    } finally {
      setCalculating(false);
    }
  }, [weight, height, age, birthDate, activityLevel, user, setUser, setBodyMetrics, setBMITDEE]);

  const bmiCategoryColor = result
    ? getBMIColor(result.bmi_category)
    : Colors.textSecondary;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, isElder && styles.elderScrollContent]}
        keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, isElder && styles.elderTitle]}>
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
            style={[styles.input, isElder && styles.elderInput]}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            placeholder="Ví dụ: 65.5"
            placeholderTextColor={Colors.textLight}
          />

          <Text style={styles.inputLabel}>Chiều cao (cm)</Text>
          <TextInput
            style={[styles.input, isElder && styles.elderInput]}
            value={height}
            onChangeText={setHeight}
            keyboardType="decimal-pad"
            placeholder="Ví dụ: 168"
            placeholderTextColor={Colors.textLight}
          />

          <Text style={styles.inputLabel}>Ngày sinh (YYYY-MM-DD)</Text>
          <TextInput
            style={[styles.input, isElder && styles.elderInput]}
            value={birthDate ?? ''}
            onChangeText={setBirthDate}
            placeholder="Ví dụ: 1955-03-20"
            placeholderTextColor={Colors.textLight}
            autoCapitalize="none"
          />
          {age !== null && (
            <Text style={[styles.ageHint, isElder && styles.elderAgeHint]}>{age} tuổi</Text>
          )}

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
                  isElder && styles.elderRadioLabel,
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
            <Text style={styles.sectionTitle}>
              🥗 Gợi ý dinh dưỡng
            </Text>
            <View style={styles.nutritionItem}>
              <Text style={styles.nutritionIcon}>🥗</Text>
              <Text style={styles.nutritionText}>
                Rau xanh: ~300g/ngày
              </Text>
            </View>
            <View style={styles.nutritionItem}>
              <Text style={styles.nutritionIcon}>🥩</Text>
              <Text style={styles.nutritionText}>
                Protein: ~{Math.round(result.tdee_kcal * 0.15 / 4)}g/ngày
              </Text>
            </View>
            <View style={styles.nutritionItem}>
              <Text style={styles.nutritionIcon}>🍚</Text>
              <Text style={styles.nutritionText}>
                Tinh bột: ~{Math.round(result.tdee_kcal * 0.55 / 4)}g/ngày
              </Text>
            </View>
            <View style={styles.nutritionItem}>
              <Text style={styles.nutritionIcon}>💧</Text>
              <Text style={styles.nutritionText}>
                Nước: ~2.000ml/ngày
              </Text>
            </View>
          </Card>
        )}
      </ScrollView>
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
  elderTitle: {
    fontSize: 30,
    marginBottom: Spacing.lg,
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
    fontSize: 20,
    padding: Spacing.lg,
    borderRadius: 16,
  },
  ageHint: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: Spacing.xs,
  },
  elderAgeHint: {
    fontSize: 18,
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
  elderRadioLabel: {
    fontSize: 20,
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
    fontSize: 20,
    marginRight: Spacing.sm,
  },
  nutritionText: {
    fontSize: 15,
    color: Colors.textPrimary,
  },
});
