import React, {useCallback} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';

interface PaymentResultScreenProps {
  success?: boolean;
  planName?: string;
  storageGb?: number;
  renewalDate?: string;
  errorMessage?: string;
}

export default function PaymentResultScreen({
  success = true,
  planName = 'Premium',
  storageGb = 10,
  renewalDate = '04/07/2026',
  errorMessage = 'Có lỗi xảy ra, vui lòng thử lại hoặc chọn phương thức khác',
}: PaymentResultScreenProps) {
  const handleGoHome = useCallback(() => {}, []);

  const handleRetry = useCallback(() => {}, []);

  const handleChangeMethod = useCallback(() => {}, []);

  if (success) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.successIcon}>✅</Text>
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
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.failureIcon}>❌</Text>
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
    fontSize: 80,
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
    fontSize: 80,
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
