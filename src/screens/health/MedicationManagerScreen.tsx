import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Image,
  RefreshControl,
} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {toast} from '../../store/useToastStore';
import {
  healthService,
  type Medication,
  type MedicationLog,
} from '../../services/healthService';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Avatar from '../../components/Avatar';
import FadeInView from '../../components/FadeInView';
import {
  pickFromLibrary,
  takePhoto,
  uploadMedicationPhoto,
} from '../../services/photoService';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import {todayYMD, toYMD, formatFull} from '../../utils/dateFormatter';
import type {HealthStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {useRefetchOnFocus} from '../../hooks/useRefetchOnFocus';

const DEFAULT_REMINDER_TIMES = ['07:00', '13:00', '21:00'];

/** Cộng n ngày vào chuỗi YYYY-MM-DD (giờ địa phương). */
function addDaysYMD(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + n);
  return toYMD(date);
}

interface DateStepperProps {
  value: string; // YYYY-MM-DD hoặc '' (chỉ khi allowEmpty)
  onChange: (value: string) => void;
  minDate?: string;
  allowEmpty?: boolean; // '' hiển thị "Không giới hạn" (cho ngày kết thúc)
  emptyBase?: string;   // mốc để tính khi bấm ▶ từ trạng thái rỗng
}

/** Chọn ngày bằng nút bấm (◀ ▶ + chip nhanh) — không gõ tay, không sai định dạng. */
function DateStepper({value, onChange, minDate, allowEmpty, emptyBase}: DateStepperProps) {
  const base = emptyBase ?? todayYMD();
  const stepDay = (n: number) => {
    if (!value) {
      onChange(addDaysYMD(base, Math.max(n, 1) * 7)); // từ rỗng: ▶ = +7 ngày kể từ mốc
      return;
    }
    const next = addDaysYMD(value, n);
    if (minDate && next < minDate) {
      return;
    }
    onChange(next);
  };
  const quickChips: Array<{label: string; val: string}> = allowEmpty
    ? [
        {label: 'Không giới hạn', val: ''},
        {label: '+7 ngày', val: addDaysYMD(base, 7)},
        {label: '+14 ngày', val: addDaysYMD(base, 14)},
        {label: '+30 ngày', val: addDaysYMD(base, 30)},
      ]
    : [
        {label: 'Hôm nay', val: todayYMD()},
        {label: 'Ngày mai', val: addDaysYMD(todayYMD(), 1)},
      ];
  return (
    <View>
      <View style={styles.dateStepperRow}>
        <TouchableOpacity
          style={styles.dateStepperArrow}
          onPress={() => stepDay(-1)}
          disabled={!value}>
          <Text style={[styles.dateStepperArrowText, !value && styles.dateStepperArrowDisabled]}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.dateStepperValue}>
          {value ? formatFull(value) : 'Không giới hạn'}
        </Text>
        <TouchableOpacity style={styles.dateStepperArrow} onPress={() => stepDay(1)}>
          <Text style={styles.dateStepperArrowText}>▶</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.dateQuickRow}>
        {quickChips.map(chip => (
          <TouchableOpacity
            key={chip.label}
            style={[styles.dateQuickChip, value === chip.val && styles.dateQuickChipActive]}
            onPress={() => onChange(chip.val)}>
            <Text
              style={[
                styles.dateQuickChipText,
                value === chip.val && styles.dateQuickChipTextActive,
              ]}>
              {chip.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export default function MedicationManagerScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HealthStackParamList>>();
  const route = useRoute<RouteProp<HealthStackParamList, 'MedicationManager'>>();
  const requestedElderId = route.params?.elderId;
  const members = useFamilyStore(s => s.members);
  const elders = members.filter(m => m.role === 'elder');

  const [selectedElderId, setSelectedElderId] = useState<string>(
    requestedElderId ?? elders[0]?.user_id ?? '',
  );

  // elders có thể nạp SAU khi màn hình này mount — nếu không đồng bộ lại, selectedElderId
  // kẹt ở rỗng mãi mãi và danh sách thuốc không bao giờ tải được dù server đã có dữ liệu.
  // Trước đây cũng BỎ QUA hẳn route.params.elderId (khai báo trong HealthStackParamList
  // nhưng chưa từng đọc) — vào từ "Quản lý thuốc" của một Ông/Bà cụ thể (vd từ màn Thiết lập)
  // vẫn luôn hiển thị/sửa thuốc của elders[0], tức có thể thao tác nhầm sang thuốc của
  // Ông/Bà khác trong cùng gia đình. Nay ưu tiên elderId được truyền vào, nếu còn hợp lệ.
  useEffect(() => {
    if (elders.length === 0) {
      return;
    }
    if (selectedElderId && elders.some(e => e.user_id === selectedElderId)) {
      return;
    }
    const wanted =
      requestedElderId && elders.some(e => e.user_id === requestedElderId)
        ? requestedElderId
        : elders[0].user_id;
    setSelectedElderId(wanted);
  }, [elders, selectedElderId, requestedElderId]);

  const [medications, setMedications] = useState<Medication[]>([]);
  const [todayLogs, setTodayLogs] = useState<MedicationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

  // Chặn 2 lệnh gọi fetchMedications chồng nhau — cùng lý do đã sửa ở ElderHomeScreen.tsx.
  const isFetchingRef = useRef(false);

  const fetchMedications = useCallback(async () => {
    if (!selectedElderId || isFetchingRef.current) {
      return;
    }
    isFetchingRef.current = true;
    try {
      setError(null);
      const [medRes, todayRes] = await Promise.all([
        healthService.getMedications(selectedElderId),
        healthService.getMedicationsToday(selectedElderId).catch(() => null),
      ]);
      setMedications(medRes.data?.data?.medications ?? []);
      setTodayLogs(todayRes?.data?.data?.logs ?? []);
    } catch (err: unknown) {
      // Bug thật: err instanceof Error luôn đúng với lỗi Axios nên err.message luôn được dùng — đó
      // là chuỗi kỹ thuật tiếng Anh của Axios, không phải thông điệp server thật trả về. Dùng
      // getFriendlyErrorMessage (đã import sẵn, dùng đúng ở chỗ khác trong chính file này).
      setError(getFriendlyErrorMessage(err, 'Không thể tải danh sách thuốc'));
    } finally {
      isFetchingRef.current = false;
    }
  }, [selectedElderId]);

  useEffect(() => {
    setLoading(true);
    fetchMedications().finally(() => setLoading(false));
  }, [fetchMedications]);

  // Sau khi quét đơn thuốc & lưu ở màn PrescriptionReview, quay lại đây cần thấy thuốc mới
  // ngay. useRefetchOnFocus tự bỏ qua lần focus đầu tiên vì useEffect ở trên đã tải lúc mount
  // — trước đây dùng useFocusEffect trần không điều kiện nên gọi trùng lúc mở màn lần đầu.
  useRefetchOnFocus(fetchMedications);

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
        toast.error('Không thể cập nhật trạng thái thuốc');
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
                toast.error('Không thể xoá thuốc');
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

  if (elders.length === 0) {
    return (
      <View style={styles.container}>
        <EmptyState
          icon="person-outline"
          title="Chưa có thành viên Ông/Bà"
          message="Mời Ông/Bà tham gia nhóm gia đình để bắt đầu quản lý lịch uống thuốc và quét đơn thuốc"
        />
      </View>
    );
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
            Chọn người: <Icon name="person-outline" size={13} color={Colors.textSecondary} /> {selectedElder.name}
          </Text>
        )}

        {selectedElder && todayLogs.length > 0 && (() => {
          const taken = todayLogs.filter(l => l.status === 'taken').length;
          const missed = todayLogs.filter(l => l.status === 'missed').length;
          const pending = todayLogs.filter(l => l.status === 'pending').length;
          return (
            <View style={[styles.todayStrip, missed > 0 && styles.todayStripAlert]}>
              <Text style={styles.todayStripTitle}>
                <Icon name="calendar-outline" size={13} color={Colors.textPrimary} /> Hôm nay:{' '}
                <Icon name="checkmark-circle" size={13} color={Colors.success} /> {taken} đã uống
                {pending > 0 && (
                  <>
                    {' · '}
                    <Icon name="time-outline" size={13} color={Colors.warning} /> {pending} chờ
                  </>
                )}
                {missed > 0 && (
                  <>
                    {' · '}
                    <Icon name="warning-outline" size={13} color={Colors.danger} /> {missed} bỏ lỡ
                  </>
                )}
              </Text>
              {missed > 0 && (
                <Text style={styles.todayStripAlertText}>
                  {selectedElder.name} đã quên {missed} liều hôm nay — gọi hỏi thăm Ông/Bà nhé!
                </Text>
              )}
            </View>
          );
        })()}

        {medications.length === 0 && !showForm && (
          <EmptyState
            icon="medkit-outline"
            title="Chưa có lịch thuốc"
            message={`Thêm lịch uống thuốc cho ${selectedElder?.name ?? 'Ông/Bà'} để nhắc nhở hàng ngày`}
          />
        )}

        {medications.map((med, medIdx) => (
          <FadeInView key={med.id} delay={Math.min(medIdx * 60, 300)}>
          <Card style={styles.medCard}>
            <View style={styles.medHeader}>
              {med.photo_url ? (
                <Image source={{uri: med.photo_url}} style={styles.medPhotoThumb} resizeMode="cover" />
              ) : (
                <Icon name="medkit-outline" size={24} style={styles.medIcon} />
              )}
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
                <Icon
                  name={med.is_active ? 'checkmark-circle' : 'pause-circle'}
                  size={12}
                  color={Colors.white}
                />
                <Text style={styles.activeBadgeText}>
                  {' '}{med.is_active ? 'Đang hoạt động' : 'Tạm dừng'}
                </Text>
              </View>
            </View>

            <View style={styles.medTimes}>
              <Icon name="time-outline" size={14} color={Colors.textSecondary} style={styles.medTimesLabel} />
              <Text style={styles.medTimesText}>
                {med.reminder_times.join(', ')}
              </Text>
            </View>

            {med.quantity_remaining !== null && (
              <View style={styles.medTimes}>
                <Icon name="cube-outline" size={14} color={Colors.textSecondary} style={styles.medTimesLabel} />
                <Text
                  style={[
                    styles.medTimesText,
                    med.quantity_remaining <= 5 && styles.medQuantityLow,
                  ]}>
                  Còn {med.quantity_remaining}/{med.quantity_total} liều
                  {med.quantity_remaining <= 5 ? ' — sắp hết, mua thêm nhé!' : ''}
                </Text>
              </View>
            )}

            {med.start_date && (
              <View style={styles.medDate}>
                <Text style={styles.medDateLabel}>
                  <Icon name="calendar-outline" size={12} color={Colors.textSecondary} /> Từ {med.start_date}
                </Text>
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
                <Text style={styles.medNotesLabel}>
                  <Icon name="document-text-outline" size={12} color={Colors.textSecondary} /> {med.notes}
                </Text>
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
          </FadeInView>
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

      {selectedElder && !showForm && (
        <FadeInView pop delay={120} style={styles.scanFabWrap}>
          <TouchableOpacity
            style={styles.scanFab}
            onPress={() =>
              navigation.navigate('PrescriptionScan', {
                elderId: selectedElderId,
                elderName: selectedElder.name,
              })
            }
            activeOpacity={0.8}>
            <Icon name="camera-outline" size={26} color={Colors.white} />
          </TouchableOpacity>
        </FadeInView>
      )}

      {selectedElder && !showForm && (
        <FadeInView pop delay={60} style={styles.fabWrap}>
          <TouchableOpacity
            style={styles.fab}
            onPress={() => {
              setEditingMed(null);
              setShowForm(true);
            }}
            activeOpacity={0.8}>
            <Text style={styles.fabText}>+</Text>
          </TouchableOpacity>
        </FadeInView>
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
  // Tạo mới: nhập TỔNG số liều trong hộp; sửa: chỉnh số liều CÒN LẠI (tự trừ dần khi uống).
  const [quantity, setQuantity] = useState(
    editingMed
      ? (editingMed.quantity_remaining !== null ? String(editingMed.quantity_remaining) : '')
      : '',
  );
  const [saving, setSaving] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [pickHour, setPickHour] = useState(8);
  const [pickMinute, setPickMinute] = useState(0);
  const familyId = useFamilyStore(s => s.familyId);
  // Ảnh viên thuốc: giữ uri cục bộ để preview, chỉ upload khi bấm Lưu.
  const [photoUri, setPhotoUri] = useState<string | null>(editingMed?.photo_url ?? null);
  const [localPhoto, setLocalPhoto] = useState<import('../../services/photoService').PickedPhoto | null>(null);

  const handlePickMedPhoto = () => {
    Alert.alert('Ảnh viên thuốc', 'Chụp viên/vỉ thuốc để Ông/Bà dễ nhận diện', [
      {
        text: 'Chụp ảnh',
        onPress: async () => {
          try {
            const p = await takePhoto();
            if (p) {
              setLocalPhoto(p);
              setPhotoUri(p.uri);
            }
          } catch (err: unknown) {
            toast.error(getFriendlyErrorMessage(err, 'Không mở được camera'));
          }
        },
      },
      {
        text: 'Chọn từ thư viện',
        onPress: async () => {
          const photos = await pickFromLibrary(1).catch(() => []);
          if (photos[0]) {
            setLocalPhoto(photos[0]);
            setPhotoUri(photos[0].uri);
          }
        },
      },
      {text: 'Huỷ', style: 'cancel'},
    ]);
  };

  const toggleReminderTime = (time: string) => {
    setReminderTimes(prev =>
      prev.includes(time)
        ? prev.filter(t => t !== time)
        : [...prev, time].sort(),
    );
  };

  const addCustomTime = () => {
    const time = `${String(pickHour).padStart(2, '0')}:${String(pickMinute).padStart(2, '0')}`;
    setReminderTimes(prev =>
      prev.includes(time) ? prev : [...prev, time].sort(),
    );
    setShowTimePicker(false);
  };

  // Hiện cả 3 giờ gợi ý lẫn mọi giờ tuỳ chỉnh đang chọn (vd từ quét đơn thuốc) — trước
  // đây giờ ngoài 3 mốc cố định hiển thị được nhưng không tạo/sửa được trên app.
  const allTimeChips = Array.from(
    new Set([...DEFAULT_REMINDER_TIMES, ...reminderTimes]),
  ).sort();

  const handleSave = async () => {
    if (!medName.trim() || reminderTimes.length === 0) {
      return;
    }
    setSaving(true);
    const qty = quantity.trim() ? Math.max(0, parseInt(quantity.trim(), 10) || 0) : null;
    try {
      // Upload ảnh viên thuốc trước (nếu người dùng vừa chọn ảnh mới).
      let uploadedPhotoUrl: string | null = null;
      if (localPhoto && familyId) {
        uploadedPhotoUrl = await uploadMedicationPhoto(familyId, localPhoto).catch(() => null);
      }
      if (editingMed) {
        await healthService.updateMedication(editingMed.id, {
          medication_name: medName.trim(),
          dosage: dosage.trim() || undefined,
          reminder_times: reminderTimes,
          start_date: startDate,
          end_date: endDate || undefined,
          notes: notes.trim() || undefined,
          // Chưa theo dõi tồn → nhập số là bật theo dõi (total = remaining = số nhập);
          // đã theo dõi → chỉnh lại số còn lại.
          ...(qty !== null
            ? editingMed.quantity_total === null
              ? {quantity_total: qty, quantity_remaining: qty}
              : {quantity_remaining: qty}
            : {}),
          ...(uploadedPhotoUrl ? {photo_url: uploadedPhotoUrl} : {}),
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
          quantity_total: qty,
          photo_url: uploadedPhotoUrl,
        });
      }
      onSaved();
    } catch (err: unknown) {
      // Trước đây bỏ qua lý do thật từ server (vd start_date/end_date sai định dạng) — chỉ hiện
      // toast chung, người dùng không biết sửa gì. Cùng lỗi đã sửa ở web/MedicationPage.tsx.
      toast.error(getFriendlyErrorMessage(err, 'Không thể lưu lịch thuốc. Vui lòng thử lại.'));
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

        <Text style={styles.formLabel}>
          Người dùng: <Icon name="person-outline" size={13} color={Colors.textSecondary} /> {elderName}
        </Text>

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
          {allTimeChips.map(time => (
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
          <TouchableOpacity
            style={[styles.timeChip, styles.timeChipAdd]}
            onPress={() => setShowTimePicker(v => !v)}>
            <Text style={styles.timeChipAddText}>＋ Giờ khác</Text>
          </TouchableOpacity>
        </View>

        {showTimePicker && (
          <View style={styles.timePickerBox}>
            <Text style={styles.timePickerLabel}>Chọn giờ</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.timePickerRow}>
              {Array.from({length: 24}, (_, h) => (
                <TouchableOpacity
                  key={h}
                  style={[
                    styles.timePickerChip,
                    pickHour === h && styles.timePickerChipActive,
                  ]}
                  onPress={() => setPickHour(h)}>
                  <Text
                    style={[
                      styles.timePickerChipText,
                      pickHour === h && styles.timePickerChipTextActive,
                    ]}>
                    {String(h).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={styles.timePickerLabel}>Chọn phút</Text>
            <View style={styles.timePickerRow}>
              {[0, 15, 30, 45].map(m => (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.timePickerChip,
                    pickMinute === m && styles.timePickerChipActive,
                  ]}
                  onPress={() => setPickMinute(m)}>
                  <Text
                    style={[
                      styles.timePickerChipText,
                      pickMinute === m && styles.timePickerChipTextActive,
                    ]}>
                    {String(m).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.timePickerAddButton} onPress={addCustomTime}>
              <Text style={styles.timePickerAddButtonText}>
                ✓ Thêm giờ {String(pickHour).padStart(2, '0')}:{String(pickMinute).padStart(2, '0')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.formLabel}>Từ ngày</Text>
        <DateStepper value={startDate} onChange={setStartDate} />

        <Text style={styles.formLabel}>Đến ngày</Text>
        <DateStepper
          value={endDate}
          onChange={setEndDate}
          minDate={startDate}
          allowEmpty
          emptyBase={startDate}
        />

        <Text style={styles.formLabel}>
          {editingMed && editingMed.quantity_total !== null
            ? 'Số liều còn lại trong hộp'
            : 'Tổng số liều trong hộp (để trống nếu không theo dõi)'}
        </Text>
        <TextInput
          style={styles.formInput}
          value={quantity}
          onChangeText={setQuantity}
          placeholder="Ví dụ: 30"
          placeholderTextColor={Colors.textLight}
          keyboardType="number-pad"
        />

        <Text style={styles.formLabel}>Ảnh viên thuốc (giúp Ông/Bà nhận diện)</Text>
        <TouchableOpacity style={styles.medPhotoPicker} onPress={handlePickMedPhoto} activeOpacity={0.8}>
          {photoUri ? (
            <>
              <Image source={{uri: photoUri}} style={styles.medPhotoPreview} resizeMode="cover" />
              <Text style={styles.medPhotoHint}>Chạm để đổi ảnh</Text>
            </>
          ) : (
            <Text style={styles.medPhotoPlaceholder}>
              <Icon name="camera-outline" size={14} color={Colors.primary} /> Chụp / chọn ảnh viên thuốc
            </Text>
          )}
        </TouchableOpacity>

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
  todayStrip: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  todayStripAlert: {
    backgroundColor: Colors.tintRed,
    borderColor: Colors.danger,
  },
  todayStripTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  todayStripAlertText: {
    fontSize: 13,
    color: Colors.danger,
    marginTop: Spacing.xs,
    fontWeight: '600',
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
  medPhotoThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    marginRight: Spacing.sm,
    backgroundColor: Colors.border,
  },
  medPhotoPicker: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  medPhotoPreview: {
    width: 96,
    height: 96,
    borderRadius: 12,
  },
  medPhotoHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  medPhotoPlaceholder: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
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
    flexDirection: 'row',
    alignItems: 'center',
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
    marginRight: Spacing.xs,
  },
  medTimesText: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  medQuantityLow: {
    color: Colors.danger,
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
  // Vị trí tách khỏi hình khối: wrapper (FadeInView) giữ position absolute,
  // nút bên trong chỉ lo kích thước/màu — animation transform không phá định vị.
  scanFabWrap: {
    position: 'absolute',
    bottom: Spacing.lg + 56 + Spacing.md,
    right: Spacing.lg,
  },
  scanFab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  scanFabText: {
    fontSize: 26,
  },
  fabWrap: {
    position: 'absolute',
    bottom: Spacing.lg,
    right: Spacing.lg,
  },
  fab: {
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
  timeChipAdd: {
    borderStyle: 'dashed',
    borderColor: Colors.primary,
  },
  timeChipAddText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  timePickerBox: {
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  timePickerLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  timePickerRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  timePickerChip: {
    minWidth: 44,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  timePickerChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  timePickerChipText: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  timePickerChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  timePickerAddButton: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  timePickerAddButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
  saveButton: {
    marginTop: Spacing.lg,
  },
  dateStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  dateStepperArrow: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateStepperArrowText: {
    fontSize: 16,
    color: Colors.primaryDark,
  },
  dateStepperArrowDisabled: {
    opacity: 0.3,
  },
  dateStepperValue: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  dateQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  dateQuickChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  dateQuickChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  dateQuickChipText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  dateQuickChipTextActive: {
    color: Colors.primaryDark,
  },
});
