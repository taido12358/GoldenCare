import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useHealthStore} from '../../store/useHealthStore';
import Card from '../../components/Card';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import FadeInView from '../../components/FadeInView';
import {getTypography} from '../../theme/typography';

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
          <Text style={styles.sectionIcon}>{icon}</Text>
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
  const user = useAuthStore(s => s.user);
  const {stepGoal, waterGoal, setStepGoal} = useHealthStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  const [stepGoalInput, setStepGoalInput] = useState(String(stepGoal));
  const [waterGoalInput, setWaterGoalInput] = useState(String(waterGoal));

  const [fontSize, setFontSize] = useState<FontSizeOption>(
    user?.font_size ?? 'large',
  );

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

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const newStepGoal = parseInt(stepGoalInput, 10);
      if (newStepGoal && newStepGoal > 0) {
        setStepGoal(newStepGoal);
      }

      Alert.alert(
        'Thành công!',
        'Đã đồng bộ cấu hình cho Ông/Bà!',
        [{text: 'OK'}],
      );
    } catch (err: unknown) {
      Alert.alert('Lỗi', 'Không thể lưu cấu hình. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }, [stepGoalInput, setStepGoal]);

  if (loading) {
    return <LoadingScreen message="Đang tải cấu hình..." />;
  }

  // Cùng thang chữ thật (theme/typography.ts) mà toàn app dùng để hiển thị —
  // xem trước ở đây khớp với những gì Ông/Bà thực sự thấy ở các màn khác.
  const previewTextSize = getTypography(fontSize).body1;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <FadeInView>
        <Text style={styles.title}>Thiết lập cho Ông Năm</Text>

        <CollapsibleSection
          icon="📷"
          title="CẤP QUYỀN"
          description="Quyền cần thiết để app hoạt động tốt"
          expanded={expandedSections.permissions}
          onToggle={() => toggleSection('permissions')}>
          <View style={styles.permRow}>
            <Text style={styles.permLabel}>📷 Camera</Text>
            <View style={styles.permStatus}>
              <Text style={styles.permValue}>
                {permissions.camera ? 'Đã cấp' : 'Chưa cấp'}
              </Text>
              <Text style={styles.permBadge}>
                {permissions.camera ? '✅' : '⚠️'}
              </Text>
            </View>
          </View>
          <Text style={styles.permExplain}>
            Camera để Ông/Bà chụp ảnh gửi cho con cháu
          </Text>

          <View style={styles.permDivider} />

          <View style={styles.permRow}>
            <Text style={styles.permLabel}>🔔 Thông báo</Text>
            <View style={styles.permStatus}>
              <Text style={styles.permValue}>
                {permissions.notification ? 'Đã cấp' : 'Chưa cấp'}
              </Text>
              <Text style={styles.permBadge}>
                {permissions.notification ? '✅' : '⚠️'}
              </Text>
            </View>
          </View>
          <Text style={styles.permExplain}>
            Thông báo để Ông/Bà không bỏ lỡ ảnh mới, lời chúc từ con cháu
          </Text>

          <View style={styles.permDivider} />

          <View style={styles.permRow}>
            <Text style={styles.permLabel}>🚶 Sức khoẻ</Text>
            <View style={styles.permStatus}>
              <Text style={styles.permValue}>
                {permissions.health ? 'Đã cấp' : 'Chưa cấp'}
              </Text>
              <Text style={styles.permBadge}>
                {permissions.health ? '✅' : '⚠️'}
              </Text>
            </View>
          </View>
          <Text style={styles.permExplain}>
            Dữ liệu sức khoẻ để đếm bước chân, theo dõi vận động
          </Text>
        </CollapsibleSection>

        <CollapsibleSection
          icon="🖼"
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
          <TouchableOpacity style={styles.photoPicker} activeOpacity={0.7}>
            <Text style={styles.photoPickerText}>
              {defaultPhotoUri ? 'Đổi ảnh mặc định' : 'Chọn ảnh mặc định'}
            </Text>
          </TouchableOpacity>
        </CollapsibleSection>

        <CollapsibleSection
          icon="💊"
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

          <TouchableOpacity style={styles.linkButton} activeOpacity={0.7}>
            <Text style={styles.linkButtonText}>Quản lý thuốc →</Text>
          </TouchableOpacity>
        </CollapsibleSection>

        <CollapsibleSection
          icon="📅"
          title="NGÀY QUAN TRỌNG"
          description="Thêm ngày giỗ, kỷ niệm cho Ông/Bà"
          expanded={expandedSections.calendar}
          onToggle={() => toggleSection('calendar')}>
          <View style={styles.calendarInfo}>
            <Text style={styles.calendarCount}>Đã có 3 ngày quan trọng</Text>
            <TouchableOpacity style={styles.linkButton} activeOpacity={0.7}>
              <Text style={styles.linkButtonText}>+ Thêm ngày giỗ, kỷ niệm...</Text>
            </TouchableOpacity>
          </View>
        </CollapsibleSection>

        <CollapsibleSection
          icon="🔤"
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
          loading={saving}
          disabled={saving}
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
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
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
