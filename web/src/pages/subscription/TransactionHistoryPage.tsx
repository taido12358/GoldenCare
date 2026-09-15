import { useEffect, useState } from 'react'
import { subscriptionService, PaymentTransaction } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'

const STATUS_CONFIG: Record<string, { label: string; color: 'green' | 'yellow' | 'red' | 'gray' }> = {
  success: { label: 'Thành công', color: 'green' },
  pending: { label: 'Đang xử lý', color: 'yellow' },
  failed: { label: 'Thất bại', color: 'red' },
  refunded: { label: 'Hoàn tiền', color: 'gray' },
}

export default function TransactionHistoryPage() {
  const { currentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [txns, setTxns] = useState<PaymentTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const isElder = user?.role === 'elder'

  // Ông bà (role: elder) không bao giờ thấy thông báo thanh toán — không gọi API nếu là elder,
  // trước đây fetch chạy trước rồi mới ẩn UI, dữ liệu giao dịch vẫn tải về trình duyệt elder.
  useEffect(() => {
    if (!currentFamily || isElder) { setLoading(false); return }
    subscriptionService.getTransactions(currentFamily.id).then(r => setTxns(r.data.data.transactions)).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, isElder])

  if (isElder) return (
    <div className="page-container text-center py-12">
      <p className="text-muted">Tính năng này không khả dụng.</p>
    </div>
  )

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="history" size={22} />}
        title="Lịch sử giao dịch"
        subtitle="Toàn bộ giao dịch nâng cấp gói của gia đình"
        backTo="/subscription"
        backLabel="Quay lại Gói dịch vụ"
      />

      {loading ? <PageLoader /> : txns.length === 0 ? (
        <EmptyState icon="🧾" title="Chưa có giao dịch nào" message="Các giao dịch nâng cấp gói sẽ hiển thị tại đây." />
      ) : (
        <div className="grid gap-3.5 stagger-list">
          {txns.map(t => {
            const s = STATUS_CONFIG[t.status] ?? { label: t.status, color: 'gray' as const }
            return (
              <div key={t.id} className="bg-wood-soft rounded-3xl border border-border/70 p-4 shadow-card flex items-center gap-4 hover-lift">
                <div className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="wallet" size={20} /></div>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-ink">Gói {t.plan.toUpperCase()}</p>
                  <p className="text-xs font-semibold text-muted mt-0.5">{t.payment_method} · {new Date(t.created_at).toLocaleDateString('vi-VN')}</p>
                </div>
                <div className="text-right flex-shrink-0 space-y-1">
                  <p className="font-extrabold text-ink">{t.amount_vnd.toLocaleString('vi-VN')}đ</p>
                  <Badge color={s.color}>{s.label}</Badge>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
