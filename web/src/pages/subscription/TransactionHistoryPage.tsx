import { useEffect, useState } from 'react'
import { subscriptionService, PaymentTransaction } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Badge } from '../../components/Badge'
import { SubPageHeader } from '../../components/SubPageHeader'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Navigate, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { PLANS } from '../../config/constants'

// Bug thật (cùng lớp lỗi với PlansPage.tsx): plan ID nội bộ 'free' ánh xạ ra tên hiển thị "BASIC"
// (gói TRẢ PHÍ 129.000đ/tháng — xem PLANS.free.label), không phải gói miễn phí thật. Hiện thẳng
// plan.toUpperCase() từng ra "Gói FREE" ngay cạnh số tiền đã charge thật trong lịch sử giao dịch —
// gây hiểu lầm nghiêm trọng hơn cả banner (đây là chứng từ thanh toán thật, không chỉ trạng thái
// hiện tại).
function planLabel(planId: string): string {
  return Object.values(PLANS).find(p => p.id === planId)?.label ?? planId.toUpperCase()
}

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
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const navigate = useNavigate()
  const isElder = user?.role === 'elder'

  // Ông bà (role: elder) không bao giờ thấy thông báo thanh toán — không gọi API nếu là elder,
  // trước đây fetch chạy trước rồi mới ẩn UI, dữ liệu giao dịch vẫn tải về trình duyệt elder.
  useEffect(() => {
    if (!currentFamily || isElder) { setLoading(false); return }
    setLoading(true)
    subscriptionService.getTransactions(currentFamily.id).then(r => { setTxns(r.data.data.transactions); setFailed(false) }).catch(() => setFailed(true)).finally(() => setLoading(false))
  }, [currentFamily, isElder, reload])

  // Ông bà không bao giờ thấy thanh toán (ràng buộc i) — chặn cả ở route lẫn khi render.
  if (isElder) return <Navigate to="/elder-home" replace />

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <SubPageHeader backTo="/settings" backLabel="Quay lại Cài đặt" icon="history" title="Lịch sử giao dịch" subtitle="Toàn bộ giao dịch mua và gia hạn gói của gia đình" />

      {loading ? (
        <div className="space-y-3" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-20 w-full !rounded-4xl" />)}</div>
      ) : failed ? (
        <StateError title="Chưa tải được lịch sử giao dịch" onRetry={() => setReload(n => n + 1)} />
      ) : txns.length === 0 ? (
        <StateEmpty icon="receipt" title="Chưa có giao dịch nào" message="Các lần mua hoặc gia hạn gói sẽ hiện ở đây." actionLabel="Xem các gói" onAction={() => navigate('/subscription')} />
      ) : (
        <div className="space-y-3">
          {txns.map((t, i) => {
            const s = STATUS_CONFIG[t.status] ?? { label: t.status, color: 'gray' as const }
            return (
              <div key={t.id} className="bg-surface rounded-4xl border border-border p-4 md:p-5 flex items-center gap-4 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                <div className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="wallet" size={20} /></div>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-ink">Gói {planLabel(t.plan)}</p>
                  <p className="text-xs font-semibold text-ink-soft mt-0.5">{t.payment_method} · {new Date(t.created_at).toLocaleDateString('vi-VN')}</p>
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
