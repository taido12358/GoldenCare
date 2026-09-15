import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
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
    <div className="min-h-screen flex items-center justify-center bg-wood p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-sm text-center bg-surface/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 animate-scale-in">
        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-md ${success ? 'bg-success-light text-success animate-pop-in' : 'bg-danger-light text-danger'}`}>
          <Icon name={success ? 'check' : 'x'} size={36} strokeWidth={2.5} />
        </div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight mb-2">{success ? 'Thanh toán thành công!' : 'Thanh toán thất bại'}</h1>
        {success ? (
          <p className="text-sm font-medium text-muted mb-6">Gói <strong className="text-ink">{plan.label}</strong> đã được kích hoạt cho gia đình bạn.</p>
        ) : (
          <p className="text-sm font-medium text-muted mb-6">Giao dịch không thành công. Vui lòng thử lại.</p>
        )}
        {state?.transactionId && <p className="text-xs font-semibold text-ink-faint mb-4 bg-warm-50 rounded-xl py-2">Mã giao dịch: {state.transactionId}</p>}
        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate('/home')} size="lg" className="w-full">Về trang chủ</Button>
          {!success && <Button variant="outline" onClick={() => navigate(-1)} className="w-full">Thử lại</Button>}
          <Button variant="ghost" onClick={() => navigate('/subscription/history')} className="w-full">Lịch sử giao dịch</Button>
        </div>
      </div>
    </div>
  )
}
