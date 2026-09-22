import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {useHealthStore} from '../../store/useHealthStore';
import {useWidgetStore} from '../../store/useWidgetStore';
import {toast} from '../../store/useToastStore';
import {authService} from '../../services/authService';
import {requestNotificationPermission} from '../../services/permissionService';
import {cancelMedicationReminders} from '../../services/medicationReminderService';
import {logger} from '../../utils/logger';
import type {RootScreenNavigationProp} from '../../navigation/types';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import Icon from '../../components/Icon';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';

type FontSizeOption = 'normal' | 'large' | 'x-large';

/** Chỉ cho phép trỏ tới các route KHÔNG cần param trong SettingsStack. */
type NoParamSettingsRoute =
  | 'Profile'
  | 'MemberManagement'
  | 'FamilyGroup'
  | 'HealthSharing'
  | 'EldersToday'
  | 'MemberSetupList'
  | 'Plans'
  | 'TransactionHistory'
  | 'PrivacyPolicy';

interface MenuItem {
  icon: string;
  label: string;
  screen: NoParamSettingsRoute;
}

// Chia sẻ sức khỏe (ADR-0010/0012): mỗi người tự bật/tắt CHO CHÍNH MÌNH, không phụ thuộc role — có
// ở cả ELDER_MENU lẫn GRANDCHILD_MENU (khớp web: HealthSharingToggle hiện cho MỌI vai trò).
const ELDER_MENU: MenuItem[] = [
  {icon: 'person', label: 'Hồ sơ cá nhân', screen: 'Profile'},
  {icon: 'shield-checkmark', label: 'Chia sẻ sức khỏe', screen: 'HealthSharing'},
];

/** Hiển thị dưới Card hồ sơ ở đầu màn — không lặp lại mục "Hồ sơ cá nhân" trong danh sách. */
const GRANDCHILD_MENU: MenuItem[] = [
  {icon: 'people', label: 'Quản lý thành viên', screen: 'MemberManagement'},
  // ADR-0011 (mô hình gia đình 2 cấp) — chỉ Con cháu, không bao giờ cho Ông/Bà (ELDER_MENU không
  // có mục này) vì màn dòng họ có thể hiện thông tin gói/dung lượng (rule bất biến #2).
  {icon: 'git-network', label: 'Dòng họ', screen: 'FamilyGroup'},
  {icon: 'shield-checkmark', label: 'Chia sẻ sức khỏe', screen: 'HealthSharing'},
  // ADR-0012: tổng hợp sức khỏe MỌI ông bà trong dòng họ — không hiện thông tin thanh toán/dung
  // lượng nào nên không vi phạm rule bất biến #2, chỉ Con cháu cần xem (Ông bà không cần xem sức
  // khỏe người khác).
  {icon: 'heart', label: 'Ông bà cả họ hôm nay', screen: 'EldersToday'},
  {icon: 'settings', label: 'Thiết lập cho Ông/Bà', screen: 'MemberSetupList'},
  {icon: 'cloud', label: 'Gói Family Cloud', screen: 'Plans'},
  {icon: 'receipt', label: 'Lịch sử giao dịch', screen: 'TransactionHistory'},
  {icon: 'shield-checkmark', label: 'Quyền riêng tư và bảo mật', screen: 'PrivacyPolicy'},
];

/** Nhóm menu theo tiêu đề mục — khớp cách phân nhóm "Tài khoản" / "Khác" trong Figma mới. */
const GRANDCHILD_MENU_GROUPS: {title: string; items: MenuItem[]}[] = [
  {
    title: 'Tài khoản',
    items: GRANDCHILD_MENU.filter(i => i.screen === 'MemberManagement' || i.screen === 'FamilyGroup' || i.screen === 'HealthSharing' || i.screen === 'EldersToday' || i.screen === 'MemberSetupList'),
  },
  {
    title: 'Khác',
    items: GRANDCHILD_MENU.filter(i => i.screen === 'Plans' || i.screen === 'TransactionHistory' || i.screen === 'PrivacyPolicy'),
  },
];

