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
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';

type FontSizeOption = 'normal' | 'large' | 'x-large';

/** Chỉ cho phép trỏ tới các route KHÔNG cần param trong SettingsStack. */
type NoParamSettingsRoute =
  | 'Profile'
  | 'MemberManagement'
  | 'MemberSetupList'
  | 'Plans'
  | 'TransactionHistory'
  | 'PrivacyPolicy';

interface MenuItem {
  icon: string;
  label: string;
  screen: NoParamSettingsRoute;
  iconBg: string;
}

const ELDER_MENU: MenuItem[] = [
  {icon: '👤', label: 'Hồ sơ cá nhân', screen: 'Profile', iconBg: Colors.primaryLight},
];

/** Hiển thị dưới Card hồ sơ ở đầu màn — không lặp lại mục "Hồ sơ cá nhân" trong danh sách. */
const GRANDCHILD_MENU: MenuItem[] = [
  {icon: '👨‍👩‍👧‍👦', label: 'Quản lý thành viên', screen: 'MemberManagement', iconBg: Colors.infoLight},
  {icon: '⚙️', label: 'Thiết lập cho Ông/Bà', screen: 'MemberSetupList', iconBg: Colors.tintCyan},
  {icon: '💾', label: 'Gói Family Cloud', screen: 'Plans', iconBg: Colors.tintBlue},
  {icon: '🧾', label: 'Lịch sử giao dịch', screen: 'TransactionHistory', iconBg: Colors.successLight},
  {icon: '🔒', label: 'Chính sách bảo mật', screen: 'PrivacyPolicy', iconBg: Colors.warningLight},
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

  const menuItems = isElder ? ELDER_MENU : GRANDCHILD_MENU;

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

        {menuItems.map((item, idx) =>
          isElder ? (
            <ListReveal key={idx} index={idx}>
              <TouchableOpacity
                style={[styles.menuItem, styles.elderMenuItem]}
                onPress={() => handleNavigation(item.screen)}
                activeOpacity={0.6}>
                <Text style={[styles.menuIcon, styles.elderMenuIcon]}>
                  {item.icon}
                </Text>
                <Text style={[styles.menuLabel, styles.elderMenuLabel]}>
                  {item.label}
                </Text>
                <Text style={[styles.menuArrow, styles.elderMenuArrow]}>
                  ›
                </Text>
              </TouchableOpacity>
            </ListReveal>
          ) : (
            <ListReveal key={idx} index={idx}>
              <Card
                style={styles.menuItemCard}
                onPress={() => handleNavigation(item.screen)}>
                <View style={[styles.menuIconCircle, {backgroundColor: item.iconBg}]}>
                  <Text style={styles.menuIconInCircle}>{item.icon}</Text>
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuArrow}>›</Text>
              </Card>
            </ListReveal>
          ),
        )}

        {isElder && (
          <Card style={styles.elderSection}>
            <Text style={styles.elderSectionTitle}>🔤 Cỡ chữ</Text>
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
              <Text style={styles.toggleLabel}>🔔 Thông báo</Text>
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
          <Text style={styles.logoutButtonText}>🚪 ĐĂNG XUẤT</Text>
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
  menuItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  menuIconCircle: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.md,
  },
  menuIconInCircle: {
    fontSize: 20,
  },
  menuIcon: {
    fontSize: 22,
    marginRight: Spacing.md,
  },
  elderMenuIcon: {
    fontSize: 28,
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
  elderSectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: Spacing.md,
    marginTop: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.danger,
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
