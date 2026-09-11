import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Linking,
} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {subscriptionService, Plan} from '../../services/subscriptionService';
import {logger} from '../../utils/logger';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';
import Card from '../../components/Card';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import PressScale from '../../components/PressScale';
import Icon from '../../components/Icon';

type PaymentMethod = 'momo' | 'zalopay' | 'vnpay' | 'bank_card';

interface PaymentMethodOption {
  id: PaymentMethod;
  icon: string;
  name: string;
  description: string;
  iconBg: string;
}

const PAYMENT_METHODS: PaymentMethodOption[] = [
  {id: 'momo', icon: 'wallet-outline', name: 'MoMo', description: 'Ví điện tử MoMo', iconBg: Colors.tintRed},
  {
    id: 'zalopay',
    icon: 'phone-portrait-outline',
    name: 'ZaloPay',
    description: 'Ví điện tử ZaloPay',
    iconBg: Colors.infoLight,
  },
  {
    id: 'vnpay',
    icon: 'business-outline',
    name: 'VNPay',
    description: 'Cổng thanh toán VNPay',
    iconBg: Colors.successLight,
  },
  {
    id: 'bank_card',
    icon: 'card-outline',
    name: 'Thẻ ngân hàng',
    description: 'Visa, Mastercard, JCB',
    iconBg: Colors.secondaryLight,
  },
];

export default function PaymentMethodScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const route = useRoute<RouteProp<SettingsStackParamList, 'PaymentMethod'>>();
  const familyId = useFamilyStore(s => s.familyId);

  // Gói lấy từ tham số điều hướng (do PlansScreen truyền sang).
  const planId = route.params?.plan ?? 'premium';
  // PlansScreen đã có sẵn tên/giá thật (từ server) lúc điều hướng — dùng ngay làm giá trị khởi tạo
  // để tránh nhấp nháy "0đ" trong lúc fetch lại /subscriptions/plans bên dưới còn đang chạy.
  const {planName: navPlanName, planPrice: navPlanPrice} = route.params ?? {};
  const [plan, setPlan] = useState<Plan | null>(
    navPlanName && navPlanPrice !== undefined
      ? {id: planId, name: navPlanName, storage_gb: 0, price_vnd: navPlanPrice}
      : null,
  );
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(
    null,
  );
  const [isProcessing, setIsProcessing] = useState(false);

  // Fallback nếu backend chưa trả về plans mới
  const PLAN_FALLBACK: Record<string, Plan> = {
    basic: {id: 'basic', name: 'BASIC', storage_gb: 2, price_vnd: 129000},
    free:  {id: 'basic', name: 'BASIC', storage_gb: 2, price_vnd: 129000},
    premium: {id: 'premium', name: 'PREMIUM', storage_gb: 10, price_vnd: 179000},
    family_plus: {id: 'family_plus', name: 'FAMILY+', storage_gb: 50, price_vnd: 249000},
  };

  useEffect(() => {
    let mounted = true;
    subscriptionService
      .getPlans()
      .then(res => {
        if (!mounted) {return;}
        const plans = res.data?.data?.plans ?? [];
        const normalId = planId === 'free' ? 'basic' : planId.toLowerCase();
        const found = plans.find(
          p => p.id.toLowerCase() === normalId || p.id.toLowerCase() === planId.toLowerCase(),
        );
        setPlan(found ?? PLAN_FALLBACK[planId] ?? null);
      })
      .catch(err => {
        logger.warn('PaymentMethod: tải gói thất bại', err);
        if (mounted) {setPlan(PLAN_FALLBACK[planId] ?? null);}
      });
    return () => {
      mounted = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  const planName = plan?.name ?? planId.toUpperCase();
  const planPrice = plan?.price_vnd ?? 0;

  const handlePayment = useCallback(async () => {
    if (!selectedMethod || !familyId) {
      return;
    }

    setIsProcessing(true);
    try {
      const res = await subscriptionService.checkout({
        family_id: familyId,
        plan: planId.toLowerCase(),
        payment_method: selectedMethod,
      });

      const paymentUrl = res.data?.data?.payment_url;
      const transactionId = res.data?.data?.transaction_id;

      // Nếu cổng thanh toán trả về URL thật (MoMo/VNPay) → mở trình duyệt.
      if (paymentUrl) {
        const canOpen = await Linking.canOpenURL(paymentUrl);
        if (canOpen) {
          await Linking.openURL(paymentUrl);
        }
      }

      // Điều hướng sang màn kết quả (ở dev/mock backend tự xác nhận giao dịch).
      navigation.navigate('PaymentResult', {
        success: true,
        plan: planName,
        amount: planPrice,
        transactionId,
      });
    } catch (err: unknown) {
      logger.warn('PaymentMethod: checkout thất bại', err);
      navigation.navigate('PaymentResult', {
        success: false,
        plan: planName,
        amount: planPrice,
      });
    } finally {
      setIsProcessing(false);
    }
  }, [selectedMethod, familyId, planId, planName, planPrice, navigation]);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        <FadeInView>
        <Text style={styles.title}>Thanh toán</Text>

        <Card style={styles.planInfoCard}>
          <Text style={styles.planInfoLabel}>Gói đã chọn</Text>
          <Text style={styles.planInfoValue}>
            {planName} — {planPrice.toLocaleString('vi-VN')}đ / tháng
          </Text>
        </Card>

        <Text style={styles.sectionTitle}>
          Chọn phương thức thanh toán:
        </Text>

        {PAYMENT_METHODS.map((method, index) => (
          <ListReveal key={method.id} index={index}>
          <PressScale onPress={() => setSelectedMethod(method.id)}>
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
                <View style={[styles.methodIconCircle, {backgroundColor: method.iconBg}]}>
                  <Icon name={method.icon} size={20} color={Colors.primary} />
                </View>
                <View style={styles.methodInfo}>
                  <Text style={styles.methodName}>{method.name}</Text>
                  <Text style={styles.methodDesc}>{method.description}</Text>
                </View>
              </View>
            </Card>
          </PressScale>
          </ListReveal>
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
          <Icon name="lock-closed-outline" size={16} color={Colors.textSecondary} />
          <Text style={styles.securityText}>
            Thanh toán an toàn & bảo mật
          </Text>
        </View>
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
  methodIconCircle: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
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
  securityText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
});
