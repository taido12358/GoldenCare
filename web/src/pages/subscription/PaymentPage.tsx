import { useState } from 'react'
import { Navigate, useNavigate, useLocation } from 'react-router-dom'
import { subscriptionService } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { SubPageHeader } from '../../components/SubPageHeader'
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
  if (user?.role === 'elder') return <Navigate to="/elder-home" replace />

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <SubPageHeader backTo="/subscription" backLabel="Quay lại Gói dịch vụ" icon="wallet" title="Thanh toán" subtitle="Chuyển khoản qua mã QR — gói kích hoạt ngay khi ngân hàng xác nhận" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
      <div className="space-y-4">
      {/* Gói đã chọn */}
      <div className="bg-figma-gradient text-on-primary rounded-4xl p-5 md:p-6 animate-scale-in" style={{ animationDelay: '60ms', opacity: 0 }}>
        <div className="flex justify-between items-center">
          <div>
            <p className="font-extrabold text-lg">Gói {plan.label}</p>
            <p className="text-sm font-medium text-white/85">{plan.storageGb} GB lưu trữ / tháng</p>
          </div>
          <p className="font-display text-2xl font-extrabold">{formatVnd(plan.price)}</p>
        </div>
        {/* Server không tự trừ tiền định kỳ: mỗi lần thanh toán cộng thêm 30 ngày (routes/subscription.ts). */}
        <p className="text-xs font-semibold opacity-90 mt-2 pt-2 border-t border-surface/30">
          Thanh toán một lần cho 30 ngày · Không tự động trừ tiền · Gia hạn ở trang Gói dịch vụ
        </p>
      </div>

      {currentFamily && (
        <p className="text-sm text-ink-soft">
          Nâng cấp cho gia đình: <span className="font-bold text-ink-soft">{currentFamily.name}</span>
        </p>
      )}

      </div>

      {/* Phương thức thanh toán */}
      <section className="bg-surface border border-border rounded-4xl p-5 md:p-6 space-y-3 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }} aria-label="Phương thức thanh toán">
        <p className="font-bold text-ink ml-0.5">Phương thức thanh toán</p>
        {PAYMENT_METHODS.map((pm, i) => (
          <label key={pm.id} className={`flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer border-2 transition-[transform,border-color,background-color] active:scale-98 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm ${method === pm.id ? 'border-primary bg-primary-light' : 'border-border/70 hover:bg-warm-50'}`} style={{ animationDelay: `${160 + i * 40}ms`, opacity: 0 }}>
            <input type="radio" name="payment" value={pm.id} checked={method === pm.id} onChange={() => setMethod(pm.id)} className="sr-only" />
            <span className="w-10 h-10 rounded-xl bg-surface text-primary-dark flex items-center justify-center flex-shrink-0"><Icon name="qr-code" size={22} /></span>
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
        <p className="text-xs text-center font-semibold text-ink-soft flex items-center justify-center gap-1.5"><Icon name="lock" size={14} /> Giao dịch được mã hoá và bảo mật</p>
      </section>
      </div>
    </div>
  )
}
