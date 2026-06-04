import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {subscriptionService} from '../../services/subscriptionService';
import Card from '../../components/Card';
import Button from '../../components/Button';

type PaymentMethod = 'momo' | 'zalopay' | 'vnpay' | 'bank_card';

interface PaymentMethodOption {
  id: PaymentMethod;
  icon: string;
  name: string;
  description: string;
}

const PAYMENT_METHODS: PaymentMethodOption[] = [
  {id: 'momo', icon: '💰', name: 'MoMo', description: 'Ví điện tử MoMo'},
  {
    id: 'zalopay',
    icon: '💰',
    name: 'ZaloPay',
    description: 'Ví điện tử ZaloPay',
  },
  {
    id: 'vnpay',
    icon: '💰',
    name: 'VNPay',
    description: 'Cổng thanh toán VNPay',
  },
  {
    id: 'bank_card',
    icon: '💳',
    name: 'Thẻ ngân hàng',
    description: 'Visa, Mastercard, JCB',
  },
];

export default function PaymentMethodScreen() {
  const familyId = useFamilyStore(s => s.familyId);
  const [selectedPlan] = useState('Premium');
  const [planPrice] = useState(29000);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(
    null,
  );
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePayment = useCallback(async () => {
    if (!selectedMethod || !familyId) {
      return;
    }

    setIsProcessing(true);
    try {
      await subscriptionService.checkout({
        family_id: familyId,
        plan: selectedPlan.toLowerCase(),
        payment_method: selectedMethod,
      });

      Alert.alert(
        'Thanh toán',
        'Đang chuyển đến cổng thanh toán...',
        [{text: 'OK'}],
      );
    } catch (err: unknown) {
      Alert.alert(
        'Lỗi thanh toán',
        'Không thể tạo giao dịch. Vui lòng thử lại.',
      );
    } finally {
      setIsProcessing(false);
    }
  }, [selectedMethod, selectedPlan, familyId]);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Thanh toán</Text>

        <Card style={styles.planInfoCard}>
          <Text style={styles.planInfoLabel}>Gói đã chọn</Text>
          <Text style={styles.planInfoValue}>
            {selectedPlan} — {planPrice.toLocaleString('vi-VN')}đ / tháng
          </Text>
        </Card>

        <Text style={styles.sectionTitle}>
          Chọn phương thức thanh toán:
        </Text>

        {PAYMENT_METHODS.map(method => (
          <TouchableOpacity
            key={method.id}
            activeOpacity={0.7}
            onPress={() => setSelectedMethod(method.id)}>
            <Card
              style={[
                styles.methodCard,
                selectedMethod === method.id && styles.methodCardSelected,
              ]}>
              <View style={styles.methodRow}>
                <View
                  style={[
                    styles.radio,
                    selectedMethod === method.id && styles.radioSelected,
                  ]}>
                  {selectedMethod === method.id && (
                    <View style={styles.radioInner} />
                  )}
                </View>
                <Text style={styles.methodIcon}>{method.icon}</Text>
                <View style={styles.methodInfo}>
                  <Text style={styles.methodName}>{method.name}</Text>
                  <Text style={styles.methodDesc}>{method.description}</Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        ))}

        <Button
          title={`THANH TOÁN ${planPrice.toLocaleString('vi-VN')}đ →`}
          variant="primary"
          onPress={handlePayment}
          loading={isProcessing}
          disabled={!selectedMethod || isProcessing}
          style={styles.payButton}
        />

        <View style={styles.securityBadge}>
          <Text style={styles.securityIcon}>🔒</Text>
          <Text style={styles.securityText}>
            Thanh toán an toàn & bảo mật
          </Text>
        </View>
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
    marginBottom: Spacing.md,
  },
  planInfoCard: {
    marginBottom: Spacing.lg,
    backgroundColor: Colors.primaryLight,
  },
  planInfoLabel: {
    fontSize: 13,
    color: Colors.primaryDark,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  planInfoValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  methodCard: {
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  methodCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  radioSelected: {
    borderColor: Colors.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  methodIcon: {
    fontSize: 28,
    marginRight: Spacing.md,
  },
  methodInfo: {
    flex: 1,
  },
  methodName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  methodDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  payButton: {
    marginTop: Spacing.lg,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  securityIcon: {
    fontSize: 16,
  },
  securityText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
});
