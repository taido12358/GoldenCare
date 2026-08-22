import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {AuthScreenNavigationProp} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import Card from '../../components/Card';
import Logo from '../../components/Logo';
import FadeInView from '../../components/FadeInView';

export default function RoleSelectionScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const [selectedRole, setSelectedRole] = useState<
    'grandchild' | 'elder' | null
  >(null);

  const handleContinue = () => {
    if (!selectedRole) {
      return;
    }
    navigation.navigate('CompleteProfile', {
      role: selectedRole,
      fontSize: selectedRole === 'elder' ? 'x-large' : 'normal',
    });
  };

  const isElder = selectedRole === 'elder';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <FadeInView style={styles.container}>
          <Logo size={72} style={styles.logo} />
          <Text style={styles.title}>Chào mừng đến với</Text>
          <Text style={styles.brandName}>Golden Memories!</Text>
          <Text style={styles.subtitle}>Bạn là ai trong gia đình?</Text>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setSelectedRole('grandchild')}
            style={styles.cardWrapper}>
            <Card
              style={[
                styles.roleCard,
                selectedRole === 'grandchild' && styles.roleCardSelected,
                isElder && styles.roleCardLarge,
              ]}>
              <Text
                style={[
                  styles.roleIcon,
                  isElder && styles.roleIconLarge,
                ]}>
                👨‍💼
              </Text>
              <Text
                style={[
                  styles.roleTitle,
                  isElder && styles.roleTitleLarge,
                ]}>
                TÔI LÀ CON CHÁU
              </Text>
              <Text
                style={[
                  styles.roleDescription,
                  isElder && styles.roleDescriptionLarge,
                ]}>
                Người thiết lập & quản lý{'\n'}cho Ông Bà
              </Text>
            </Card>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setSelectedRole('elder')}
            style={styles.cardWrapper}>
            <Card
              style={[
                styles.roleCard,
                selectedRole === 'elder' && styles.roleCardSelected,
                isElder && styles.roleCardLarge,
              ]}>
              <Text
                style={[
                  styles.roleIcon,
                  isElder && styles.roleIconLarge,
                ]}>
                👴
              </Text>
              <Text
                style={[
                  styles.roleTitle,
                  isElder && styles.roleTitleLarge,
                ]}>
                TÔI LÀ ÔNG BÀ
              </Text>
              <Text
                style={[
                  styles.roleDescription,
                  isElder && styles.roleDescriptionLarge,
                ]}>
                Người dùng — Đơn giản,{'\n'}dễ dùng, chữ to
              </Text>
            </Card>
          </TouchableOpacity>

          <View style={styles.buttonContainer}>
            <Button
              title="Tiếp tục"
              onPress={handleContinue}
              disabled={selectedRole === null}
              variant="primary"
            />
          </View>
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.xl,
    alignItems: 'center',
  },
  logo: {
    borderRadius: 20,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 18,
    fontWeight: '400',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  brandName: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  cardWrapper: {
    width: '100%',
    marginBottom: Spacing.md,
  },
  roleCard: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  roleCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  roleCardLarge: {
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  roleIcon: {
    fontSize: 48,
    marginBottom: Spacing.sm,
  },
  roleIconLarge: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  roleTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  roleTitleLarge: {
    fontSize: 24,
    marginBottom: Spacing.sm,
  },
  roleDescription: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  roleDescriptionLarge: {
    fontSize: 18,
    lineHeight: 26,
  },
  buttonContainer: {
    width: '100%',
    marginTop: Spacing.lg,
  },
});
