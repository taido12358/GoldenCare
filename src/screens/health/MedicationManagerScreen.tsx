import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {
  healthService,
  type Medication,
} from '../../services/healthService';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Avatar from '../../components/Avatar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import {todayYMD} from '../../utils/dateFormatter';
import type {HealthStackParamList} from '../../navigation/AppNavigator';

const DEFAULT_REMINDER_TIMES = ['07:00', '13:00', '21:00'];

export default function MedicationManagerScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HealthStackParamList>>();
  const members = useFamilyStore(s => s.members);
  const elders = members.filter(m => m.role === 'elder');

  const [selectedElderId, setSelectedElderId] = useState<string>(
    elders[0]?.user_id ?? '',
  );

  // elders có thể nạp SAU khi màn hình này mount — nếu không đồng bộ lại, selectedElderId
  // kẹt ở rỗng mãi mãi và danh sách thuốc không bao giờ tải được dù server đã có dữ liệu.
  useEffect(() => {
    if (!selectedElderId && elders.length > 0) {
      setSelectedElderId(elders[0].user_id);
    }
  }, [elders, selectedElderId]);

  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

  const fetchMedications = useCallback(async () => {
    if (!selectedElderId) {
      return;
    }
    try {
      setError(null);
      const res = await healthService.getMedications(selectedElderId);
      setMedications(res.data?.data?.medications ?? []);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách thuốc';
      setError(message);
    }
  }, [selectedElderId]);

  useEffect(() => {
    setLoading(true);
    fetchMedications().finally(() => setLoading(false));
  }, [fetchMedications]);

  // Sau khi quét đơn thuốc & lưu ở màn PrescriptionReview, quay lại đây cần thấy thuốc mới ngay.
  useFocusEffect(
    useCallback(() => {
      fetchMedications();
    }, [fetchMedications]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMedications();
    setRefreshing(false);
  }, [fetchMedications]);

  const handleToggleActive = useCallback(
    async (med: Medication) => {
      try {
        await healthService.updateMedication(med.id, {
          is_active: !med.is_active,
        });
        await fetchMedications();
      } catch (err: unknown) {
        Alert.alert('Lỗi', 'Không thể cập nhật trạng thái thuốc');
      }
    },
    [fetchMedications],
  );

  const handleDelete = useCallback(
    async (med: Medication) => {
      Alert.alert(
        'Xoá lịch thuốc',
        `Bạn có chắc muốn xoá lịch "${med.medication_name}"?`,
        [
          {text: 'Huỷ', style: 'cancel'},
          {
            text: 'Xoá',
            style: 'destructive',
            onPress: async () => {
              try {
                await healthService.deleteMedication(med.id);
                await fetchMedications();
              } catch (err: unknown) {
                Alert.alert('Lỗi', 'Không thể xoá thuốc');
              }
            },
          },
        ],
      );
    },
    [fetchMedications],
  );

  const selectedElder = elders.find(e => e.user_id === selectedElderId);

  if (loading) {
    return <LoadingScreen message="Đang tải quản lý thuốc..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchMedications} />;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <Text style={styles.title}>Quản lý thuốc</Text>

        {elders.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.elderSelector}
            contentContainerStyle={styles.elderSelectorContent}>
            {elders.map(elder => (
              <TouchableOpacity
                key={elder.user_id}
                style={[
                  styles.elderChip,
                  selectedElderId === elder.user_id &&
                    styles.elderChipActive,
                ]}
                onPress={() => setSelectedElderId(elder.user_id)}>
                <Avatar name={elder.name} size={32} />
                <Text
                  style={[
                    styles.elderChipText,
                    selectedElderId === elder.user_id &&
                      styles.elderChipTextActive,
                  ]}>
                  {elder.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {selectedElder && (
          <Text style={styles.elderName}>
            Chọn người: 👴 {selectedElder.name}
          </Text>
        )}

        {selectedElder && !showForm && (
          <TouchableOpacity
            style={styles.scanEntryButton}
            activeOpacity={0.85}
            onPress={() =>
              navigation.navigate('PrescriptionScan', {
                elderId: selectedElderId,
                elderName: selectedElder.name,
              })
            }>
            <Text style={styles.scanEntryIcon}>📷</Text>
            <View style={styles.scanEntryTextWrap}>
              <Text style={styles.scanEntryTitle}>Quét đơn thuốc</Text>
              <Text style={styles.scanEntrySubtitle}>
                Chụp ảnh đơn thuốc để tự động tạo lịch uống
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {medications.length === 0 && !showForm && (
          <EmptyState
            icon="💊"
            title="Chưa có lịch thuốc"
            message={`Thêm lịch uống thuốc cho ${selectedElder?.name ?? 'Ông/Bà'} để nhắc nhở hàng ngày`}
          />
        )}

        {medications.map(med => (
          <Card key={med.id} style={styles.medCard}>
            <View style={styles.medHeader}>
              <Text style={styles.medIcon}>💊</Text>
              <View style={styles.medInfo}>
                <Text style={styles.medName}>{med.medication_name}</Text>
                {med.dosage && (
                  <Text style={styles.medDosage}>{med.dosage}</Text>
                )}
              </View>
              <View
                style={[
                  styles.activeBadge,
                  med.is_active
                    ? styles.activeBadgeOn
                    : styles.activeBadgeOff,
                ]}>
                <Text style={styles.activeBadgeText}>
                  {med.is_active ? '✅ Đang hoạt động' : '⏸ Tạm dừng'}
                </Text>
              </View>
            </View>

            <View style={styles.medTimes}>
              <Text style={styles.medTimesLabel}>🕐 </Text>
              <Text style={styles.medTimesText}>
                {med.reminder_times.join(', ')}
              </Text>
            </View>

            {med.start_date && (
              <View style={styles.medDate}>
                <Text style={styles.medDateLabel}>📅 Từ {med.start_date}</Text>
                {med.end_date && (
                  <Text style={styles.medDateLabel}>
                    {' '}
                    đến {med.end_date}
                  </Text>
                )}
              </View>
            )}

            {med.notes && (
              <View style={styles.medNotes}>
                <Text style={styles.medNotesLabel}>📝 {med.notes}</Text>
              </View>
            )}

            <View style={styles.medActions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  setEditingMed(med);
                  setShowForm(true);
                }}>
                <Text style={styles.actionButtonText}>Sửa</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  med.is_active
                    ? styles.pauseButton
                    : styles.activateButton,
                ]}
                onPress={() => handleToggleActive(med)}>
                <Text style={styles.actionButtonText}>
                  {med.is_active ? 'Tạm dừng' : 'Kích hoạt'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => handleDelete(med)}>
                <Text style={[styles.actionButtonText, styles.deleteText]}>
                  Xoá
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        ))}
      </ScrollView>

      {showForm && (
        <MedicationForm
          elderId={selectedElderId}
          elderName={selectedElder?.name ?? ''}
          editingMed={editingMed}
          onClose={() => {
            setShowForm(false);
            setEditingMed(null);
          }}
          onSaved={() => {
            setShowForm(false);
            setEditingMed(null);
            fetchMedications();
          }}
        />
      )}

      {!showForm && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => {
            setEditingMed(null);
            setShowForm(true);
          }}
          activeOpacity={0.8}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

interface MedicationFormProps {
  elderId: string;
  elderName: string;
  editingMed: Medication | null;
  onClose: () => void;
  onSaved: () => void;
}

function MedicationForm({
  elderId,
  elderName,
  editingMed,
  onClose,
  onSaved,
}: MedicationFormProps) {
  const [medName, setMedName] = useState(
    editingMed?.medication_name ?? '',
  );
  const [dosage, setDosage] = useState(editingMed?.dosage ?? '');
  const [reminderTimes, setReminderTimes] = useState<string[]>(
    editingMed?.reminder_times ?? [],
  );
  const [startDate, setStartDate] = useState(
    editingMed?.start_date ?? todayYMD(),
  );
  const [endDate, setEndDate] = useState(editingMed?.end_date ?? '');
  const [notes, setNotes] = useState(editingMed?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const toggleReminderTime = (time: string) => {
    setReminderTimes(prev =>
      prev.includes(time)
        ? prev.filter(t => t !== time)
        : [...prev, time].sort(),
    );
  };

  const handleSave = async () => {
    if (!medName.trim() || reminderTimes.length === 0) {
      return;
    }
    setSaving(true);
    try {
      if (editingMed) {
        await healthService.updateMedication(editingMed.id, {
          medication_name: medName.trim(),
          dosage: dosage.trim() || undefined,
          reminder_times: reminderTimes,
          start_date: startDate,
          end_date: endDate || undefined,
          notes: notes.trim() || undefined,
        });
      } else {
        await healthService.createMedication({
          user_id: elderId,
          medication_name: medName.trim(),
          dosage: dosage.trim() || undefined,
          reminder_times: reminderTimes,
          start_date: startDate,
          end_date: endDate || undefined,
          notes: notes.trim() || undefined,
        });
      }
      onSaved();
    } catch (err: unknown) {
      Alert.alert('Lỗi', 'Không thể lưu lịch thuốc');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.formOverlay}>
      <ScrollView
        style={styles.formScroll}
        contentContainerStyle={styles.formContent}
        keyboardShouldPersistTaps="handled">
        <View style={styles.formHeader}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.formCancel}>Huỷ</Text>
          </TouchableOpacity>
          <Text style={styles.formTitle}>
            {editingMed ? 'Sửa thuốc' : 'Thêm thuốc mới'}
          </Text>
          <View style={{width: 40}} />
        </View>

        <Text style={styles.formLabel}>Người dùng: 👴 {elderName}</Text>

        <Text style={styles.formLabel}>Tên thuốc *</Text>
        <TextInput
          style={styles.formInput}
          value={medName}
          onChangeText={setMedName}
          placeholder="Thuốc huyết áp Amlodipine"
          placeholderTextColor={Colors.textLight}
        />

        <Text style={styles.formLabel}>Liều lượng</Text>
        <TextInput
          style={styles.formInput}
          value={dosage}
          onChangeText={setDosage}
          placeholder="5mg — 1 viên"
          placeholderTextColor={Colors.textLight}
        />

        <Text style={styles.formLabel}>Giờ uống *</Text>
        <View style={styles.timeCheckboxes}>
          {DEFAULT_REMINDER_TIMES.map(time => (
            <TouchableOpacity
              key={time}
              style={[
                styles.timeChip,
                reminderTimes.includes(time) && styles.timeChipActive,
              ]}
              onPress={() => toggleReminderTime(time)}>
              <Text
                style={[
                  styles.timeChipText,
                  reminderTimes.includes(time) &&
                    styles.timeChipTextActive,
                ]}>
                {reminderTimes.includes(time) ? '☑' : '☐'} {time}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.formLabel}>Từ ngày</Text>
        <TextInput
          style={styles.formInput}
          value={startDate}
          onChangeText={setStartDate}
          placeholder="2026-06-01"
          placeholderTextColor={Colors.textLight}
        />

        <Text style={styles.formLabel}>Đến ngày (để trống nếu không giới hạn)</Text>
        <TextInput
          style={styles.formInput}
          value={endDate}
          onChangeText={setEndDate}
          placeholder="Không giới hạn"
          placeholderTextColor={Colors.textLight}
        />

        <Text style={styles.formLabel}>Ghi chú</Text>
        <TextInput
          style={[styles.formInput, styles.formTextArea]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Uống sau bữa ăn"
          placeholderTextColor={Colors.textLight}
          multiline
          numberOfLines={3}
        />

        <Button
          title="LƯU LỊCH UỐNG THUỐC"
          variant="primary"
          onPress={handleSave}
          loading={saving}
          disabled={!medName.trim() || reminderTimes.length === 0 || saving}
          style={styles.saveButton}
        />
      </ScrollView>
    </View>
  );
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
    paddingBottom: 100,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  elderSelector: {
    marginBottom: Spacing.md,
  },
  elderSelectorContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  elderChip: {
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
  elderChipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  elderChipText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  elderChipTextActive: {
    color: Colors.primaryDark,
  },
  elderName: {
    fontSize: 15,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  scanEntryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: 14,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  scanEntryIcon: {
    fontSize: 28,
  },
  scanEntryTextWrap: {
    flex: 1,
  },
  scanEntryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  scanEntrySubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  medCard: {
    marginBottom: Spacing.md,
  },
  medHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  medIcon: {
    fontSize: 24,
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  medInfo: {
    flex: 1,
  },
  medName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  medDosage: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  activeBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 8,
  },
  activeBadgeOn: {
    backgroundColor: Colors.success,
  },
  activeBadgeOff: {
    backgroundColor: Colors.warning,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.white,
  },
  medTimes: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  medTimesLabel: {
    fontSize: 14,
  },
  medTimesText: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  medDate: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  medDateLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  medNotes: {
    marginBottom: Spacing.sm,
  },
  medNotesLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  medActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  actionButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    backgroundColor: Colors.primaryLight,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  pauseButton: {
    backgroundColor: Colors.secondaryLight,
  },
  activateButton: {
    backgroundColor: Colors.success,
    opacity: 0.7,
  },
  deleteButton: {
    backgroundColor: Colors.danger,
    opacity: 0.15,
  },
  deleteText: {
    color: Colors.danger,
  },
  fab: {
    position: 'absolute',
    bottom: Spacing.lg,
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  fabText: {
    fontSize: 28,
    color: Colors.white,
    fontWeight: '300',
  },
  formOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.white,
  },
  formScroll: {
    flex: 1,
  },
  formContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  formCancel: {
    fontSize: 16,
    color: Colors.danger,
    fontWeight: '600',
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.md,
  },
  formInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Spacing.md,
    fontSize: 16,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
  },
  formTextArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  timeCheckboxes: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  timeChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  timeChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  timeChipText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  timeChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '600',
  },
  saveButton: {
    marginTop: Spacing.lg,
  },
});
