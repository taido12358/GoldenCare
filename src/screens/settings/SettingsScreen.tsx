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
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import type {RootScreenNavigationProp} from '../../navigation/types';
import Card from '../../components/Card';

type FontSizeOption = 'normal' | 'large' | 'x-large';

interface MenuItem {
  icon: string;
  label: string;
  screen: string;
  onlyGrandchild?: boolean;
}

const GRANDCHILD_MENU: MenuItem[] = [
  {icon: '👤', label: 'Hồ sơ cá nhân', screen: 'Profile'},
  {
    icon: '👨‍👩‍👧‍👦',
    label: 'Quản lý thành viên',
    screen: 'MemberManagement',
  },
  {
    icon: '⚙️',
    label: 'Thiết lập cho Ông/Bà',
    screen: 'ElderSetup',
  },
  {icon: '💾', label: 'Gói Family Cloud', screen: 'Plans'},
  {
    icon: '🔔',
    label: 'Cài đặt thông báo',
    screen: 'Notifications',
  },
  {
    icon: '🔒',
    label: 'Chính sách bảo mật',
    screen: 'PrivacyPolicy',
  },
  {icon: '❓', label: 'Trợ giúp & Hỗ trợ', screen: 'Help'},
  {icon: 'ℹ️', label: 'Về Golden Memories', screen: 'About'},
];

const ELDER_MENU: MenuItem[] = [
  {icon: '👤', label: 'Hồ sơ cá nhân', screen: 'Profile'},
];

export default function SettingsScreen() {
  const navigation = useNavigation<RootScreenNavigationProp>();
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const clearFamily = useFamilyStore(s => s.clearFamily);
  const isElder = user?.role === 'elder';

  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [fontSizeSelected, setFontSizeSelected] = useState<FontSizeOption>(
    user?.font_size ?? 'large',
  );

  const menuItems = isElder ? ELDER_MENU : GRANDCHILD_MENU;

  const handleNavigation = useCallback((screen: string) => {
    void screen;
  }, []);

  const handleLogout = useCallback(() => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất?', [
      {text: 'Huỷ', style: 'cancel'},
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => {
          logout();
          clearFamily();
          navigation.reset({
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
        <Text style={[styles.title, isElder && styles.elderTitle]}>
          Cài đặt
        </Text>

        {menuItems.map((item, idx) => (
          <TouchableOpacity
            key={idx}
            style={[styles.menuItem, isElder && styles.elderMenuItem]}
            onPress={() => handleNavigation(item.screen)}
            activeOpacity={0.6}>
            <Text style={[styles.menuIcon, isElder && styles.elderMenuIcon]}>
              {item.icon}
            </Text>
            <Text style={[styles.menuLabel, isElder && styles.elderMenuLabel]}>
              {item.label}
            </Text>
            <Text style={[styles.menuArrow, isElder && styles.elderMenuArrow]}>
              ›
            </Text>
          </TouchableOpacity>
        ))}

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
                  onPress={() => setFontSizeSelected(option.value)}>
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
                onValueChange={setNotificationEnabled}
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

        {isElder && (
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleNavigation('Help')}
            activeOpacity={0.6}>
            <Text style={styles.menuIcon}>❓</Text>
            <Text style={styles.menuLabel}>Trợ giúp</Text>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}>
          <Text style={styles.logoutButtonText}>🚪 ĐĂNG XUẤT</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Phiên bản 1.0.0</Text>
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
