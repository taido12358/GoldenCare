import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
} from 'react-native';
import {
  useNavigation,
  useRoute,
  type CompositeNavigationProp,
  type RouteProp,
} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import Card from '../../components/Card';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import FadeInView from '../../components/FadeInView';
import {getTypography} from '../../theme/typography';
import {toast} from '../../store/useToastStore';
import type {SettingsStackParamList, MainTabParamList} from '../../navigation/AppNavigator';
import {calendarService} from '../../services/calendarService';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';

/** Điều hướng cần đi tới HealthTab (Quản lý thuốc) và CalendarTab (Thêm ngày giỗ)
 * từ 1 màn nằm trong SettingsStack — giống pattern đã dùng ở GlobalSearchScreen. */
type ElderSetupNavigationProp = CompositeNavigationProp<
  NativeStackNavigationProp<SettingsStackParamList, 'ElderSetup'>,
  BottomTabNavigationProp<MainTabParamList>
>;

type FontSizeOption = 'normal' | 'large' | 'x-large';

interface CollapsibleSectionProps {
  icon: string;
  title: string;
  description: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function CollapsibleSection({
  icon,
  title,
  description,
  expanded,
  onToggle,
  children,
}: CollapsibleSectionProps) {
  return (
    <Card style={styles.sectionCard}>
      <TouchableOpacity
        style={styles.sectionHeader}
        onPress={onToggle}
        activeOpacity={0.7}>
        <View style={styles.sectionHeaderLeft}>
          <Icon name={icon} color={Colors.primary} size={22} style={styles.sectionIcon} />
          <View style={styles.sectionTitleArea}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <Text style={styles.sectionDesc}>{description}</Text>
          </View>
        </View>
        <Text style={styles.expandIcon}>{expanded ? '▼' : '▶'}</Text>
      </TouchableOpacity>
      {expanded && <View style={styles.sectionBody}>{children}</View>}
    </Card>
  );
}

export default function ElderSetupScreen() {
  const {params} = useRoute<RouteProp<SettingsStackParamList, 'ElderSetup'>>();
  const {elderId, elderName} = params;
  const navigation = useNavigation<ElderSetupNavigationProp>();
  const familyId = useFamilyStore(s => s.familyId);

  const [loading, setLoading] = useState(true);
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    permissions: false,
    widget: false,
    health: false,
    calendar: false,
    display: false,
  });

  const [permissions] = useState({
    camera: false,
    notification: true,
    health: false,
  });

  const [widgetEnabled, setWidgetEnabled] = useState(true);
  const [defaultPhotoUri] = useState<string | null>(null);

  // Chưa có API đọc/ghi mục tiêu sức khoẻ của MỘT thành viên khác (server chỉ hỗ trợ
  // PUT /health/records/:date cho chính người gọi — xem server/src/routes/health.ts). Trước đây
  // màn này seed từ + lưu thẳng vào useHealthStore của CHÍNH người đang cấu hình (Con cháu), tức
  // Con cháu bấm "Lưu" ở đây vô tình ghi đè mục tiêu bước chân/nước của chính mình chứ không phải
  // của Ông/Bà đang chọn. Bỏ seed + bỏ ghi cho tới khi có API đúng theo `elderId`.
  const [stepGoalInput, setStepGoalInput] = useState('');
  const [waterGoalInput, setWaterGoalInput] = useState('');

  const [fontSize, setFontSize] = useState<FontSizeOption>('large');

  // Số ngày giỗ/kỷ niệm thật của gia đình — trước đây hardcode "3" giả làm số liệu thật
  // (cùng lỗi với tiến độ thiết lập giả ở MemberListScreen). Chưa có endpoint đếm tổng, nên
  // lấy từ /events/upcoming?days=400 (đủ phủ 1 năm sự kiện lặp hằng năm) và đếm số sự kiện
  // (event.id) khác nhau — xấp xỉ thật, không phải số bịa.
  const [importantDatesCount, setImportantDatesCount] = useState<number | null>(null);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!familyId) {
      return;
    }
    let cancelled = false;
    calendarService
      .getUpcomingEvents(familyId, 400)
      .then(res => {
        if (cancelled || !res.data.success) {
          return;
        }
        const distinctIds = new Set(res.data.data.events.map(e => e.id));
        setImportantDatesCount(distinctIds.size);
      })
      .catch(() => {
        // Chỉ là số tham khảo hiển thị trong mục đã thu gọn — lỗi thì bỏ qua, không chặn màn.
      });
    return () => {
      cancelled = true;
    };
  }, [familyId]);

  const handleSave = useCallback(async () => {
    // Chưa có API lưu cấu hình theo elderId thật (xem ghi chú ở khai báo stepGoalInput/
    // waterGoalInput bên trên) — báo rõ cho Con cháu thay vì giả vờ đã lưu.
    toast.error('Chưa hỗ trợ lưu cấu hình từ xa cho Ông/Bà — tính năng đang phát triển.');
  }, []);

  const handleChoosePhoto = useCallback(() => {
    // Ảnh widget lấy tự động từ ảnh kỷ niệm mới nhất của gia đình (xem widgetService.
    // getWidgetData) — chưa có API lưu "ảnh mặc định" riêng khi chưa có kỷ niệm nào
    // (server/src/routes/widget.ts hiện chỉ có GET, không có route ghi). Báo rõ thay vì
    // giả vờ đã đổi ảnh.
    toast.error('Chưa hỗ trợ đổi ảnh mặc định cho widget — tính năng đang phát triển.');
  }, []);

  const handleManageMedication = useCallback(() => {
    // MedicationManagerScreen nhận elderId qua route params và ưu tiên nó khi chọn Ông/Bà
    // đang quản lý (đã sửa lỗi bỏ qua param này — trước đây luôn mặc định elders[0]).
    navigation.navigate('HealthTab', {
      screen: 'MedicationManager',
      params: {elderId},
    });
  }, [navigation, elderId]);

  const handleAddImportantDate = useCallback(() => {
    navigation.navigate('CalendarTab', {screen: 'AddEvent'});
  }, [navigation]);

  if (loading) {
    return <LoadingScreen message="Đang tải cấu hình..." />;
  }

  // Cùng thang chữ thật (theme/typography.ts) mà toàn app dùng để hiển thị —
  // xem trước ở đây khớp với những gì Ông/Bà thực sự thấy ở các màn khác.
  const previewTextSize = getTypography(fontSize).body1;

  return (
    <View style={styles.container}>
      <ScreenHeader title={`Thiết lập cho ${elderName}`} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <FadeInView>
        <CollapsibleSection
          icon="camera-outline"
          title="CẤP QUYỀN"
          description="Quyền cần thiết để app hoạt động tốt"
          expanded={expandedSections.permissions}
          onToggle={() => toggleSection('permissions')}>
          <View style={styles.permRow}>
            <Text style={styles.permLabel}>
              <Icon name="camera-outline" color={Colors.textPrimary} size={15} /> Camera
            </Text>
            <View style={styles.permStatus}>
              <Text style={styles.permValue}>
                {permissions.camera ? 'Đã cấp' : 'Chưa cấp'}
              </Text>
              <Icon
                name={permissions.camera ? 'checkmark-circle' : 'warning-outline'}
                color={permissions.camera ? Colors.success : Colors.warning}
                size={16}
                style={styles.permBadge}
              />
            </View>
          </View>
          <Text style={styles.permExplain}>
            Camera để Ông/Bà chụp ảnh gửi cho con cháu
          </Text>

          <View style={styles.permDivider} />

          <View style={styles.permRow}>
            <Text style={styles.permLabel}>
              <Icon name="notifications-outline" color={Colors.textPrimary} size={15} /> Thông báo
            </Text>
            <View style={styles.permStatus}>
              <Text style={styles.permValue}>
                {permissions.notification ? 'Đã cấp' : 'Chưa cấp'}
              </Text>
              <Icon
                name={permissions.notification ? 'checkmark-circle' : 'warning-outline'}
                color={permissions.notification ? Colors.success : Colors.warning}
                size={16}
                style={styles.permBadge}
              />
            </View>
          </View>
          <Text style={styles.permExplain}>
            Thông báo để Ông/Bà không bỏ lỡ ảnh mới, lời chúc từ con cháu
          </Text>

          <View style={styles.permDivider} />

          <View style={styles.permRow}>
            <Text style={styles.permLabel}>
              <Icon name="walk-outline" color={Colors.textPrimary} size={15} /> Sức khoẻ
            </Text>
            <View style={styles.permStatus}>
              <Text style={styles.permValue}>
                {permissions.health ? 'Đã cấp' : 'Chưa cấp'}
              </Text>
              <Icon
                name={permissions.health ? 'checkmark-circle' : 'warning-outline'}
                color={permissions.health ? Colors.success : Colors.warning}
                size={16}
                style={styles.permBadge}
              />
            </View>
          </View>
          <Text style={styles.permExplain}>
            Dữ liệu sức khoẻ để đếm bước chân, theo dõi vận động
          </Text>
        </CollapsibleSection>

        <CollapsibleSection
          icon="image-outline"
          title="WIDGET"
          description="Widget hiển thị ảnh và lời chúc trên màn hình Ông Bà"
          expanded={expandedSections.widget}
          onToggle={() => toggleSection('widget')}>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Bật widget</Text>
            <Switch
              value={widgetEnabled}
              onValueChange={setWidgetEnabled}
              trackColor={{
                false: Colors.border,
                true: Colors.primaryLight,
              }}
              thumbColor={widgetEnabled ? Colors.primary : Colors.textLight}
            />
          </View>
          <TouchableOpacity
            style={styles.photoPicker}
            activeOpacity={0.7}
            onPress={handleChoosePhoto}>
            <Text style={styles.photoPickerText}>
              {defaultPhotoUri ? 'Đổi ảnh mặc định' : 'Chọn ảnh mặc định'}
            </Text>
          </TouchableOpacity>
        </CollapsibleSection>

        <CollapsibleSection
          icon="medkit-outline"
          title="NHẮC NHỞ SỨC KHOẺ"
          description="Mục tiêu bước chân, nước uống và thuốc"
          expanded={expandedSections.health}
          onToggle={() => toggleSection('health')}>
          <Text style={styles.inputLabel}>Mục tiêu bước chân (bước)</Text>
          <TextInput
            style={styles.input}
            value={stepGoalInput}
            onChangeText={setStepGoalInput}
            keyboardType="number-pad"
            placeholder="5000"
            placeholderTextColor={Colors.textLight}
          />

          <Text style={styles.inputLabel}>Mục tiêu nước (ml)</Text>
          <TextInput
            style={styles.input}
            value={waterGoalInput}
            onChangeText={setWaterGoalInput}
            keyboardType="number-pad"
            placeholder="2000"
            placeholderTextColor={Colors.textLight}
          />

          <TouchableOpacity
            style={styles.linkButton}
            activeOpacity={0.7}
            onPress={handleManageMedication}>
            <Text style={styles.linkButtonText}>Quản lý thuốc →</Text>
          </TouchableOpacity>
        </CollapsibleSection>

        <CollapsibleSection
          icon="calendar-outline"
          title="NGÀY QUAN TRỌNG"
          description="Thêm ngày giỗ, kỷ niệm cho Ông/Bà"
          expanded={expandedSections.calendar}
          onToggle={() => toggleSection('calendar')}>
          <View style={styles.calendarInfo}>
            <Text style={styles.calendarCount}>
              {importantDatesCount === null
                ? 'Đang tải số ngày quan trọng...'
                : `Đã có ${importantDatesCount} ngày quan trọng trong 1 năm tới`}
            </Text>
            <TouchableOpacity
              style={styles.linkButton}
              activeOpacity={0.7}
              onPress={handleAddImportantDate}>
              <Text style={styles.linkButtonText}>+ Thêm ngày giỗ, kỷ niệm...</Text>
            </TouchableOpacity>
          </View>
        </CollapsibleSection>

        <CollapsibleSection
          icon="text-outline"
          title="GIAO DIỆN"
          description="Cỡ chữ và giao diện hiển thị"
          expanded={expandedSections.display}
          onToggle={() => toggleSection('display')}>
          <Text style={styles.fontSizeLabel}>Cỡ chữ:</Text>
          <View style={styles.fontSizeOptions}>
            {(
              [
                {value: 'normal', label: 'Nhỏ'},
                {value: 'large', label: 'Vừa'},
                {value: 'x-large', label: 'To'},
              ] as const
            ).map(option => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.fontSizeChip,
                  fontSize === option.value && styles.fontSizeChipActive,
                ]}
                onPress={() => setFontSize(option.value)}>
                <Text
                  style={[
                    styles.fontSizeChipText,
                    fontSize === option.value &&
                      styles.fontSizeChipTextActive,
                  ]}>
                  ○ {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewLabel}>Xem trước:</Text>
            <Text style={[styles.previewText, {fontSize: previewTextSize}]}>
              Chào Ông/Bà! Đây là cỡ chữ {fontSize === 'normal' ? 'Nhỏ' : fontSize === 'large' ? 'Vừa' : 'To'}.
            </Text>
          </View>
        </CollapsibleSection>

        <Button
          title="LƯU CẤU HÌNH"
          variant="primary"
          onPress={handleSave}
          style={styles.saveButton}
        />
        </FadeInView>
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
    paddingBottom: Spacing.xxl,
  },
  sectionCard: {
    marginBottom: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  sectionIcon: {
    fontSize: 22,
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  sectionTitleArea: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  expandIcon: {
    fontSize: 18,
    color: Colors.textSecondary,
    marginLeft: Spacing.sm,
  },
  sectionBody: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  permLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  permStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  permValue: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  permBadge: {
    fontSize: 16,
  },
  permExplain: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    fontStyle: 'italic',
  },
  permDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  photoPicker: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 10,
    padding: Spacing.md,
    alignItems: 'center',
  },
  photoPickerText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primaryDark,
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
  linkButton: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 10,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  linkButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  calendarInfo: {
    alignItems: 'center',
  },
  calendarCount: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  fontSizeLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  fontSizeOptions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  fontSizeChip: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  fontSizeChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  fontSizeChipText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  fontSizeChipTextActive: {
    color: Colors.primaryDark,
  },
  previewBox: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  previewLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    fontWeight: '600',
  },
  previewText: {
    color: Colors.textPrimary,
  },
  saveButton: {
    marginTop: Spacing.lg,
  },
});
