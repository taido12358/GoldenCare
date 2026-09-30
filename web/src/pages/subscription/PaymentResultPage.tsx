import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { useFamilyStore } from '../../store/useFamilyStore'
import { subscriptionService } from '../../services/subscriptionService'

const SUPPORT_EMAIL = 'learncode12358@gmail.com'

const POLL_INTERVAL_MS  = 2000
const POLL_MAX_ATTEMPTS = 15 // 30s tổng

type ResultStatus = 'waiting' | 'success' | 'failed' | 'timeout'

export default function PaymentResultPage() {
  const navigate    = useNavigate()
  const location    = useLocation()
  const { currentFamily } = useFamilyStore()

  const state        = location.state as { transactionId?: string; plan?: string; isPending?: boolean } | null
  const searchParams = new URLSearchParams(location.search)

  // PayOS redirect về returnUrl là hard redirect — location.state bị mất.
  // Recover từ sessionStorage được lưu trước khi mở tab PayOS.
  const sessionPending = (() => {
    try { return JSON.parse(sessionStorage.getItem('payos_pending') ?? 'null') as { transactionId: string; plan: string } | null }
    catch { return null }
  })()

  const cancelled     = searchParams.get('cancel') === 'true'
  const planId        = (state?.plan ?? sessionPending?.plan ?? searchParams.get('plan') ?? 'premium') as PlanId
  const plan          = PLANS[planId] ?? PLANS.premium
  const transactionId = state?.transactionId ?? sessionPending?.transactionId
  // isPending: true khi navigate từ PaymentPage (state) HOẶC khi PayOS redirect về tab mới (sessionPending, chưa cancel)
  const isPending     = state?.isPending === true || (!state?.transactionId && !!sessionPending && !cancelled)

  const initialStatus: ResultStatus =
    cancelled        ? 'failed'  :
    !transactionId   ? 'failed'  :
    isPending        ? 'waiting' :
    'success'

  const [status, setStatus] = useState<ResultStatus>(initialStatus)
  const [rechecking, setRechecking] = useState(false)

  useEffect(() => {
    if (status !== 'waiting' || !currentFamily) return

    let attempts = 0
    const timer = setInterval(() => {
      attempts++
      subscriptionService.getCurrentSubscription(currentFamily.id)
        .then(res => {
          if (res.data.data.plan === planId) {
            clearInterval(timer)
            setStatus('success')
          } else if (attempts >= POLL_MAX_ATTEMPTS) {
            clearInterval(timer)
            setStatus('timeout')
          }
        })
        .catch(() => {
          if (attempts >= POLL_MAX_ATTEMPTS) {
            clearInterval(timer)
            setStatus('timeout')
          }
        })
    }, POLL_INTERVAL_MS)

    return () => clearInterval(timer)
  }, [status, currentFamily, planId])

  useEffect(() => {
    if (status === 'success' || status === 'failed') {
      try { sessionStorage.removeItem('payos_pending') } catch { /* sessionStorage bị chặn (private mode) — bỏ qua */ }
    }
  }, [status])

  const handleRecheck = async () => {
    if (!currentFamily || rechecking) return
    setRechecking(true)
    try {
      const res = await subscriptionService.getCurrentSubscription(currentFamily.id)
      if (res.data.data.plan === planId) setStatus('success')
    } catch { /* ignore */ }
    finally { setRechecking(false) }
  }

  const isSuccess = status === 'success'
  const isWaiting = status === 'waiting'
  const isTimeout = status === 'timeout'
  const isFailed  = status === 'failed'

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-sm text-center bg-surface/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 animate-scale-in">
        {/* Icon */}
        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-md ${
          isSuccess ? 'bg-success-light text-success animate-pop-in' :
          isWaiting  ? 'bg-warm-50 text-primary' :
          isTimeout  ? 'bg-warning-light text-warning' :
          'bg-danger-light text-danger'
        }`}>
          {isWaiting
            ? <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            : isTimeout
              ? <Icon name="clock" size={36} strokeWidth={2} />
              : <Icon name={isSuccess ? 'check' : 'x'} size={36} strokeWidth={2.5} />
          }
        </div>

        {/* Tiêu đề */}
        <h1 className="text-2xl font-extrabold text-ink tracking-tight mb-2">
          {isSuccess ? 'Thanh toán thành công!'
            : isWaiting ? 'Đang chờ xác nhận...'
            : isTimeout ? 'Đang xử lý'
            : 'Thanh toán thất bại'}
        </h1>

        {/* Mô tả */}
        {isSuccess && (
          <p className="text-sm font-medium text-muted mb-6">
            Gói <strong className="text-ink">{plan.label}</strong> đã được kích hoạt cho gia đình bạn.
          </p>
        )}
        {isWaiting && (
          <p className="text-sm font-medium text-muted mb-6">
            Vui lòng hoàn tất thanh toán trong cửa sổ vừa mở. Trang này tự cập nhật sau khi xác nhận.
          </p>
        )}
        {isTimeout && (
          <p className="text-sm font-medium text-muted mb-6">
            Giao dịch đang được xử lý. Nếu bạn đã thanh toán, gói sẽ kích hoạt trong vài phút. Kiểm tra lịch sử giao dịch nếu cần.
          </p>
        )}
        {isFailed && (
          <p className="text-sm font-medium text-muted mb-6">
            Giao dịch không thành công. Vui lòng thử lại.
          </p>
        )}

        {/* Mã giao dịch */}
        {transactionId && !isWaiting && (
          <p className="text-xs font-semibold text-ink-faint mb-4 bg-warm-50 rounded-xl py-2">
            Mã giao dịch: {transactionId}
          </p>
        )}

        {/* Nút */}
        {!isWaiting && (
          <div className="flex flex-col gap-3">
            <Button onClick={() => navigate('/home')} size="lg" className="w-full">Về trang chủ</Button>
            {isFailed && (
              <Button variant="outline" onClick={() => navigate(-1)} className="w-full">Thử lại</Button>
            )}
            {isTimeout && (
              <Button variant="outline" onClick={handleRecheck} loading={rechecking} className="w-full">
                <Icon name="refresh" size={15} /> Kiểm tra lại
              </Button>
            )}
            <Button variant="ghost" onClick={() => navigate('/subscription/history')} className="w-full">
              Lịch sử giao dịch
            </Button>
            {isTimeout && (
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=Giao dịch ${transactionId ?? ''} chưa cập nhật`}
                className="text-xs font-semibold text-muted text-center underline hover:text-ink-soft"
              >
                Đã thanh toán nhưng chưa cập nhật? Liên hệ hỗ trợ
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
