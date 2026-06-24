import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { subscriptionService, PaymentTransaction } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'

const STATUS_CONFIG: Record<string, { label: string; color: 'green' | 'yellow' | 'red' | 'gray' }> = {
  success: { label: 'Thành công', color: 'green' },
  pending: { label: 'Đang xử lý', color: 'yellow' },
  failed: { label: 'Thất bại', color: 'red' },
  refunded: { label: 'Hoàn tiền', color: 'gray' },
}

export default function TransactionHistoryPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [txns, setTxns] = useState<PaymentTransaction[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    subscriptionService.getTransactions(currentFamily.id).then(r => setTxns(r.data.data.transactions)).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily])

  return (
    <div className="page-container">
      <button onClick={() => navigate('/subscription')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">Lịch sử giao dịch</h1>

      {loading ? <PageLoader /> : txns.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-2xl border border-border">
          <div className="text-4xl mb-3">🧾</div>
          <p className="text-muted">Chưa có giao dịch nào</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {txns.map(t => {
            const s = STATUS_CONFIG[t.status] ?? { label: t.status, color: 'gray' as const }
            return (
              <div key={t.id} className="bg-surface rounded-2xl border border-border p-4 shadow-card flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-primary-light flex items-center justify-center text-lg flex-shrink-0">💳</div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-ink">Gói {t.plan.toUpperCase()}</p>
                  <p className="text-xs text-muted">{t.payment_method} · {new Date(t.created_at).toLocaleDateString('vi-VN')}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-semibold text-ink">{t.amount_vnd.toLocaleString('vi-VN')}đ</p>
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
