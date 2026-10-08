import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { subscriptionService } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { PLANS, PAYMENT_METHODS } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

function formatVnd(n: number) { return `${n.toLocaleString('vi-VN')}đ` }

export default function PaymentPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const planId = ((location.state as { planId?: string })?.planId ?? 'premium') as PlanId
  const plan = PLANS[planId] ?? PLANS.premium
  const { currentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [method, setMethod] = useState<string>(PAYMENT_METHODS[0].id)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCheckout = async () => {
    if (!currentFamily) return
    setLoading(true)
    try {
      const res = await subscriptionService.checkout({ family_id: currentFamily.id, plan: planId, payment_method: method })
      const { payment_url, transaction_id, payos } = res.data.data
      const isPending = !!payment_url && payment_url !== 'mock'
      if (isPending) {
        // Lưu lại để tải lại trang / quay về từ trang PayOS vẫn hiện được QR và tiếp tục chờ.
        try { sessionStorage.setItem('payos_pending', JSON.stringify({ transactionId: transaction_id, plan: planId, payos, paymentUrl: payment_url })) } catch { /* sessionStorage bị chặn (private mode) — bỏ qua */ }
      }
      navigate('/subscription/result', { state: { transactionId: transaction_id, plan: planId, isPending, payos, paymentUrl: payment_url } })
    } catch (err) {
      const message = getFriendlyErrorMessage(err, 'Không thể tạo giao dịch. Vui lòng thử lại.')
      setError(message)
      toast.error(message)
    } finally { setLoading(false) }
  }

  // Ông bà (role: elder) không bao giờ thấy thông báo thanh toán
  if (user?.role === 'elder') return (
    <div className="page-container text-center py-12">
      <p className="text-muted">Tính năng này không khả dụng.</p>
    </div>
  )

  return (
    <div className="page-container max-w-md animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="wallet" size={22} />}
        title="Thanh toán"
        subtitle="Hoàn tất nâng cấp gói lưu trữ cho gia đình"
        backTo="/subscription"
        backLabel="Quay lại Gói dịch vụ"
      />

      {/* Summary */}
      <div className="bg-gradient-to-r from-primary to-primary-mid text-white rounded-3xl p-5 shadow-premium">
        <div className="flex justify-between items-center">
          <div>
            <p className="font-extrabold text-lg">Gói {plan.label}</p>
            <p className="text-sm font-medium text-white/85">{plan.storageGb} GB lưu trữ / tháng</p>
          </div>
          <p className="text-2xl font-black">{formatVnd(plan.price)}</p>
        </div>
        <p className="text-xs font-medium text-white/80 mt-2 pt-2 border-t border-white/20">
          Tự động gia hạn hàng tháng · Huỷ bất kỳ lúc nào trong Cài đặt
        </p>
      </div>

      {currentFamily && (
        <p className="text-xs font-medium text-muted text-center -mt-2">
          Nâng cấp cho gia đình: <span className="font-bold text-ink-soft">{currentFamily.name}</span>
        </p>
      )}

      {/* Payment methods */}
      <Card padding="md" className="bg-surface space-y-3">
        <p className="font-bold text-ink ml-0.5">Phương thức thanh toán</p>
        {PAYMENT_METHODS.map(pm => (
          <label key={pm.id} className={`flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer border-2 transition-[transform,border-color,background-color] active:scale-98 ${method === pm.id ? 'border-primary bg-primary-light' : 'border-border/70 hover:bg-warm-50'}`}>
            <input type="radio" name="payment" value={pm.id} checked={method === pm.id} onChange={() => setMethod(pm.id)} className="sr-only" />
            <span className="text-2xl">{pm.icon}</span>
            <span className="font-bold text-ink-soft">{pm.label}</span>
            <span className={`ml-auto w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${method === pm.id ? 'border-primary' : 'border-border'}`}>
              {method === pm.id && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
            </span>
          </label>
        ))}

        {error && <p className="text-sm font-semibold text-danger">{error}</p>}

        <Button onClick={handleCheckout} loading={loading} size="lg" className="w-full mt-2">
          Thanh toán {formatVnd(plan.price)}
        </Button>
        <p className="text-xs text-center font-medium text-muted">🔒 Giao dịch được mã hoá và bảo mật</p>
      </Card>
    </div>
  )
}
