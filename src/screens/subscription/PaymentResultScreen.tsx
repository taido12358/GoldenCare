import React, {useCallback} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';

function storageGbForPlan(planName: string): number {
  const n = planName.toLowerCase();
  if (n.includes('family')) {return 50;}
  if (n.includes('premium')) {return 10;}
  return 2;
}

function formatRenewalDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export default function PaymentResultScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const route = useRoute<RouteProp<SettingsStackParamList, 'PaymentResult'>>();

  const success = route.params?.success ?? true;
  const planName = route.params?.plan ?? 'Premium';
  const storageGb = storageGbForPlan(planName);
  const renewalDate = formatRenewalDate();
  const errorMessage =
    'Có lỗi xảy ra, vui lòng thử lại hoặc chọn phương thức khác';

  // Quay về Plans (đầu SettingsStack) để thấy gói đã kích hoạt.
  const handleGoHome = useCallback(() => {
    navigation.navigate('Plans');
  }, [navigation]);

  const handleRetry = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleChangeMethod = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  if (success) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <FadeInView pop>
            <Icon name="checkmark-circle" size={80} color={Colors.success} style={styles.successIcon} />
          </FadeInView>
          <FadeInView delay={120}>
          <Text style={styles.successTitle}>
            THANH TOÁN THÀNH CÔNG!
          </Text>
          <Text style={styles.successDescription}>
            Gói {planName} đã được kích hoạt cho cả nhà!
          </Text>

          <View style={styles.detailCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Dung lượng</Text>
              <Text style={styles.detailValue}>{storageGb} GB</Text>
            </View>
            <View style={styles.detailDivider} />
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Hạn tiếp theo</Text>
              <Text style={styles.detailValue}>{renewalDate}</Text>
            </View>
            <View style={styles.detailDivider} />
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Tự động gia hạn</Text>
              <Text style={styles.detailValueGreen}>Bật</Text>
            </View>
          </View>

          <Button
            title="QUAY VỀ TRANG CHỦ"
            variant="primary"
            onPress={handleGoHome}
            style={styles.primaryButton}
          />
          </FadeInView>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <FadeInView pop>
          <Icon name="close-circle" size={80} color={Colors.danger} style={styles.failureIcon} />
        </FadeInView>
        <FadeInView delay={120}>
        <Text style={styles.failureTitle}>Thanh toán thất bại</Text>
        <Text style={styles.failureMessage}>{errorMessage}</Text>

        <View style={styles.buttonRow}>
          <Button
            title="Thử lại"
            variant="primary"
            onPress={handleRetry}
            style={styles.halfButton}
          />
          <Button
            title="Chọn phương thức khác"
            variant="outline"
            onPress={handleChangeMethod}
            style={styles.halfButton}
          />
        </View>
        </FadeInView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  successIcon: {
    marginBottom: Spacing.lg,
  },
  successTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.success,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  successDescription: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 22,
  },
  detailCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: Spacing.lg,
    width: '100%',
    marginBottom: Spacing.xl,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  detailLabel: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  detailValueGreen: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.success,
  },
  detailDivider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  primaryButton: {
    width: '100%',
  },
  failureIcon: {
    marginBottom: Spacing.lg,
  },
  failureTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.danger,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  failureMessage: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 22,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
  },
  halfButton: {
    flex: 1,
  },
});
