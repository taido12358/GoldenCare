import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { PairQr } from '../../components/PairQr'
import { PLANS, SUPPORT_EMAIL } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { refreshCurrentFamily } from '../../hooks/useRefreshCurrentFamily'
import { subscriptionService } from '../../services/subscriptionService'
import type { PayosQr } from '../../services/subscriptionService'
import { toast } from '../../store/useToastStore'

const POLL_INTERVAL_MS  = 3000
const POLL_MAX_ATTEMPTS = 300 // 15 phút = hạn link PayOS (expires_in_seconds 900)

type ResultStatus = 'waiting' | 'success' | 'failed' | 'timeout'

interface PendingPayment { transactionId?: string; plan?: string; isPending?: boolean; payos?: PayosQr; paymentUrl?: string }

function formatVnd(n: number) { return `${n.toLocaleString('vi-VN')}đ` }

export default function PaymentResultPage() {
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const navigate    = useNavigate()
  const location    = useLocation()
  const { currentFamily } = useFamilyStore()

  const state        = location.state as PendingPayment | null
  const searchParams = new URLSearchParams(location.search)

  // Tải lại trang hoặc PayOS redirect về returnUrl (hard redirect) làm mất location.state —
  // khôi phục từ sessionStorage đã lưu ở PaymentPage.
  const sessionPending = (() => {
    try { return JSON.parse(sessionStorage.getItem('payos_pending') ?? 'null') as PendingPayment | null }
    catch { return null }
  })()

  const cancelled     = searchParams.get('cancel') === 'true'
  const planId        = (state?.plan ?? sessionPending?.plan ?? searchParams.get('plan') ?? 'premium') as PlanId
  const plan          = PLANS[planId] ?? PLANS.premium
  const transactionId = state?.transactionId ?? sessionPending?.transactionId
  const payos         = state?.payos ?? sessionPending?.payos
  const paymentUrl    = payos?.checkout_url ?? state?.paymentUrl ?? sessionPending?.paymentUrl
  // isPending: true khi navigate từ PaymentPage (state) HOẶC khi PayOS redirect về tab mới (sessionPending, chưa cancel)
  const isPending     = state?.isPending === true || (!state?.transactionId && !!sessionPending && !cancelled)

  const initialStatus: ResultStatus =
    cancelled        ? 'failed'  :
    !transactionId   ? 'failed'  :
    isPending        ? 'waiting' :
    'success'

  const [status, setStatus] = useState<ResultStatus>(initialStatus)
  const [rechecking, setRechecking] = useState(false)
  const [copied, setCopied] = useState(false)

  // Theo dõi đúng giao dịch này (không so plan hiện tại — gia hạn cùng gói thì plan đã trùng sẵn).
  useEffect(() => {
    if (status !== 'waiting' || !currentFamily || !transactionId) return

    let attempts = 0
    const timer = setInterval(() => {
      attempts++
      subscriptionService.getTransaction(currentFamily.id, transactionId)
        .then(res => {
          const txStatus = res.data.data.transaction.status
          if (txStatus === 'success') {
            clearInterval(timer)
            setStatus('success')
          } else if (txStatus === 'failed') {
            clearInterval(timer)
            setStatus('failed')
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
  }, [status, currentFamily, transactionId])

  useEffect(() => {
    if (status === 'success' || status === 'failed') {
      try { sessionStorage.removeItem('payos_pending') } catch { /* sessionStorage bị chặn (private mode) — bỏ qua */ }
    }
    // Gói mới có hiệu lực ngay trên web (giới hạn Lịch, Ảnh… đọc gói từ currentFamily đã lưu).
    if (status === 'success') void refreshCurrentFamily()
  }, [status])

  const handleRecheck = async () => {
    if (!currentFamily || !transactionId || rechecking) return
    setRechecking(true)
    try {
      const res = await subscriptionService.getTransaction(currentFamily.id, transactionId)
      if (res.data.data.transaction.status === 'success') setStatus('success')
    } catch { /* ignore */ }
    finally { setRechecking(false) }
  }

  const copyDescription = async () => {
    if (!payos) return
    try {
      await navigator.clipboard.writeText(payos.description)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Không sao chép được. Hãy nhập nội dung chuyển khoản thủ công.')
    }
  }

  const isSuccess = status === 'success'
  const isWaiting = status === 'waiting'
  const isTimeout = status === 'timeout'
  const isFailed  = status === 'failed'
  const showQr    = isWaiting && !!payos

  // Trang nằm ngoài vùng đăng nhập (PayOS chuyển hướng về) — vẫn chặn ông bà khi render (ràng buộc i).
  if (isElder) return <Navigate to="/elder-home" replace />

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-sm text-center bg-surface/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 animate-scale-in">
        {/* Icon */}
        {!showQr && <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-md ${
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
        </div>}

        {/* Tiêu đề */}
        <h1 className="text-2xl font-extrabold text-ink tracking-tight mb-2">
          {isSuccess ? 'Thanh toán thành công!'
            : showQr ? 'Quét mã để thanh toán'
            : isWaiting ? 'Đang chờ xác nhận...'
            : isTimeout ? 'Đang xử lý'
            : 'Thanh toán chưa hoàn tất'}
        </h1>

        {/* Mô tả */}
        {isSuccess && (
          <p className="text-sm font-medium text-muted mb-6">
            Gói <strong className="text-ink">{plan.label}</strong> đã được kích hoạt cho gia đình bạn.
          </p>
        )}
        {showQr && payos && (
          <div className="space-y-4 mb-6">
            <p className="text-sm font-medium text-muted">
              Mở ứng dụng ngân hàng, chọn quét mã QR và quét mã dưới đây.
            </p>
            <div className="flex justify-center">
              <PairQr value={payos.qr_code} size={232} label={`Mã QR thanh toán gói ${plan.label}`} />
            </div>
            <div className="rounded-2xl bg-warm-50 p-4 text-left space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="font-medium text-muted">Số tiền</span>
                <span className="font-extrabold text-ink">{formatVnd(payos.amount)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="font-medium text-muted">Người nhận</span>
                <span className="font-bold text-ink-soft text-right">{payos.account_name}</span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="font-medium text-muted">Nội dung</span>
                <button
                  type="button"
                  onClick={copyDescription}
                  className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
                >
                  {payos.description}
                  <Icon name={copied ? 'check' : 'copy'} size={14} />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-ink-soft" role="status">
              <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              Đang chờ xác nhận — trang tự cập nhật sau khi bạn chuyển khoản
            </div>
          </div>
        )}
        {isWaiting && !payos && (
          <p className="text-sm font-medium text-muted mb-6">
            Vui lòng hoàn tất thanh toán trên trang PayOS. Trang này tự cập nhật sau khi xác nhận.
          </p>
        )}
        {isWaiting && (
          <div className="flex flex-col gap-3">
            {paymentUrl && (
              <Button
                variant={payos ? 'outline' : 'primary'}
                onClick={() => window.open(paymentUrl, '_blank', 'noopener')}
                className="w-full"
              >
                <Icon name="link" size={16} /> Mở trang thanh toán PayOS
              </Button>
            )}
            <Button variant="ghost" onClick={() => navigate('/subscription')} className="w-full">
              Chọn gói khác
            </Button>
          </div>
        )}
        {isTimeout && (
          <p className="text-sm font-medium text-muted mb-6">
            Giao dịch đang được xử lý. Nếu bạn đã thanh toán, gói sẽ kích hoạt trong vài phút. Kiểm tra lịch sử giao dịch nếu cần.
          </p>
        )}
        {isFailed && (
          <p className="text-sm font-medium text-muted mb-6">
            Mã thanh toán đã hết hạn hoặc giao dịch đã bị huỷ. Bạn có thể tạo mã mới ở trang Thanh toán.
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
            {/* Mã hết hạn / đã huỷ: luôn có đường quay lại Thanh toán đúng gói (navigate(-1) sau khi PayOS chuyển hướng sẽ ra khỏi ứng dụng). */}
            {isFailed && (
              <Button variant="outline" onClick={() => navigate('/subscription/payment', { state: { planId } })} className="w-full">
                <Icon name="arrow-left" size={16} /> Quay lại Thanh toán
              </Button>
            )}
            {isTimeout && (
              <Button variant="outline" onClick={handleRecheck} loading={rechecking} className="w-full">
                <Icon name="refresh" size={15} /> Kiểm tra lại
              </Button>
            )}
            <Button variant="ghost" onClick={() => navigate('/subscription/history')} className="w-full">
              Lịch sử giao dịch
            </Button>
            {isTimeout && SUPPORT_EMAIL && (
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
