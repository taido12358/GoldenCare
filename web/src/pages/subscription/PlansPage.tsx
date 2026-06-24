import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { PLANS } from '../../config/constants'

function formatVnd(n: number) { return n === 0 ? 'Miễn phí' : `${n.toLocaleString('vi-VN')}đ` }
function formatBytes(b: number) { return b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(0)} MB` : `${(b / 1024 ** 3).toFixed(1)} GB` }

export default function PlansPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    subscriptionService.getCurrentSubscription(currentFamily.id).then(r => setSub(r.data.data)).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily])

  if (user?.role === 'elder') return (
    <div className="page-container text-center py-12">
      <p className="text-muted">Tính năng này không khả dụng.</p>
    </div>
  )

  if (loading) return <PageLoader />

  const currentPlanId = sub?.plan ?? 'free'

  return (
    <div className="page-container">
      <button onClick={() => navigate('/settings')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Gói đăng ký</h1>
        {sub && <p className="text-sm text-muted mt-1">Đang dùng: <strong>{currentPlanId.toUpperCase()}</strong> · {formatBytes(sub.storage_used_bytes)} / {formatBytes(sub.storage_limit_bytes)}</p>}
      </div>

      <div className="flex flex-col gap-4">
        {Object.values(PLANS).map(plan => {
          const isCurrent = currentPlanId === plan.id
          const isPopular = plan.id === 'premium'
          return (
            <div key={plan.id} className={`bg-surface rounded-2xl border-2 p-5 shadow-card relative ${isCurrent ? 'border-primary' : isPopular ? 'border-secondary' : 'border-border'}`}>
              {isPopular && !isCurrent && <span className="absolute -top-3 left-5 bg-secondary text-white text-xs px-3 py-0.5 rounded-full font-medium">Phổ biến nhất</span>}
              {isCurrent && <span className="absolute -top-3 right-5 bg-primary text-white text-xs px-3 py-0.5 rounded-full font-medium">Đang dùng</span>}

              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-bold text-ink text-lg">{plan.label}</p>
                  <p className="text-sm text-muted">{plan.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-ink">{formatVnd(plan.price)}</p>
                  {plan.price > 0 && <p className="text-xs text-muted">/tháng</p>}
                </div>
              </div>

              <ul className="space-y-1.5 mb-4">
                {plan.features.map(f => <li key={f} className="flex items-center gap-2 text-sm text-ink-soft"><span className="text-success text-xs">✓</span>{f}</li>)}
              </ul>

              {!isCurrent && plan.price > 0 && (
                <Button onClick={() => navigate('/subscription/payment', { state: { planId: plan.id } })} className="w-full" variant={isPopular ? 'primary' : 'outline'}>
                  Nâng cấp {plan.label}
                </Button>
              )}
              {isCurrent && <Badge color="blue" className="w-full justify-center py-2">Gói hiện tại</Badge>}
            </div>
          )
        })}
      </div>

      <div className="mt-4 text-center">
        <button onClick={() => navigate('/subscription/history')} className="text-sm text-primary hover:underline">Xem lịch sử giao dịch</button>
      </div>
    </div>
  )
}
