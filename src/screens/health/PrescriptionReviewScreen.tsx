import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRoute, useNavigation, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import {healthService, type PrescriptionMedicationCandidate} from '../../services/healthService';
import {toast} from '../../store/useToastStore';
import {todayYMD} from '../../utils/dateFormatter';
import type {HealthStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

// Khung giờ gợi ý — bao phủ mọi khung giờ mà bộ tách văn bản OCR có thể đề xuất.
const TIME_OPTIONS = [
  '06:00', '07:00', '08:00', '11:00', '12:00', '13:00',
  '15:00', '16:00', '18:00', '19:00', '20:00', '21:00',
];

interface EditableMedication extends PrescriptionMedicationCandidate {
  _key: string;
}

const CONFIDENCE_LABEL: Record<PrescriptionMedicationCandidate['confidence'], string> = {
  high: 'Đọc khá chắc chắn',
  medium: 'Nên kiểm tra lại',
  low: 'Không chắc — hãy kiểm tra kỹ',
};

const CONFIDENCE_COLOR: Record<PrescriptionMedicationCandidate['confidence'], string> = {
  high: Colors.success,
  medium: Colors.warning,
  low: Colors.danger,
};

let keySeq = 0;
const nextKey = () => `med-${Date.now()}-${keySeq++}`;

export default function PrescriptionReviewScreen() {
  const route = useRoute<RouteProp<HealthStackParamList, 'PrescriptionReview'>>();
  const navigation = useNavigation<NativeStackNavigationProp<HealthStackParamList>>();
  const {scanId, rawText, medications: initialMeds, elderName} = route.params;

  const [medications, setMedications] = useState<EditableMedication[]>(
    initialMeds.map(m => ({...m, _key: nextKey()})),
  );
  const [showRawText, setShowRawText] = useState(false);
  const [saving, setSaving] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const updateMed = (key: string, patch: Partial<EditableMedication>) => {
    setMedications(prev => prev.map(m => (m._key === key ? {...m, ...patch} : m)));
  };

  const toggleTime = (key: string, time: string) => {
    setMedications(prev =>
      prev.map(m =>
        m._key === key
          ? {
              ...m,
              reminder_times: m.reminder_times.includes(time)
                ? m.reminder_times.filter(t => t !== time)
                : [...m.reminder_times, time].sort(),
            }
          : m,
      ),
    );
  };

  const removeMed = (key: string) => {
    setMedications(prev => prev.filter(m => m._key !== key));
  };

  const addMed = () => {
    setMedications(prev => [
      ...prev,
      {
        _key: nextKey(),
        medication_name: '',
        dosage: null,
        reminder_times: [],
        start_date: todayYMD(),
        end_date: null,
        notes: null,
        confidence: 'low',
      },
    ]);
  };

  const handleDiscard = () => {
    Alert.alert('Bỏ qua kết quả quét?', 'Sẽ không có lịch thuốc nào được tạo.', [
      {text: 'Huỷ', style: 'cancel'},
      {
        text: 'Bỏ qua',
        style: 'destructive',
        onPress: async () => {
          setDiscarding(true);
          try {
            await healthService.discardPrescriptionScan(scanId);
          } catch {
            // Bỏ qua lỗi — người dùng vẫn muốn rời màn hình này.
          } finally {
            setDiscarding(false);
            navigation.goBack();
          }
        },
      },
    ]);
  };

  const handleSave = async () => {
    const valid = medications.filter(
      m => m.medication_name.trim() && m.reminder_times.length > 0 && m.start_date,
    );
    if (valid.length === 0) {
      toast.warning('Cần ít nhất 1 thuốc có tên và giờ uống để lưu.');
      return;
    }
    setSaving(true);
    try {
      await healthService.confirmPrescriptionScan(
        scanId,
        valid.map(m => ({
          medication_name: m.medication_name.trim(),
          dosage: m.dosage?.trim() || undefined,
          reminder_times: m.reminder_times,
          start_date: m.start_date,
          end_date: m.end_date || undefined,
          notes: m.notes?.trim() || undefined,
        })),
      );
      toast.success(`Đã tạo lịch cho ${valid.length} thuốc.`);
      navigation.goBack();
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không lưu được lịch thuốc, vui lòng thử lại'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <FadeInView>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleDiscard} disabled={discarding}>
            <Text style={styles.discardText}>Bỏ qua</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Xem lại đơn thuốc</Text>
          <View style={{width: 60}} />
        </View>

        <Text style={styles.subtitle}>
          Cho <Icon name="person-outline" size={13} color={Colors.textSecondary} /> {elderName} — kiểm tra kỹ tên thuốc, liều lượng và giờ uống trước khi lưu.
          Sửa hoặc xoá nếu hệ thống đọc chưa đúng.
        </Text>

        {medications.length === 0 && (
          <EmptyState
            icon="medkit-outline"
            title="Không đọc được thuốc nào"
            message="Hãy thêm thuốc thủ công hoặc quay lại chụp ảnh rõ hơn."
          />
        )}

        {medications.map((med, idx) => (
          <ListReveal key={med._key} index={idx}>
          <Card style={styles.medCard}>
            <View style={styles.medCardHeader}>
              <Text style={styles.medIndex}>Thuốc {idx + 1}</Text>
              <TouchableOpacity onPress={() => removeMed(med._key)}>
                <Text style={styles.removeText}>Xoá</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.confidenceText}>
              <Icon name="ellipse" size={10} color={CONFIDENCE_COLOR[med.confidence]} />{' '}
              {CONFIDENCE_LABEL[med.confidence]}
            </Text>

            <Text style={styles.formLabel}>Tên thuốc *</Text>
            <TextInput
              style={styles.formInput}
              value={med.medication_name}
              onChangeText={t => updateMed(med._key, {medication_name: t})}
              placeholder="Tên thuốc"
              placeholderTextColor={Colors.textLight}
            />

            <Text style={styles.formLabel}>Liều lượng</Text>
            <TextInput
              style={styles.formInput}
              value={med.dosage ?? ''}
              onChangeText={t => updateMed(med._key, {dosage: t})}
              placeholder="5mg — 1 viên/lần"
              placeholderTextColor={Colors.textLight}
            />

            <Text style={styles.formLabel}>Giờ uống *</Text>
            <View style={styles.timeChips}>
              {TIME_OPTIONS.map(time => (
                <TouchableOpacity
                  key={time}
                  style={[
                    styles.timeChip,
                    med.reminder_times.includes(time) && styles.timeChipActive,
                  ]}
                  onPress={() => toggleTime(med._key, time)}>
                  <Text
                    style={[
                      styles.timeChipText,
                      med.reminder_times.includes(time) && styles.timeChipTextActive,
                    ]}>
                    {med.reminder_times.includes(time) ? '☑' : '☐'} {time}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <Text style={styles.formLabel}>Từ ngày</Text>
                <TextInput
                  style={styles.formInput}
                  value={med.start_date}
                  onChangeText={t => updateMed(med._key, {start_date: t})}
                  placeholder={todayYMD()}
                  placeholderTextColor={Colors.textLight}
                />
              </View>
              <View style={styles.dateCol}>
                <Text style={styles.formLabel}>Đến ngày</Text>
                <TextInput
                  style={styles.formInput}
                  value={med.end_date ?? ''}
                  onChangeText={t => updateMed(med._key, {end_date: t || null})}
                  placeholder="Không giới hạn"
                  placeholderTextColor={Colors.textLight}
                />
              </View>
            </View>

            <Text style={styles.formLabel}>Ghi chú</Text>
            <TextInput
              style={[styles.formInput, styles.formTextArea]}
              value={med.notes ?? ''}
              onChangeText={t => updateMed(med._key, {notes: t})}
              placeholder="Uống sau bữa ăn"
              placeholderTextColor={Colors.textLight}
              multiline
              numberOfLines={2}
            />
          </Card>
          </ListReveal>
        ))}

        <TouchableOpacity style={styles.addMedButton} onPress={addMed}>
          <Text style={styles.addMedText}>+ Thêm thuốc</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setShowRawText(v => !v)}>
          <Text style={styles.rawTextToggle}>
            {showRawText ? '▲ Ẩn văn bản đã đọc được' : '▼ Xem văn bản đã đọc được từ ảnh'}
          </Text>
        </TouchableOpacity>
        {showRawText && (
          <Card style={styles.rawTextCard}>
            <Text style={styles.rawTextContent}>{rawText}</Text>
          </Card>
        )}

        <Button
          title="LƯU & TẠO LỊCH"
          onPress={handleSave}
          loading={saving}
          disabled={saving || medications.length === 0}
          style={styles.saveButton}
        />
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  discardText: {
    fontSize: 15,
    color: Colors.danger,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  medCard: {
    marginBottom: Spacing.md,
  },
  medCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  medIndex: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  removeText: {
    fontSize: 14,
    color: Colors.danger,
    fontWeight: '600',
  },
  confidenceText: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  formInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: Spacing.sm,
    fontSize: 15,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  formTextArea: {
    height: 60,
    textAlignVertical: 'top',
  },
  timeChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  timeChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  timeChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  timeChipText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  timeChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '600',
  },
  dateRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  dateCol: {
    flex: 1,
  },
  addMedButton: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    marginBottom: Spacing.lg,
  },
  addMedText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  rawTextToggle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  rawTextCard: {
    marginBottom: Spacing.lg,
  },
  rawTextContent: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  saveButton: {
    marginTop: Spacing.sm,
  },
});
