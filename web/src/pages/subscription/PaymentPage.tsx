import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { subscriptionService } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Button } from '../../components/Button'
import { PLANS, PAYMENT_METHODS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatVnd(n: number) { return `${n.toLocaleString('vi-VN')}đ` }

export default function PaymentPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const planId = ((location.state as { planId?: string })?.planId ?? 'premium') as PlanId
  const plan = PLANS[planId] ?? PLANS.premium
  const { currentFamily } = useFamilyStore()
  const [method, setMethod] = useState<string>(PAYMENT_METHODS[0].id)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCheckout = async () => {
    if (!currentFamily) return
    setLoading(true)
    try {
      const res = await subscriptionService.checkout({ family_id: currentFamily.id, plan: planId, payment_method: method })
      const { payment_url, transaction_id } = res.data.data
      if (payment_url && payment_url !== 'mock') {
        window.open(payment_url, '_blank')
      }
      navigate('/subscription/result', { state: { transactionId: transaction_id, plan: planId } })
    } catch {
      setError('Không thể tạo giao dịch. Vui lòng thử lại.')
    } finally { setLoading(false) }
  }

  return (
    <div className="page-container max-w-md">
      <button onClick={() => navigate('/subscription')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">Thanh toán</h1>

      {/* Summary */}
      <div className="bg-primary-light rounded-2xl p-4 mb-5 border border-primary/20">
        <div className="flex justify-between items-center">
          <div>
            <p className="font-semibold text-ink">Gói {plan.label}</p>
            <p className="text-sm text-muted">{plan.storageGb} GB lưu trữ / tháng</p>
          </div>
          <p className="text-xl font-bold text-primary">{formatVnd(plan.price)}</p>
        </div>
      </div>

      {/* Payment methods */}
      <div className="bg-surface rounded-2xl border border-border p-5 space-y-3">
        <p className="font-medium text-ink">Phương thức thanh toán</p>
        {PAYMENT_METHODS.map(pm => (
          <label key={pm.id} className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer border-2 transition-colors ${method === pm.id ? 'border-primary bg-primary-light' : 'border-transparent hover:bg-bg'}`}>
            <input type="radio" name="payment" value={pm.id} checked={method === pm.id} onChange={() => setMethod(pm.id)} className="sr-only" />
            <span className="text-xl">{pm.icon}</span>
            <span className="font-medium text-ink">{pm.label}</span>
            {method === pm.id && <span className="ml-auto text-primary text-sm">✓</span>}
          </label>
        ))}

        {error && <p className="text-sm text-danger">{error}</p>}

        <Button onClick={handleCheckout} loading={loading} size="lg" className="w-full mt-2">
          Thanh toán {formatVnd(plan.price)}
        </Button>
        <p className="text-xs text-center text-muted">Giao dịch được mã hoá và bảo mật</p>
      </div>
    </div>
  )
}
