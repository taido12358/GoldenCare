import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {subscriptionService, Plan, Subscription} from '../../services/subscriptionService';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';
import Card from '../../components/Card';
import ProgressBar from '../../components/ProgressBar';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';

export default function PlansScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const familyId = useFamilyStore(s => s.familyId);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentSub, setCurrentSub] = useState<Subscription | null>(null);

  const fetchData = useCallback(async () => {
    if (!familyId) {
      return;
    }
    try {
      setError(null);
      const [plansRes, subRes] = await Promise.all([
        subscriptionService.getPlans(),
        subscriptionService.getCurrentSubscription(familyId),
      ]);
      setPlans(plansRes.data?.data?.plans ?? []);
      setCurrentSub(subRes.data?.data ?? null);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải gói cước';
      setError(message);
    }
  }, [familyId]);

  useEffect(() => {
    setLoading(true);
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const handleUpgrade = useCallback(
    (planId: string) => {
      navigation.navigate('PaymentMethod', {plan: planId});
    },
    [navigation],
  );

  const handleDowngrade = useCallback(() => {
    // Theo business rule: hạ cấp về Free diễn ra TỰ ĐỘNG khi hết hạn,
    // không có thao tác hạ cấp thủ công ngay (và không có grace period).
    Alert.alert(
      'Hạ cấp về Free',
      'Gói của bạn sẽ tự động chuyển về Free khi hết hạn. Ảnh cũ vẫn được giữ nguyên, chỉ không upload thêm ảnh mới khi đầy dung lượng.',
      [{text: 'Đã hiểu'}],
    );
  }, []);

  if (loading) {
    return <LoadingScreen message="Đang tải gói cước..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  const storageUsedMB = currentSub
    ? Math.round(currentSub.storage_used_bytes / (1024 * 1024))
    : 0;
  const storageLimitMB = currentSub
    ? Math.round(currentSub.storage_limit_bytes / (1024 * 1024))
    : 1024;
  const storagePercent = currentSub?.storage_percent ?? 0;
  const storagePercentDecimal = storagePercent / 100;

  const displayPlans: Plan[] =
    plans.length > 0
      ? plans
      : [
          {id: 'free', name: 'FREE', storage_gb: 1, price_vnd: 0},
          {id: 'premium', name: 'PREMIUM', storage_gb: 10, price_vnd: 29000},
          {id: 'family_plus', name: 'FAMILY+', storage_gb: 50, price_vnd: 59000},
        ];

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <Text style={styles.title}>Gói Family Cloud</Text>

        <Card style={styles.storageCard}>
          <Text style={styles.storageIcon}>💾</Text>
          <Text style={styles.storageTitle}>Dung lượng đã dùng</Text>
          <Text style={styles.storageValue}>
            {storageUsedMB} MB / {storageLimitMB} MB
          </Text>
          <ProgressBar
            progress={storagePercentDecimal}
            height={10}
            style={styles.storageProgress}
          />
          <Text style={styles.storagePercent}>{storagePercent}%</Text>
          {currentSub && (
            <Text style={styles.currentPlanLabel}>
              Gói hiện tại:{' '}
              <Text style={styles.currentPlanName}>
                {currentSub.plan.toUpperCase()}
              </Text>
            </Text>
          )}
        </Card>

        <Text style={styles.selectTitle}>Chọn gói:</Text>

        {displayPlans.map(plan => {
          const isCurrentPlan =
            currentSub?.plan.toLowerCase() === plan.id.toLowerCase();
          const features = getPlanFeatures(plan.id);

          return (
            <Card
              key={plan.id}
              style={[
                styles.planCard,
                isCurrentPlan && styles.planCardCurrent,
              ]}>
              <View style={styles.planHeader}>
                <View style={styles.planIconContainer}>
                  <Text style={styles.planIcon}>
                    {plan.id === 'free' ? '🌟' : plan.id === 'premium' ? '💎' : '👑'}
                  </Text>
                </View>
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planStorage}>
                    {plan.storage_gb} GB{plan.price_vnd > 0 ? ' — / tháng' : ' — Miễn phí'}
                  </Text>
                </View>
                {plan.price_vnd > 0 && (
                  <Text style={styles.planPrice}>
                    {plan.price_vnd.toLocaleString('vi-VN')}đ
                  </Text>
                )}
              </View>

              <View style={styles.planFeatures}>
                {features.map((feature, idx) => (
                  <Text key={idx} style={styles.featureItem}>
                    ✓ {feature}
                  </Text>
                ))}
              </View>

              {isCurrentPlan ? (
                <View style={styles.currentBadge}>
                  <Text style={styles.currentBadgeText}>GÓI HIỆN TẠI</Text>
                </View>
              ) : (
                <Button
                  title={
                    (currentSub?.plan === 'premium' ||
                      currentSub?.plan === 'family_plus') &&
                    plan.id === 'free'
                      ? 'HẠ CẤP'
                      : 'NÂNG CẤP'
                  }
                  variant={
                    plan.id === 'free' ? 'outline' : 'primary'
                  }
                  onPress={() =>
                    plan.id === 'free' && currentSub?.plan !== 'free'
                      ? handleDowngrade()
                      : handleUpgrade(plan.id)
                  }
                  style={styles.planButton}
                />
              )}
            </Card>
          );
        })}

        <View style={styles.businessNote}>
          <Text style={styles.noteText}>
            💡 Thanh toán 1 lần cho cả nhà — không tính phí từng người
          </Text>
          <Text style={styles.noteText}>
            📸 Ảnh cũ vẫn giữ nguyên khi hạ cấp, chỉ không upload thêm ảnh mới
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function getPlanFeatures(planId: string): string[] {
  switch (planId) {
    case 'free':
      return ['Timeline ảnh', 'Lịch Âm', 'Nhắc nhở cơ bản'];
    case 'premium':
      return [
        'Tất cả tính năng Free',
        'Ảnh chất lượng cao',
        'Widget không giới hạn',
        'Kho lời chúc VIP',
      ];
    case 'family_plus':
      return [
        'Tất cả tính năng Premium',
        'Video kỷ niệm',
        'Gợi ý dinh dưỡng AI',
        'Hỗ trợ ưu tiên 24/7',
      ];
    default:
      return [];
  }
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
  storageCard: {
    alignItems: 'center',
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  storageIcon: {
    fontSize: 40,
    marginBottom: Spacing.sm,
  },
  storageTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  storageValue: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  storageProgress: {
    width: '100%',
    marginBottom: Spacing.xs,
  },
  storagePercent: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  currentPlanLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  currentPlanName: {
    fontWeight: '700',
    color: Colors.primary,
  },
  selectTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  planCard: {
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  planCardCurrent: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  planIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  planIcon: {
    fontSize: 24,
  },
  planInfo: {
    flex: 1,
  },
  planName: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  planStorage: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  planPrice: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  planFeatures: {
    marginBottom: Spacing.md,
    paddingLeft: Spacing.sm,
  },
  featureItem: {
    fontSize: 14,
    color: Colors.textPrimary,
    paddingVertical: 3,
  },
  currentBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 10,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  currentBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  planButton: {
    marginTop: 0,
  },
  businessNote: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  noteText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 18,
  },
});
