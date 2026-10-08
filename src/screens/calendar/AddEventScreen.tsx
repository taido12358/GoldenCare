import React, {useState, useCallback, useEffect, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  Modal,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {toast} from '../../store/useToastStore';
import {
  calendarService,
  EventType,
  Recurrence,
  EventCategory,
  CreateEventPayload,
} from '../../services/calendarService';
import type {CalendarStackParamList} from '../../navigation/AppNavigator';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

interface RecurrenceChip {
  value: Recurrence;
  label: string;
}

const SOLAR_RECURRENCES: RecurrenceChip[] = [
  {value: 'none', label: 'Không lặp'},
  {value: 'daily', label: 'Hằng ngày'},
  {value: 'weekly', label: 'Hằng tuần'},
  {value: 'monthly', label: 'Hằng tháng'},
  {value: 'yearly', label: 'Hằng năm'},
];

const LUNAR_RECURRENCES: RecurrenceChip[] = [
  {value: 'none', label: 'Không lặp'},
  {value: 'lunar_yearly', label: 'Hằng năm (Âm)'},
];

interface EventTypeChip {
  type: EventType;
  icon: string;
  label: string;
}

const EVENT_TYPES: EventTypeChip[] = [
  {type: 'birthday', icon: 'gift-outline', label: 'Sinh nhật'},
  {type: 'death_anniversary', icon: 'flame-outline', label: 'Giỗ'},
  {type: 'anniversary', icon: 'heart-outline', label: 'Kỷ niệm'},
  {type: 'holiday', icon: 'star-outline', label: 'Lễ'},
  {type: 'other', icon: 'document-text-outline', label: 'Khác'},
];

const LUNAR_MONTHS = Array.from({length: 12}, (_, i) => i + 1);
const LUNAR_DAYS = Array.from({length: 30}, (_, i) => i + 1);

// Bảng chọn nhanh khi tạo phân loại mới (khớp bộ màu/icon của web).
const CATEGORY_COLORS = ['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#DB2777'];
// Tên tiếng Việt cho từng mã màu ở trên — dùng làm accessibilityLabel (đọc màn hình
// không "thấy" được ô màu, cần tên bằng lời).
const CATEGORY_COLOR_NAMES: Record<string, string> = {
  '#2563EB': 'Xanh dương',
  '#DC2626': 'Đỏ',
  '#16A34A': 'Xanh lá',
  '#D97706': 'Cam',
  '#7C3AED': 'Tím',
  '#DB2777': 'Hồng',
};
const CATEGORY_ICONS = ['📅', '🎂', '🕯', '💍', '🎄', '⭐', '🏠', '💊'];

export default function AddEventScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<CalendarStackParamList>>();
  const {familyId} = useFamilyStore();

  const [eventType, setEventType] = useState<EventType>('death_anniversary');
  const [title, setTitle] = useState<string>('');
  const [calendarType, setCalendarType] = useState<'solar' | 'lunar'>('solar');
  const [solarDate, setSolarDate] = useState<Date>(new Date());
  const [lunarMonth, setLunarMonth] = useState<number>(1);
  const [lunarDay, setLunarDay] = useState<number>(1);
  const [isLeapMonth, setIsLeapMonth] = useState<boolean>(false);
  const [remindDaysBefore, setRemindDaysBefore] = useState<number>(3);
  const [remindMorning, setRemindMorning] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [recurrence, setRecurrence] = useState<Recurrence>('yearly');
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  // ADR-0011: mặc định chỉ gia đình mình — bật "Cả dòng họ" cho giỗ tổ, họp mặt chung.
  const [visibilityScope, setVisibilityScope] = useState<'family' | 'group'>('family');

  const [showMonthPicker, setShowMonthPicker] = useState<boolean>(false);
  const [showDayPicker, setShowDayPicker] = useState<boolean>(false);

  // Tạo phân loại mới ngay trong màn (không phải rời form) — như web.
  const [showCatModal, setShowCatModal] = useState<boolean>(false);
  const [catName, setCatName] = useState<string>('');
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLORS[0]);
  const [catIcon, setCatIcon] = useState<string>(CATEGORY_ICONS[0]);
  const [catSaving, setCatSaving] = useState<boolean>(false);

  const isFormValid = title.trim().length >= 2;

  const recurrenceOptions = useMemo(
    () => (calendarType === 'lunar' ? LUNAR_RECURRENCES : SOLAR_RECURRENCES),
    [calendarType],
  );

  // Khi đổi Dương ↔ Âm, đảm bảo kiểu lặp hợp lệ với loại lịch.
  useEffect(() => {
    const valid = recurrenceOptions.some(r => r.value === recurrence);
    if (!valid) {
      setRecurrence(calendarType === 'lunar' ? 'lunar_yearly' : 'yearly');
    }
  }, [recurrenceOptions, recurrence, calendarType]);

  // Tải danh mục dùng chung của gia đình.
  useEffect(() => {
    if (!familyId) {
      return;
    }
    calendarService
      .getCategories(familyId)
      .then(res => {
        if (res.data.success) {
          setCategories(res.data.data.categories);
        }
      })
      .catch(() => undefined);
  }, [familyId]);

  const formatSolarDate = useCallback((d: Date): string => {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }, []);

  const adjustSolarDate = useCallback((days: number) => {
    setSolarDate(prev => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  }, []);

  const handleCreateCategory = useCallback(async () => {
    if (!familyId || catName.trim().length === 0) {return;}
    setCatSaving(true);
    try {
      const res = await calendarService.createCategory(familyId, {
        name: catName.trim(),
        color: catColor,
        icon: catIcon,
      });
      if (res.data.success) {
        const cat = res.data.data.category;
        setCategories(prev => [...prev, cat]);
        setCategoryId(cat.id);
        setShowCatModal(false);
        setCatName('');
      }
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không tạo được phân loại'));
    } finally {
      setCatSaving(false);
    }
  }, [familyId, catName, catColor, catIcon]);

  const handleSave = useCallback(async () => {
    if (!familyId || !isFormValid) {return;}

    try {
      setIsSubmitting(true);
      const payload: CreateEventPayload = {
        title: title.trim(),
        event_type: eventType,
        recurrence,
        category_id: categoryId,
        is_private: isPrivate,
        remind_days_before: remindDaysBefore,
        remind_morning: remindMorning,
        visibility_scope: visibilityScope,
      };

      if (calendarType === 'solar') {
        payload.solar_date = `${solarDate.getFullYear()}-${String(solarDate.getMonth() + 1).padStart(2, '0')}-${String(solarDate.getDate()).padStart(2, '0')}`;
      } else {
        payload.lunar_month = lunarMonth;
        payload.lunar_day = lunarDay;
        payload.is_leap_month = isLeapMonth;
      }

      if (notes.trim().length > 0) {
        payload.notes = notes.trim();
      }

      const response = await calendarService.createEvent(familyId, payload);
      if (response.data.success) {
        toast.success('Đã thêm sự kiện mới!');
        navigation.goBack();
      }
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể lưu sự kiện'));
    } finally {
      setIsSubmitting(false);
    }
  }, [
    familyId,
    isFormValid,
    title,
    eventType,
    calendarType,
    solarDate,
    lunarMonth,
    lunarDay,
    isLeapMonth,
    recurrence,
    categoryId,
    isPrivate,
    remindDaysBefore,
    remindMorning,
    notes,
    visibilityScope,
    navigation,
  ]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.6}>
          <Text style={styles.cancelText}>Huỷ</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Thêm sự kiện</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <FadeInView>
        <Text style={styles.label}>Loại sự kiện *</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContainer}>
          {EVENT_TYPES.map(chip => (
            <TouchableOpacity
              key={chip.type}
              style={[
                styles.chip,
                eventType === chip.type && styles.chipSelected,
              ]}
              onPress={() => setEventType(chip.type)}
              activeOpacity={0.7}>
              <Icon name={chip.icon} size={20} />
              <Text
                style={[
                  styles.chipLabel,
                  eventType === chip.type && styles.chipLabelSelected,
                ]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.label}>Tên sự kiện *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Nhập tên sự kiện..."
          placeholderTextColor={Colors.textLight}
          maxLength={100}
        />

        <Text style={styles.label}>Chọn ngày</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.radioRow}
            onPress={() => setCalendarType('solar')}
            activeOpacity={0.6}>
            <View style={styles.radioOuter}>
              {calendarType === 'solar' && <View style={styles.radioInner} />}
            </View>
            <Text style={styles.radioLabel}>Dương lịch</Text>
          </TouchableOpacity>

          {calendarType === 'solar' && (
            <View style={styles.solarPicker}>
              <TouchableOpacity
                style={styles.dateArrow}
                onPress={() => adjustSolarDate(-1)}>
                <Text style={styles.dateArrowText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.solarDateText}>
                {formatSolarDate(solarDate)}
              </Text>
              <TouchableOpacity
                style={styles.dateArrow}
                onPress={() => adjustSolarDate(1)}>
                <Text style={styles.dateArrowText}>▶</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.radioRow}
            onPress={() => setCalendarType('lunar')}
            activeOpacity={0.6}>
            <View style={styles.radioOuter}>
              {calendarType === 'lunar' && <View style={styles.radioInner} />}
            </View>
            <Text style={styles.radioLabel}>Âm lịch</Text>
          </TouchableOpacity>

          {calendarType === 'lunar' && (
            <View style={styles.lunarPickers}>
              <View style={styles.lunarPickerGroup}>
                <Text style={styles.pickerLabel}>Tháng</Text>
                <TouchableOpacity
                  style={styles.dropdown}
                  onPress={() => setShowMonthPicker(!showMonthPicker)}>
                  <Text style={styles.dropdownText}>
                    Tháng {lunarMonth}
                  </Text>
                  <Text style={styles.dropdownArrow}>▼</Text>
                </TouchableOpacity>
                {showMonthPicker && (
                  <View style={styles.dropdownList}>
                    <ScrollView style={{maxHeight: 150}}>
                      {LUNAR_MONTHS.map(m => (
                        <TouchableOpacity
                          key={m}
                          style={[
                            styles.dropdownItem,
                            lunarMonth === m && styles.dropdownItemSelected,
                          ]}
                          onPress={() => {
                            setLunarMonth(m);
                            setShowMonthPicker(false);
                          }}>
                          <Text
                            style={[
                              styles.dropdownItemText,
                              lunarMonth === m && styles.dropdownItemTextSelected,
                            ]}>
                            Tháng {m}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={styles.lunarPickerGroup}>
                <Text style={styles.pickerLabel}>Ngày</Text>
                <TouchableOpacity
                  style={styles.dropdown}
                  onPress={() => setShowDayPicker(!showDayPicker)}>
                  <Text style={styles.dropdownText}>
                    Ngày {lunarDay}
                  </Text>
                  <Text style={styles.dropdownArrow}>▼</Text>
                </TouchableOpacity>
                {showDayPicker && (
                  <View style={styles.dropdownList}>
                    <ScrollView style={{maxHeight: 150}}>
                      {LUNAR_DAYS.map(d => (
                        <TouchableOpacity
                          key={d}
                          style={[
                            styles.dropdownItem,
                            lunarDay === d && styles.dropdownItemSelected,
                          ]}
                          onPress={() => {
                            setLunarDay(d);
                            setShowDayPicker(false);
                          }}>
                          <Text
                            style={[
                              styles.dropdownItemText,
                              lunarDay === d && styles.dropdownItemTextSelected,
                            ]}>
                            Ngày {d}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.leapCheckRow}
                onPress={() => setIsLeapMonth(!isLeapMonth)}
                activeOpacity={0.6}>
                <View
                  style={[
                    styles.checkbox,
                    isLeapMonth && styles.checkboxChecked,
                  ]}>
                  {isLeapMonth && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.leapCheckLabel}>Tháng nhuận</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <Text style={styles.label}>Lặp lại</Text>
        <View style={styles.chipsWrap}>
          {recurrenceOptions.map(chip => (
            <TouchableOpacity
              key={chip.value}
              style={[styles.recurChip, recurrence === chip.value && styles.recurChipSelected]}
              onPress={() => setRecurrence(chip.value)}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.recurChipText,
                  recurrence === chip.value && styles.recurChipTextSelected,
                ]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Phân loại</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContainer}>
          <TouchableOpacity
            style={[styles.chip, categoryId === null && styles.chipSelected]}
            onPress={() => setCategoryId(null)}
            activeOpacity={0.7}>
            <Icon name="close-circle-outline" size={20} />
            <Text style={[styles.chipLabel, categoryId === null && styles.chipLabelSelected]}>
              Không
            </Text>
          </TouchableOpacity>
          {categories.map(cat => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.chip,
                categoryId === cat.id && styles.chipSelected,
                categoryId === cat.id && {borderColor: cat.color},
              ]}
              onPress={() => setCategoryId(cat.id)}
              activeOpacity={0.7}>
              <Text style={styles.chipIcon}>{cat.icon}</Text>
              <Text
                style={[
                  styles.chipLabel,
                  categoryId === cat.id && styles.chipLabelSelected,
                  categoryId === cat.id && {color: cat.color},
                ]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.chip, styles.chipCreate]}
            onPress={() => setShowCatModal(true)}
            activeOpacity={0.7}>
            <Text style={styles.chipIcon}>＋</Text>
            <Text style={styles.chipLabel}>Tạo mới</Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.privateCard}>
          <View style={styles.flex1}>
            <Text style={styles.switchLabel}>Chỉ riêng tôi thấy</Text>
            <Text style={styles.privateHint}>
              Tắt = cả gia đình cùng thấy. Bật = chỉ mình bạn thấy lịch này.
            </Text>
          </View>
          <Switch
            value={isPrivate}
            onValueChange={setIsPrivate}
            trackColor={{false: Colors.border, true: Colors.primaryLight}}
            thumbColor={isPrivate ? Colors.primary : Colors.textLight}
          />
        </View>

        <View style={styles.privateCard}>
          <View style={styles.flex1}>
            <Text style={styles.switchLabel}>Cả dòng họ cùng xem</Text>
            <Text style={styles.privateHint}>
              Tắt = chỉ gia đình mình. Bật = giỗ tổ, họp mặt cả dòng họ đều thấy sự kiện này.
            </Text>
          </View>
          <Switch
            value={visibilityScope === 'group'}
            onValueChange={v => setVisibilityScope(v ? 'group' : 'family')}
            trackColor={{false: Colors.border, true: Colors.primaryLight}}
            thumbColor={visibilityScope === 'group' ? Colors.primary : Colors.textLight}
          />
        </View>

        <Text style={styles.label}>Nhắc nhở</Text>
        <View style={styles.card}>
          <View style={styles.reminderRow}>
            <Text style={styles.reminderLabel}>
              Nhắc trước {remindDaysBefore} ngày
            </Text>
            <View style={styles.sliderContainer}>
              <TouchableOpacity
                style={styles.sliderButton}
                onPress={() => setRemindDaysBefore(Math.max(0, remindDaysBefore - 1))}>
                <Text style={styles.sliderButtonText}>−</Text>
              </TouchableOpacity>
              <View style={styles.sliderTrack}>
                <View
                  style={[
                    styles.sliderFill,
                    {width: `${(remindDaysBefore / 7) * 100}%`},
                  ]}
                />
              </View>
              {[0, 1, 2, 3, 4, 5, 6, 7].map(n => (
                <TouchableOpacity
                  key={n}
                  style={styles.sliderDot}
                  onPress={() => setRemindDaysBefore(n)}>
                  <View
                    style={[
                      styles.sliderDotInner,
                      remindDaysBefore >= n && styles.sliderDotActive,
                    ]}
                  />
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.sliderButton}
                onPress={() => setRemindDaysBefore(Math.min(7, remindDaysBefore + 1))}>
                <Text style={styles.sliderButtonText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Nhắc vào sáng hôm đó</Text>
            <Switch
              value={remindMorning}
              onValueChange={setRemindMorning}
              trackColor={{
                false: Colors.border,
                true: Colors.primaryLight,
              }}
              thumbColor={remindMorning ? Colors.primary : Colors.textLight}
            />
          </View>
        </View>

        <Text style={styles.label}>Ghi chú</Text>
        <TextInput
          style={[styles.input, styles.notesInput]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Chuẩn bị mâm cúng, hoa quả..."
          placeholderTextColor={Colors.textLight}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          maxLength={500}
        />

        <Button
          title="LƯU SỰ KIỆN"
          onPress={handleSave}
          disabled={!isFormValid}
          loading={isSubmitting}
          style={styles.saveButton}
        />
        </FadeInView>
      </ScrollView>

      {/* Modal tạo phân loại mới */}
      <Modal
        visible={showCatModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCatModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Tạo phân loại mới</Text>

            <Text style={styles.pickerLabel}>Tên phân loại</Text>
            <TextInput
              style={styles.input}
              value={catName}
              onChangeText={setCatName}
              placeholder="Ví dụ: Việc nhà, Họ hàng..."
              placeholderTextColor={Colors.textLight}
              maxLength={40}
            />

            <Text style={[styles.pickerLabel, styles.modalFieldGap]}>Màu sắc</Text>
            <View style={styles.catOptionRow}>
              {CATEGORY_COLORS.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.colorDot,
                    {backgroundColor: c},
                    catColor === c && styles.colorDotSelected,
                  ]}
                  onPress={() => setCatColor(c)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Màu ${CATEGORY_COLOR_NAMES[c] ?? c}`}
                  accessibilityState={{selected: catColor === c}}
                />
              ))}
            </View>

            <Text style={[styles.pickerLabel, styles.modalFieldGap]}>Biểu tượng</Text>
            <View style={styles.catOptionRow}>
              {CATEGORY_ICONS.map(ic => (
                <TouchableOpacity
                  key={ic}
                  style={[styles.iconOption, catIcon === ic && styles.iconOptionSelected]}
                  onPress={() => setCatIcon(ic)}
                  activeOpacity={0.7}>
                  <Text style={styles.iconOptionText}>{ic}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalButtons}>
              <Button
                title="HUỶ"
                variant="ghost"
                onPress={() => setShowCatModal(false)}
                style={styles.modalButton}
              />
              <Button
                title="TẠO"
                variant="primary"
                onPress={handleCreateCategory}
                loading={catSaving}
                disabled={catSaving || catName.trim().length === 0}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.white,
  },
  cancelText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  chipsScroll: {
    marginBottom: Spacing.xs,
  },
  chipsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  recurChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recurChipSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  recurChipText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  recurChipTextSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  privateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  flex1: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  privateHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  chip: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 64,
  },
  chipSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  chipIcon: {
    fontSize: 20,
  },
  chipLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  chipLabelSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  input: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  notesInput: {
    height: 90,
    paddingTop: 12,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  radioLabel: {
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  solarPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    marginLeft: Spacing.xl,
  },
  dateArrow: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  dateArrowText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '700',
  },
  solarDateText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    paddingHorizontal: Spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.xs,
  },
  lunarPickers: {
    marginLeft: Spacing.xl,
    marginTop: Spacing.sm,
  },
  lunarPickerGroup: {
    marginBottom: Spacing.sm,
    position: 'relative',
    zIndex: 1,
  },
  pickerLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
    fontWeight: '500',
  },
  dropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  dropdownText: {
    fontSize: 14,
    color: Colors.textPrimary,
  },
  dropdownArrow: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  dropdownList: {
    position: 'absolute',
    top: 70,
    left: 0,
    right: 0,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    elevation: 5,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.12,
    shadowRadius: 8,
    zIndex: 10,
  },
  dropdownItem: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  dropdownItemSelected: {
    backgroundColor: Colors.primaryLight,
  },
  dropdownItemText: {
    fontSize: 14,
    color: Colors.textPrimary,
  },
  dropdownItemTextSelected: {
    color: Colors.primary,
    fontWeight: '600',
  },
  leapCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: Colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  checkmark: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  leapCheckLabel: {
    fontSize: 14,
    color: Colors.textPrimary,
  },
  reminderRow: {
    paddingVertical: Spacing.sm,
  },
  reminderLabel: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '500',
    marginBottom: Spacing.sm,
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sliderButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderButtonText: {
    fontSize: 18,
    color: Colors.primary,
    fontWeight: '600',
  },
  sliderTrack: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    marginHorizontal: Spacing.sm,
    position: 'relative',
  },
  sliderFill: {
    height: 4,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  sliderDot: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 1,
  },
  sliderDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  sliderDotActive: {
    backgroundColor: Colors.primary,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  switchLabel: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  saveButton: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
  // Modal tạo phân loại
  chipCreate: {
    borderStyle: 'dashed',
    borderColor: Colors.primary,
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
    maxWidth: 360,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  modalFieldGap: {
    marginTop: Spacing.md,
  },
  catOptionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: Colors.textPrimary,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  iconOptionSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  iconOptionText: {
    fontSize: 22,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  modalButton: {
    flex: 1,
  },
});