export default function SettingsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const setUser = useAuthStore(s => s.setUser);
  const clearFamily = useFamilyStore(s => s.clearFamily);
  const isElder = user?.role === 'elder';

  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [fontSizeSelected, setFontSizeSelected] = useState<FontSizeOption>(
    user?.font_size ?? 'large',
  );

  const menuItems = ELDER_MENU;

  const handleNavigation = useCallback(
    (screen: NoParamSettingsRoute) => {
      navigation.navigate(screen);
    },
    [navigation],
  );

  // Đổi cỡ chữ → lưu lên server + cập nhật local ngay để áp dụng UX ông bà.
  const handleChangeFontSize = useCallback(
    async (value: FontSizeOption) => {
      setFontSizeSelected(value);
      setUser({font_size: value});
      try {
        if (user?.name && user.role) {
          await authService.updateProfile({
            name: user.name,
            role: user.role,
            font_size: value,
          });
        }
      } catch (err: unknown) {
        logger.warn('SettingsScreen: lưu cỡ chữ thất bại', err);
      }
    },
    [setUser, user?.name, user?.role],
  );

  const handleToggleNotification = useCallback(async (value: boolean) => {
    if (value) {
      const granted = await requestNotificationPermission();
      setNotificationEnabled(granted);
      if (!granted) {
        toast.warning('Chưa bật được thông báo — vui lòng cho phép trong Cài đặt hệ thống.');
      }
    } else {
      setNotificationEnabled(false);
    }
  }, []);

  const handleLogout = useCallback(() => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất?', [
      {text: 'Huỷ', style: 'cancel'},
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => {
          void cancelMedicationReminders();
          logout();
          clearFamily();
          useHealthStore.getState().clearHealth();
          useWidgetStore.getState().clearWidget();
          // SettingsScreen nằm sâu 2 cấp (SettingsStack → MainTab → RootStack);
          // reset phải thực hiện trên RootStack mới quay về luồng Auth được.
          const rootNav = navigation
            .getParent()
            ?.getParent() as RootScreenNavigationProp | undefined;
          rootNav?.reset({
            index: 0,
            routes: [
              {name: 'Auth', state: {index: 0, routes: [{name: 'PhoneInput'}]}},
            ],
          });
        },
      },
    ]);
  }, [logout, clearFamily, navigation]);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isElder && styles.elderScrollContent,
        ]}>
        <FadeInView>
        <Text style={[styles.title, isElder && styles.elderTitle]}>
          Cài đặt
        </Text>

        {!isElder && (
          <Card
            style={styles.profileCard}
            onPress={() => handleNavigation('Profile')}>
            <Avatar uri={user?.avatar_url} name={user?.name ?? '?'} size={56} />
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user?.name ?? 'Người dùng'}</Text>
              <Text style={styles.profileHint}>Xem hồ sơ cá nhân</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </Card>
        )}

        {isElder
          ? menuItems.map((item, idx) => (
              <ListReveal key={idx} index={idx}>
                <TouchableOpacity
                  style={[styles.menuItem, styles.elderMenuItem]}
                  onPress={() => handleNavigation(item.screen)}
                  activeOpacity={0.6}>
                  <Icon name={item.icon} size={28} color={Colors.primary} style={styles.elderMenuIcon} />
                  <Text style={[styles.menuLabel, styles.elderMenuLabel]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.menuArrow, styles.elderMenuArrow]}>
                    ›
                  </Text>
                </TouchableOpacity>
              </ListReveal>
            ))
          : GRANDCHILD_MENU_GROUPS.map(group => (
              <View key={group.title} style={styles.menuGroup}>
                <Text style={styles.menuGroupTitle}>{group.title}</Text>
                {group.items.map((item, idx) => (
                  <ListReveal key={item.screen} index={idx}>
                    <Card
                      style={styles.menuItemCard}
                      onPress={() => handleNavigation(item.screen)}>
                      <View style={styles.menuIconCircle}>
                        <Icon name={item.icon} size={20} color={Colors.primary} />
                      </View>
                      <Text style={styles.menuLabel}>{item.label}</Text>
                      <Text style={styles.menuArrow}>›</Text>
                    </Card>
                  </ListReveal>
                ))}
              </View>
            ))}

        {isElder && (
          <Card style={styles.elderSection}>
            <View style={[styles.toggleLabelRow, styles.elderSectionTitleRow]}>
              <Icon name="text" size={24} color={Colors.primary} />
              <Text style={styles.elderSectionTitleText}>Cỡ chữ</Text>
            </View>
            <View style={styles.fontSizeRow}>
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
                    styles.fontSizeOption,
                    fontSizeSelected === option.value &&
                      styles.fontSizeOptionActive,
                  ]}
                  onPress={() => handleChangeFontSize(option.value)}>
                  <Text
                    style={[
                      styles.fontSizeOptionText,
                      fontSizeSelected === option.value &&
                        styles.fontSizeOptionTextActive,
                    ]}>
                    ○ {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        )}

        {isElder && (
          <Card style={styles.elderSection}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLabelRow}>
                <Icon name="notifications" size={24} color={Colors.primary} />
                <Text style={styles.toggleLabel}>Thông báo</Text>
              </View>
              <Switch
                value={notificationEnabled}
                onValueChange={handleToggleNotification}
                trackColor={{
                  false: Colors.border,
                  true: Colors.primaryLight,
                }}
                thumbColor={
                  notificationEnabled ? Colors.primary : Colors.textLight
                }
              />
            </View>
          </Card>
        )}

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}>
          <Icon name="log-out-outline" size={18} color={Colors.danger} style={styles.logoutIcon} />
          <Text style={styles.logoutButtonText}>ĐĂNG XUẤT</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Phiên bản 1.0.0</Text>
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
  elderScrollContent: {
    padding: Spacing.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },
  elderTitle: {
    fontSize: 30,
    marginBottom: Spacing.xl,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  elderMenuItem: {
    padding: Spacing.lg,
    borderRadius: 16,
    marginBottom: Spacing.md,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  profileInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  profileHint: {
    fontSize: 13,
    color: Colors.textLight,
    marginTop: 2,
  },
  menuGroup: {
    marginBottom: Spacing.sm,
  },
  menuGroupTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  menuItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  menuIconCircle: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.md,
    backgroundColor: Colors.primaryLight,
  },
  elderMenuIcon: {
    marginRight: Spacing.lg,
  },
  menuLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    flex: 1,
  },
  elderMenuLabel: {
    fontSize: 20,
  },
  menuArrow: {
    fontSize: 22,
    color: Colors.textLight,
  },
  elderMenuArrow: {
    fontSize: 30,
  },
  elderSection: {
    marginBottom: Spacing.md,
  },
  elderSectionTitleRow: {
    marginBottom: Spacing.md,
  },
  elderSectionTitleText: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  toggleLabel: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  fontSizeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  fontSizeOption: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  fontSizeOptionActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  fontSizeOptionText: {
    fontSize: 18,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  fontSizeOptionTextActive: {
    color: Colors.primaryDark,
  },
  logoutButton: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: Spacing.md,
    marginTop: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  logoutIcon: {
    marginRight: Spacing.sm,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.danger,
  },
  versionText: {
    fontSize: 13,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
