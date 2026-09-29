import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { authService } from '../../services/authService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatVnd(n: number) { return n === 0 ? 'Miễn phí' : `${n.toLocaleString('vi-VN')}đ` }
function formatBytes(b: number) { return b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(0)} MB` : `${(b / 1024 ** 3).toFixed(1)} GB` }

const PLAN_ORDER: PlanId[] = ['free', 'basic', 'premium', 'family_plus']

export default function PlansPage() {
  const navigate = useNavigate()
  const { currentFamily, members } = useFamilyStore()
  const { user } = useAuthStore()
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [paymentsEnabled, setPaymentsEnabled] = useState(false)
  const isElder = user?.role === 'elder'

  // Dialog xác nhận trước khi hạ cấp hoặc gia hạn
  const [confirmPlan, setConfirmPlan] = useState<PlanId | null>(null)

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

  const currentPlanId = (sub?.plan ?? 'free') as PlanId
  const currentPlanLabel = PLANS[currentPlanId]?.label ?? currentPlanId.toUpperCase()
  const currentIdx = PLAN_ORDER.indexOf(currentPlanId)

  // Số ngày còn lại của chu kỳ hiện tại
  const daysLeft = sub?.expires_at
    ? Math.ceil((new Date(sub.expires_at).getTime() - Date.now()) / 86400_000)
    : null

  const memberCount = members.length

  // Điều kiện để hiển thị dialog hạ cấp
  const confirmPlanData = confirmPlan ? PLANS[confirmPlan] : null
  const tooManyMembers = confirmPlan ? memberCount > (PLANS[confirmPlan]?.maxMembers ?? 0) : false
  const storageOver = confirmPlan && sub
    ? sub.storage_used_bytes > (PLANS[confirmPlan]?.storageBytes ?? 0)
    : false

  const handlePlanClick = (planId: PlanId) => {
    const planIdx = PLAN_ORDER.indexOf(planId)
    const isDowngrade = planIdx < currentIdx
    const isRenew = planId === currentPlanId
    if (isDowngrade || isRenew) {
      setConfirmPlan(planId)
    } else {
      navigate('/subscription/payment', { state: { planId } })
    }
  }

  const handleConfirmProceed = () => {
    if (!confirmPlan) return
    setConfirmPlan(null)
    navigate('/subscription/payment', { state: { planId: confirmPlan } })
  }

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

      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 ${currentPlanId === 'free' ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {Object.values(PLANS).filter(plan => currentPlanId === 'free' || plan.id !== 'free').map(plan => {
          const planId = plan.id as PlanId
          const isCurrent = currentPlanId === planId
          const planIdx = PLAN_ORDER.indexOf(planId)
          const isUpgrade = planIdx > currentIdx
          const isDowngrade = planIdx < currentIdx && planIdx > 0
          const isPopular = planId === 'premium'
          const showRenew = isCurrent && plan.price > 0 && daysLeft !== null && daysLeft <= 7

          return (
            <div
              key={plan.id}
              className={`bg-surface rounded-3xl border-2 p-6 md:p-8 shadow-card flex flex-col justify-between relative hover-lift ${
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
                {/* Gia hạn: cùng gói, còn <= 7 ngày */}
                {showRenew ? (
                  <Button onClick={() => handlePlanClick(planId)} className="w-full" variant="outline">
                    <Icon name="refresh" size={14} /> Gia hạn (còn {daysLeft} ngày)
                  </Button>
                ) : isCurrent ? (
                  <div className="w-full text-center py-2.5 bg-primary-light text-primary rounded-2xl text-xs font-extrabold border border-primary-light/50">
                    {daysLeft !== null ? `Còn ${daysLeft} ngày` : 'Gói hiện tại của bạn'}
                  </div>
                ) : isUpgrade && !paymentsEnabled ? (
                  <Button disabled className="w-full" variant="outline">Sắp ra mắt</Button>
                ) : isUpgrade ? (
                  <Button
                    onClick={() => handlePlanClick(planId)}
                    className="w-full"
                    variant={isPopular ? 'secondary' : 'outline'}
                  >
                    Nâng cấp ngay
                  </Button>
                ) : isDowngrade && paymentsEnabled ? (
                  <Button
                    onClick={() => handlePlanClick(planId)}
                    className="w-full opacity-70"
                    variant="outline"
                  >
                    Hạ cấp
                  </Button>
                ) : (
                  <Button disabled className="w-full" variant="outline">Mặc định</Button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Dialog xác nhận hạ cấp / gia hạn */}
      <Modal
        open={!!confirmPlan}
        onClose={() => setConfirmPlan(null)}
        title={
          confirmPlan && PLAN_ORDER.indexOf(confirmPlan) < currentIdx
            ? `Hạ cấp xuống ${confirmPlanData?.label}`
            : `Gia hạn gói ${confirmPlanData?.label}`
        }
        size="sm"
      >
        {confirmPlan && (
          <div className="space-y-4">
            {/* Chặn: vượt số thành viên */}
            {tooManyMembers ? (
              <>
                <div className="rounded-2xl bg-danger-light border border-danger/30 px-4 py-3 flex items-start gap-3">
                  <Icon name="users" size={18} className="text-danger flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-danger">
                    Gia đình bạn có <strong>{memberCount}</strong> thành viên, gói {confirmPlanData?.label} chỉ cho phép <strong>{confirmPlanData?.maxMembers}</strong>.
                    Vui lòng xóa bớt <strong>{memberCount - (confirmPlanData?.maxMembers ?? 0)}</strong> thành viên trước.
                  </p>
                </div>
                <div className="flex gap-3 pt-2">
                  <Button variant="ghost" onClick={() => setConfirmPlan(null)} className="flex-1">Đóng</Button>
                  <Button onClick={() => { setConfirmPlan(null); navigate('/family') }} className="flex-1">
                    Quản lý thành viên
                  </Button>
                </div>
              </>
            ) : (
              <>
                {/* Cảnh báo: vượt storage (không chặn) */}
                {storageOver && sub && (
                  <div className="rounded-2xl bg-warning-light border border-warning/30 px-4 py-3 flex items-start gap-3">
                    <Icon name="warning" size={18} className="text-warning flex-shrink-0 mt-0.5" />
                    <p className="text-sm font-semibold text-warning-dark">
                      Bạn đang dùng <strong>{formatBytes(sub.storage_used_bytes)}</strong>, vượt giới hạn <strong>{formatBytes(PLANS[confirmPlan]?.storageBytes ?? 0)}</strong> của gói mới.
                      Ảnh cũ vẫn được giữ nguyên, nhưng bạn sẽ không thể tải ảnh mới cho đến khi dung lượng dưới mức giới hạn.
                    </p>
                  </div>
                )}

                {/* Thông tin chu kỳ */}
                <p className="text-sm text-ink-soft">
                  {PLAN_ORDER.indexOf(confirmPlan) < currentIdx
                    ? `Gói sẽ chuyển xuống ${confirmPlanData?.label} ngay sau khi thanh toán — 30 ngày kể từ hôm nay.`
                    : `Gia hạn thêm 30 ngày vào chu kỳ hiện tại.`}
                </p>

                <div className="flex gap-3 pt-2">
                  <Button variant="ghost" onClick={() => setConfirmPlan(null)} className="flex-1">Huỷ</Button>
                  <Button
                    onClick={handleConfirmProceed}
                    variant={PLAN_ORDER.indexOf(confirmPlan) < currentIdx ? 'danger' : 'primary'}
                    className="flex-1"
                  >
                    {PLAN_ORDER.indexOf(confirmPlan) < currentIdx ? 'Xác nhận hạ cấp' : 'Gia hạn'}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
