import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { authService } from '../../services/authService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { PLANS } from '../../config/constants'

function formatVnd(n: number) { return n === 0 ? 'Miễn phí' : `${n.toLocaleString('vi-VN')}đ` }
function formatBytes(b: number) { return b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(0)} MB` : `${(b / 1024 ** 3).toFixed(1)} GB` }

export default function PlansPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  // Bản ra mắt miễn phí: nút nâng cấp chỉ hoạt động khi server bật thanh toán (GET /auth/config).
  const [paymentsEnabled, setPaymentsEnabled] = useState(false)
  const isElder = user?.role === 'elder'

  // Không gọi API thanh toán/dung lượng cho Ông bà — trước đây fetch chạy trước, chỉ ẩn UI sau,
  // nghĩa là dữ liệu vẫn tải về trình duyệt elder (thấy được qua tab Network) dù không hiển thị.
  useEffect(() => {
    if (!currentFamily || isElder) { setLoading(false); return }
    subscriptionService.getCurrentSubscription(currentFamily.id).then(r => setSub(r.data.data)).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, isElder])

  useEffect(() => {
    if (isElder) return
    authService.getConfig().then(r => setPaymentsEnabled(r.data.data.payments_enabled)).catch(() => {})
  }, [isElder])

  if (isElder) return (
    <div className="page-container text-center py-12">
      <p className="text-muted">Tính năng này không khả dụng.</p>
    </div>
  )

  if (loading) return <PageLoader />

  const currentPlanId = sub?.plan ?? 'free'
  // Bug thật: banner trước đây hiện thẳng currentPlanId.toUpperCase() — plan ID nội bộ 'free' lại
  // ánh xạ ra tên hiển thị "BASIC" (129.000đ/tháng, xem PLANS.free.label), KHÔNG phải gói miễn phí
  // thật. Banner từng nói "Gói hiện tại: FREE" ngay cạnh thẻ gói ghi "BASIC — Đang hoạt động" —
  // người dùng không biết mình có đang trả tiền hay không. Dùng đúng label đã map sẵn, khớp với
  // tên hiển thị trên lưới thẻ gói bên dưới.
  const currentPlanLabel = Object.values(PLANS).find(p => p.id === currentPlanId)?.label ?? currentPlanId.toUpperCase()

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        variant="hero"
        tone="gold"
        icon={<Icon name="wallet" size={26} />}
        eyebrow="Nâng tầm trải nghiệm"
        title="Gói dịch vụ gia đình"
        subtitle={sub
          ? `Gói hiện tại: ${currentPlanLabel} • Đã dùng ${formatBytes(sub.storage_used_bytes)} / ${formatBytes(sub.storage_limit_bytes)}`
          : 'Chọn gói lưu trữ phù hợp với gia đình bạn'}
        backTo="/settings"
        backLabel="Quay lại Cài đặt"
        actions={
          <Button size="sm" onClick={() => navigate('/subscription/history')} className="!bg-white/15 !border !border-white/40 !text-white hover:!bg-white/25">
            <Icon name="history" size={15} /> Lịch sử giao dịch
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
        {Object.values(PLANS).map(plan => {
          const isCurrent = currentPlanId === plan.id
          const isPopular = plan.id === 'premium'
          
          return (
            <div 
              key={plan.id} 
              className={`bg-wood-soft rounded-3xl border-2 p-6 md:p-8 shadow-card flex flex-col justify-between relative hover-lift ${
                isCurrent 
                  ? 'border-primary ring-2 ring-primary/5' 
                  : isPopular 
                    ? 'border-secondary shadow-premium/5' 
                    : 'border-border/80'
              }`}
            >
              {isPopular && !isCurrent && (
                <span className="absolute -top-3.5 left-6 bg-secondary text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full shadow-sm">
                  Phổ biến nhất
                </span>
              )}
              {isCurrent && (
                <span className="absolute -top-3.5 left-6 bg-primary text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full shadow-sm">
                  Đang hoạt động
                </span>
              )}

              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="font-extrabold text-ink text-xl">{plan.label}</h3>
                  <p className="text-xs font-semibold text-muted leading-relaxed">{plan.description}</p>
                </div>

                <div className="py-2">
                  <span className="text-3xl font-black text-ink">{formatVnd(plan.price)}</span>
                  {plan.price > 0 && <span className="text-xs font-bold text-muted ml-1">/ tháng</span>}
                </div>

                <ul className="space-y-2 pt-2 border-t border-warm-100">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2.5 text-xs font-bold text-ink-soft">
                      <span className="text-success text-sm leading-none">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 mt-6 border-t border-warm-100">
                {!isCurrent && plan.price > 0 && !paymentsEnabled ? (
                  <Button disabled className="w-full" variant="outline">
                    Sắp ra mắt
                  </Button>
                ) : !isCurrent && plan.price > 0 ? (
                  <Button 
                    onClick={() => navigate('/subscription/payment', { state: { planId: plan.id } })} 
                    className="w-full" 
                    variant={isPopular ? 'secondary' : 'outline'}
                  >
                    Nâng cấp ngay
                  </Button>
                ) : !isCurrent ? (
                  <Button 
                    disabled
                    className="w-full" 
                    variant="outline"
                  >
                    Mặc định
                  </Button>
                ) : (
                  <div className="w-full text-center py-2.5 bg-primary-light text-primary rounded-2xl text-xs font-extrabold border border-primary-light/50">
                    Gói hiện tại của bạn
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
