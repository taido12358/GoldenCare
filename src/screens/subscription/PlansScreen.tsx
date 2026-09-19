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
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {formatBytes} from '../../utils/formatBytes';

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
      setError(getFriendlyErrorMessage(err, 'Không thể tải gói cước'));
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
    (planId: string, planName: string, planPrice: number) => {
      navigation.navigate('PaymentMethod', {plan: planId, planName, planPrice});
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

  // Bug thật: trước đây hiện số MB nguyên thô không định dạng (vd "0 MB / 10240 MB" cho gói
  // Premium 10GB) — không có dấu phân cách nghìn, không tự đổi đơn vị KB/MB/GB, khác hẳn màn
  // GrandchildHomeScreen.tsx hiển thị CÙNG dữ liệu dung lượng nhưng dùng formatBytes() đúng chuẩn
  // (đã tách thành utils/formatBytes.ts dùng chung cho cả 2 màn).
  const storageUsedLabel = formatBytes(currentSub?.storage_used_bytes ?? 0);
  const storageLimitLabel = formatBytes(currentSub?.storage_limit_bytes ?? 1024 * 1024 * 1024);
  const storagePercent = currentSub?.storage_percent ?? 0;
  const storagePercentDecimal = storagePercent / 100;

  // Chuẩn hoá plan ID: backend cũ dùng 'free', mới dùng 'basic'
  const normalizePlanId = (id: string) =>
    id === 'free' ? 'basic' : id.toLowerCase();

  const displayPlans: Plan[] =
    plans.length > 0
      ? plans.map(p => ({...p, id: normalizePlanId(p.id)}))
      : [
          {id: 'basic', name: 'BASIC', storage_gb: 2, price_vnd: 129000},
          {id: 'premium', name: 'PREMIUM', storage_gb: 10, price_vnd: 179000},
          {id: 'family_plus', name: 'FAMILY+', storage_gb: 50, price_vnd: 249000},
        ];

  const currentPlanNorm = currentSub
    ? normalizePlanId(currentSub.plan)
    : null;

  return (
    <View style={styles.container}>
      <ScreenHeader title="Gói Family Cloud" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        <Card style={styles.storageCard}>
          <View style={styles.storageRow}>
            <Icon name="cloud-outline" size={32} color={Colors.primary} />
            <View style={styles.storageInfo}>
              <Text style={styles.storageTitle}>Dung lượng đã dùng</Text>
              <Text style={styles.storageValue}>
                {storageUsedLabel} / {storageLimitLabel}
              </Text>
            </View>
            {currentSub && (
              <View style={styles.currentPlanBadge}>
                <Text style={styles.currentPlanBadgeText}>
                  {/* .toUpperCase() trực tiếp trên ID chuẩn hoá ra "FAMILY_PLUS" (gạch dưới) thay vì
                      "FAMILY+" hiển thị đúng — dùng lại tên đã có sẵn trong displayPlans. */}
                  {displayPlans.find(p => p.id === currentPlanNorm)?.name ?? normalizePlanId(currentSub.plan).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          <ProgressBar
            progress={storagePercentDecimal}
            height={8}
            style={styles.storageProgress}
          />
          <Text style={styles.storagePercent}>{storagePercent}% đã dùng</Text>
        </Card>

        <Text style={styles.selectTitle}>Chọn gói phù hợp:</Text>

        {displayPlans.map((plan, planIndex) => {
          const isCurrentPlan = currentPlanNorm === plan.id;
          const isPopular = plan.id === 'premium';
          const isDowngradeTarget =
            currentPlanNorm === 'family_plus' && plan.id !== 'family_plus';
          const {features, audience, memberLimit} = getPlanDetails(plan.id);

          return (
            <ListReveal key={plan.id} index={planIndex} style={styles.planWrapper}>
              {isPopular && (
                <View style={styles.popularBanner}>
                  <Icon name="star" size={12} color={Colors.white} />
                  <Text style={styles.popularBannerText}>PHỔ BIẾN NHẤT</Text>
                </View>
              )}
              <Card
                style={[
                  styles.planCard,
                  isCurrentPlan && styles.planCardCurrent,
                  isPopular && styles.planCardPopular,
                ]}>
                <View style={styles.planHeader}>
                  <View style={[
                    styles.planIconContainer,
                    isPopular && styles.planIconContainerPopular,
                  ]}>
                    <Icon
                      name={
                        plan.id === 'basic'
                          ? 'star-outline'
                          : plan.id === 'premium'
                          ? 'diamond-outline'
                          : 'ribbon-outline'
                      }
                      size={22}
                      color={isPopular ? Colors.white : Colors.primary}
                    />
                  </View>
                  <View style={styles.planInfo}>
                    <Text style={[
                      styles.planName,
                      isPopular && styles.planNamePopular,
                    ]}>{plan.name}</Text>
                    <Text style={styles.planStorage}>{plan.storage_gb} GB lưu trữ</Text>
                  </View>
                  <View style={styles.planPriceBlock}>
                    <Text style={[
                      styles.planPrice,
                      isPopular && styles.planPricePopular,
                    ]}>
                      {plan.price_vnd.toLocaleString('vi-VN')}đ
                    </Text>
                    <Text style={styles.planPriceUnit}>/tháng</Text>
                  </View>
                </View>

                <View style={styles.planMeta}>
                  <Text style={styles.planAudience}>{audience}</Text>
                  <View style={styles.memberChip}>
                    <Icon name="people-outline" size={12} color={Colors.textPrimary} />
                    <Text style={styles.memberChipText}>{memberLimit}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.planFeatures}>
                  {features.map((feature, idx) => (
                    <View key={idx} style={styles.featureRow}>
                      <Icon name="checkmark" size={14} color={Colors.success} style={styles.featureCheck} />
                      <Text style={styles.featureItem}>{feature}</Text>
                    </View>
                  ))}
                </View>

                {isCurrentPlan ? (
                  <View style={styles.currentBadge}>
                    <Icon name="checkmark" size={14} color={Colors.primaryDark} />
                    <Text style={styles.currentBadgeText}>GÓI HIỆN TẠI</Text>
                  </View>
                ) : (
                  <Button
                    title={
                      isDowngradeTarget
                        ? `HẠ CẤP VỀ ${plan.name}`
                        : `ĐĂNG KÝ ${plan.name}`
                    }
                    variant={isPopular ? 'primary' : 'outline'}
                    onPress={() =>
                      isDowngradeTarget
                        ? handleDowngrade()
                        : handleUpgrade(plan.id, plan.name, plan.price_vnd)
                    }
                    style={styles.planButton}
                  />
                )}
              </Card>
            </ListReveal>
          );
        })}

        <View style={styles.businessNote}>
          <View style={styles.noteRow}>
            <Icon name="bulb-outline" size={16} color={Colors.primary} />
            <Text style={styles.noteItem}>
              Một gói cho cả nhà — không tính phí từng thành viên
            </Text>
          </View>
          <View style={styles.noteRow}>
            <Icon name="camera-outline" size={16} color={Colors.primary} />
            <Text style={styles.noteItem}>
              Ảnh cũ giữ nguyên khi hạ cấp, chỉ khoá upload mới khi đầy
            </Text>
          </View>
          <View style={styles.noteRow}>
            <Icon name="sync-outline" size={16} color={Colors.primary} />
            <Text style={styles.noteItem}>
              Có thể đổi gói bất kỳ lúc nào
            </Text>
          </View>
        </View>
        </FadeInView>
      </ScrollView>
    </View>
  );
}

interface PlanDetails {
  features: string[];
  audience: string;
  memberLimit: string;
}

function getPlanDetails(planId: string): PlanDetails {
  switch (planId) {
    case 'basic':
    case 'free':
      return {
        audience: 'Người dùng mới, gia đình nhỏ dùng thử',
        memberLimit: 'Tối đa 3 thành viên',
        features: [
          '2 GB lưu trữ ảnh gia đình',
          'Dòng thời gian kỷ niệm',
          'Lịch Âm thông minh',
          'Nhắc uống thuốc cơ bản',
          'Lời chúc & kho mẫu',
        ],
      };
    case 'premium':
      return {
        audience: 'Gia đình hạt nhân hoặc có 1–2 con cháu dùng thường xuyên',
        memberLimit: 'Tối đa 6 thành viên',
        features: [
          'Tất cả tính năng BASIC',
          '10 GB lưu trữ',
          'Widget màn hình ông bà',
          'Theo dõi sức khoẻ đầy đủ',
          'Nhắc sự kiện tự động',
        ],
      };
    case 'family_plus':
      return {
        audience: 'Gia đình nhiều thế hệ, lưu nhiều ảnh/video & quản lý lịch chung',
        memberLimit: 'Tối đa 12 thành viên',
        features: [
          'Tất cả tính năng PREMIUM',
          '50 GB lưu trữ',
          'Quản lý lịch chung nhiều nhánh',
          'Hỗ trợ ưu tiên 24/7',
          'Báo cáo sức khoẻ hàng tuần',
        ],
      };
    default:
      return {audience: '', memberLimit: '', features: []};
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

  // ── Storage card ──
  storageCard: {
    marginBottom: Spacing.lg,
  },
  storageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  storageInfo: {
    flex: 1,
  },
  storageTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  storageValue: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  currentPlanBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  currentPlanBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  storageProgress: {
    marginBottom: Spacing.xs,
  },
  storagePercent: {
    fontSize: 12,
    color: Colors.textSecondary,
  },

  // ── Section title ──
  selectTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },

  // ── Plan wrapper (for popular banner) ──
  planWrapper: {
    marginBottom: Spacing.md,
  },
  popularBanner: {
    backgroundColor: Colors.primary,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  popularBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
    letterSpacing: 0.5,
  },

  // ── Plan card ──
  planCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
  },
  planCardCurrent: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  planCardPopular: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 0,
    borderColor: Colors.primary,
    borderWidth: 2,
  },

  // ── Plan header ──
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.md,
  },
  planIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planIconContainerPopular: {
    backgroundColor: Colors.primary,
  },
  planInfo: {
    flex: 1,
  },
  planName: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: 0.3,
  },
  planNamePopular: {
    color: Colors.primary,
  },
  planStorage: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  planPriceBlock: {
    alignItems: 'flex-end',
  },
  planPrice: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  planPricePopular: {
    color: Colors.primary,
  },
  planPriceUnit: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },

  // ── Plan meta (audience + member chip) ──
  planMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  planAudience: {
    flex: 1,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  memberChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textPrimary,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: Spacing.md,
  },

  // ── Features ──
  planFeatures: {
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  featureCheck: {
    width: 16,
    marginTop: 3,
  },
  featureItem: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    lineHeight: 20,
  },

  // ── Buttons & badges ──
  currentBadge: {
    flexDirection: 'row',
    backgroundColor: Colors.primaryLight,
    borderRadius: 10,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  currentBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  planButton: {
    marginTop: 0,
  },

  // ── Footer notes ──
  businessNote: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: Spacing.md,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  noteItem: {
    flex: 1,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
