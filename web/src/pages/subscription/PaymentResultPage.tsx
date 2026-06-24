import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

export default function PaymentResultPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { transactionId?: string; plan?: string } | null
  const planId = (state?.plan ?? 'premium') as PlanId
  const plan = PLANS[planId] ?? PLANS.premium
  const success = !!state?.transactionId

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm text-center">
        <div className={`w-20 h-20 rounded-full flex items-center justify-center text-4xl mx-auto mb-6 shadow-md ${success ? 'bg-success-light' : 'bg-danger-light'}`}>
          {success ? '✅' : '❌'}
        </div>
        <h1 className="text-2xl font-bold text-ink mb-2">{success ? 'Thanh toán thành công!' : 'Thanh toán thất bại'}</h1>
        {success ? (
          <p className="text-muted mb-6">Gói <strong>{plan.label}</strong> đã được kích hoạt cho gia đình bạn.</p>
        ) : (
          <p className="text-muted mb-6">Giao dịch không thành công. Vui lòng thử lại.</p>
        )}
        {state?.transactionId && <p className="text-xs text-muted mb-4">Mã giao dịch: {state.transactionId}</p>}
        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate('/home')} className="w-full">Về trang chủ</Button>
          {!success && <Button variant="outline" onClick={() => navigate(-1)} className="w-full">Thử lại</Button>}
          <Button variant="ghost" onClick={() => navigate('/subscription/history')} className="w-full">Lịch sử giao dịch</Button>
        </div>
      </div>
    </div>
  )
}
