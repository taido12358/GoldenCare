import React, {useCallback} from 'react';
import {View, Text, ScrollView, StyleSheet, TouchableOpacity} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import {toast} from '../../store/useToastStore';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';
import {
  getStatusLabel,
  getMethodName,
  getPlanLabel,
  formatDate,
  getStatusIconName,
  getStatusIconColor,
} from './TransactionHistoryScreen';

/** "Chi tiết hóa đơn" — xem 1 giao dịch trong Lịch sử giao dịch. Không gọi API riêng: nhận thẳng
 * đối tượng giao dịch qua route params (danh sách đã có đủ dữ liệu, không cần tải lại). */
export default function TransactionDetailScreen() {
  const route = useRoute<RouteProp<SettingsStackParamList, 'TransactionDetail'>>();
  const {transaction: tx} = route.params;

  const isSuccess = tx.status === 'success';

  // Xuất hoá đơn PDF chưa được hỗ trợ (không có endpoint tạo file) — báo rõ thay vì im lặng
  // hoặc giả vờ tải xong.
  const handleDownload = useCallback(() => {
    toast.error('Tính năng tải hoá đơn điện tử đang được phát triển.');
  }, []);

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <FadeInView>
          <View style={styles.amountBlock}>
            <Text style={[styles.amount, isSuccess ? styles.amountSuccess : styles.amountMuted]}>
              {/* Bug thật: trước đây có khoảng trắng trước "đ" ("150.000 đ"), khác convention không
                  khoảng trắng dùng ở TransactionHistoryScreen/PlansScreen/PaymentMethodScreen cho
                  CÙNG field amount_vnd — bấm vào 1 dòng giao dịch thấy số tiền đổi định dạng ngay
                  trong 1 luồng. Đồng bộ theo convention chung. */}
              -{tx.amount_vnd.toLocaleString('vi-VN')}đ
            </Text>
            <Text style={styles.planName}>{getPlanLabel(tx.plan)}</Text>
            <View style={[styles.statusPill, isSuccess ? styles.statusPillSuccess : styles.statusPillOther]}>
              <Icon name={getStatusIconName(tx.status)} size={14} color={getStatusIconColor(tx.status)} />
              <Text style={[styles.statusPillText, isSuccess ? styles.statusPillTextSuccess : styles.statusPillTextOther]}>
                {getStatusLabel(tx.status)}
              </Text>
            </View>
          </View>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Thông tin thanh toán</Text>
            <DetailRow label="Mã giao dịch" value={tx.gateway_tx_id ?? tx.id.slice(0, 12).toUpperCase()} />
            <DetailRow label="Phương thức" value={tx.payment_method ? getMethodName(tx.payment_method) : '—'} />
            <DetailRow label="Ngày tạo" value={formatDate(tx.created_at)} />
            {tx.completed_at && <DetailRow label="Hoàn tất lúc" value={formatDate(tx.completed_at)} />}
          </Card>

          <Card style={styles.card}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Tổng thanh toán</Text>
              <Text style={styles.totalValue}>{tx.amount_vnd.toLocaleString('vi-VN')}đ</Text>
            </View>
          </Card>

          <TouchableOpacity style={styles.downloadButton} onPress={handleDownload} activeOpacity={0.8}>
            <Icon name="download-outline" size={16} color={Colors.white} />
            <Text style={styles.downloadButtonText}>Tải hoá đơn điện tử (PDF)</Text>
          </TouchableOpacity>
        </FadeInView>
      </ScrollView>
    </View>
  );
}

function DetailRow({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.md, paddingBottom: Spacing.xxl},
  amountBlock: {alignItems: 'center', marginBottom: Spacing.lg, marginTop: Spacing.sm},
  amount: {fontSize: 34, fontWeight: '800'},
  amountSuccess: {color: Colors.textPrimary},
  amountMuted: {color: Colors.textSecondary},
  planName: {fontSize: 15, color: Colors.textSecondary, marginTop: Spacing.xs, fontWeight: '600'},
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    marginTop: Spacing.md,
  },
  statusPillSuccess: {backgroundColor: Colors.successLight},
  statusPillOther: {backgroundColor: Colors.border},
  statusPillText: {fontSize: 13, fontWeight: '700'},
  statusPillTextSuccess: {color: Colors.success},
  statusPillTextOther: {color: Colors.textSecondary},
  card: {marginBottom: Spacing.md},
  cardTitle: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm},
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  detailLabel: {fontSize: 14, color: Colors.textSecondary},
  detailValue: {fontSize: 14, fontWeight: '600', color: Colors.textPrimary, maxWidth: '60%', textAlign: 'right'},
  totalRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  totalLabel: {fontSize: 16, fontWeight: '700', color: Colors.textPrimary},
  totalValue: {fontSize: 20, fontWeight: '800', color: Colors.primary},
  downloadButton: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
    gap: 8,
  },
  downloadButtonText: {fontSize: 15, fontWeight: '700', color: Colors.white},
});
