import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {
  subscriptionService,
  PaymentTransaction,
} from '../../services/subscriptionService';
import Card from '../../components/Card';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import PressScale from '../../components/PressScale';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

interface TransactionGroup {
  month: string;
  transactions: PaymentTransaction[];
}

export default function TransactionHistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const familyId = useFamilyStore(s => s.familyId);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groups, setGroups] = useState<TransactionGroup[]>([]);

  const fetchTransactions = useCallback(async () => {
    if (!familyId) {
      return;
    }
    try {
      setError(null);
      const res = await subscriptionService.getTransactions(familyId);
      const transactions = res.data?.data?.transactions ?? [];
      setGroups(groupByMonth(transactions));
    } catch (err: unknown) {
      // Bug thật: err instanceof Error luôn đúng với lỗi Axios (AxiosError kế thừa Error) nên
      // err.message luôn được dùng — đó là chuỗi kỹ thuật tiếng Anh của Axios (vd "Request failed
      // with status code 404"), không phải thông điệp tiếng Việt server thật sự trả về. Dùng
      // getFriendlyErrorMessage (đúng convention, đọc field `error` server trả) thay vì err.message.
      setError(getFriendlyErrorMessage(err, 'Không thể tải lịch sử giao dịch'));
    }
  }, [familyId]);

  useEffect(() => {
    setLoading(true);
    fetchTransactions().finally(() => setLoading(false));
  }, [fetchTransactions]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTransactions();
    setRefreshing(false);
  }, [fetchTransactions]);

  if (loading) {
    return <LoadingScreen message="Đang tải lịch sử giao dịch..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchTransactions} />;
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Lịch sử thanh toán" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        {groups.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="Chưa có giao dịch nào"
            message="Lịch sử thanh toán sẽ hiển thị ở đây"
          />
        ) : (
          groups.map(group => (
            <View key={group.month}>
              <Text style={styles.monthHeader}>{group.month}</Text>
              {group.transactions.map((tx, index) => (
                <ListReveal key={tx.id} index={index}>
                <PressScale onPress={() => navigation.navigate('TransactionDetail', {transaction: tx})}>
                <Card style={styles.txCard}>
                  <View style={styles.txHeader}>
                    <View style={styles.txPlanRow}>
                      <Icon name="diamond-outline" size={14} color={Colors.primary} />
                      <Text style={styles.txPlan}>
                        {getPlanLabel(tx.plan)} — {tx.amount_vnd.toLocaleString('vi-VN')}đ
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, statusBadgeStyles[tx.status]]}>
                      <Icon
                        name={getStatusIconName(tx.status)}
                        size={12}
                        color={getStatusIconColor(tx.status)}
                      />
                      <Text style={[styles.statusBadgeText, statusTextStyles[tx.status]]}>
                        {getStatusLabel(tx.status)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.txDetails}>
                    <Text style={styles.txDate}>
                      {formatDate(tx.created_at)}
                    </Text>
                    {tx.payment_method && (
                      <Text style={styles.txMethod}>
                        {getMethodName(tx.payment_method)}
                      </Text>
                    )}
                  </View>
                </Card>
                </PressScale>
                </ListReveal>
              ))}
            </View>
          ))
        )}
        </FadeInView>
      </ScrollView>
    </View>
  );
}

export function getStatusIconName(status: PaymentTransaction['status']): string {
  switch (status) {
    case 'success':
      return 'checkmark-circle';
    case 'pending':
      return 'time-outline';
    case 'failed':
      return 'close-circle';
    case 'refunded':
      return 'arrow-undo-outline';
  }
}

export function getStatusIconColor(status: PaymentTransaction['status']): string {
  switch (status) {
    case 'success':
      return Colors.success;
    case 'pending':
      return Colors.warning;
    case 'failed':
      return Colors.danger;
    case 'refunded':
      return Colors.textSecondary;
  }
}

export function getStatusLabel(status: PaymentTransaction['status']): string {
  switch (status) {
    case 'success':
      return 'Thành công';
    case 'pending':
      return 'Đang chờ';
    case 'failed':
      return 'Thất bại';
    case 'refunded':
      return 'Hoàn tiền';
  }
}

export function getMethodName(method: string): string {
  const map: Record<string, string> = {
    momo: 'MoMo',
    zalopay: 'ZaloPay',
    vnpay: 'VNPay',
    bank_card: 'Thẻ ngân hàng',
  };
  return map[method] ?? method;
}

// Bug thật: trước đây hiện thẳng tx.plan (ID nội bộ, vd "free") trong danh sách VÀ màn chi tiết
// giao dịch — plan ID 'free' thật ra ánh xạ tên hiển thị "BASIC" (gói TRẢ PHÍ 129.000đ/tháng, xem
// PLAN_FALLBACK ở PaymentMethodScreen.tsx), không phải gói miễn phí. Hiện "free" ngay cạnh số tiền
// đã charge thật trong 1 chứng từ thanh toán là hiểu lầm nghiêm trọng — đồng bộ đúng tên hiển thị.
export function getPlanLabel(planId: string): string {
  const map: Record<string, string> = {
    free: 'BASIC',
    basic: 'BASIC',
    premium: 'PREMIUM',
    family_plus: 'FAMILY+',
  };
  return map[planId.toLowerCase()] ?? planId.toUpperCase();
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function groupByMonth(
  transactions: PaymentTransaction[],
): TransactionGroup[] {
  const sorted = [...transactions].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  const map = new Map<string, PaymentTransaction[]>();
  for (const tx of sorted) {
    const d = new Date(tx.created_at);
    const key = `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
    if (!map.has(key)) {
      map.set(key, []);
    }
    map.get(key)!.push(tx);
  }

  return Array.from(map.entries()).map(([month, transactions]) => ({
    month,
    transactions,
  }));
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
  monthHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  txCard: {
    marginBottom: Spacing.sm,
  },
  txHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  txPlanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  txPlan: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.tintBlue,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusBadgeText: {fontSize: 11, fontWeight: '700', color: Colors.info},
  txDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  txDate: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  txMethod: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
});

const statusBadgeStyles: Record<PaymentTransaction['status'], object> = StyleSheet.create({
  success: {backgroundColor: Colors.successLight},
  pending: {backgroundColor: Colors.warningLight},
  failed: {backgroundColor: Colors.dangerLight},
  refunded: {backgroundColor: Colors.tintPurple},
});

const statusTextStyles: Record<PaymentTransaction['status'], object> = StyleSheet.create({
  success: {color: Colors.success},
  pending: {color: Colors.warning},
  failed: {color: Colors.danger},
  refunded: {color: Colors.textSecondary},
});
