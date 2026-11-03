import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { authService } from '../../services/authService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { PageLoader } from '../../components/Spinner'
import { SubPageHeader } from '../../components/SubPageHeader'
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

  // Ông bà không bao giờ thấy gói/giá (ràng buộc i) — chặn cả ở route lẫn khi render.
  if (isElder) return <Navigate to="/elder-home" replace />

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

  // Thiết kế `10 · Cài đặt & Gói dịch vụ` → "So sánh gói dịch vụ": luôn đủ 4 gói + khối "Khi hạ gói" (ràng buộc iii).
  return (
    <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <SubPageHeader
        backTo="/settings"
        backLabel="Quay lại Cài đặt"
        icon="wallet"
        title="Gói dịch vụ gia đình"
        subtitle={sub
          ? `Gói hiện tại: ${currentPlanLabel} · Đã dùng ${formatBytes(sub.storage_used_bytes)} / ${formatBytes(sub.storage_limit_bytes)}`
          : 'Chọn gói lưu trữ phù hợp với gia đình bạn'}
        actions={
          <Button size="sm" variant="outline" onClick={() => navigate('/subscription/history')}>
            <Icon name="history" size={16} /> Lịch sử giao dịch
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-3">
        {Object.values(PLANS).map(plan => {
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
              className={`bg-surface rounded-4xl border-2 p-6 md:p-7 flex flex-col justify-between relative animate-scale-in hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 ${
                isCurrent
                  ? 'border-primary ring-2 ring-primary/5'
                  : isPopular
                    ? 'border-secondary shadow-premium/5'
                    : 'border-border/80'
              }`}
              style={{ animationDelay: `${planIdx * 60}ms`, opacity: 0 }}
            >
              {isPopular && !isCurrent && (
                <span className="absolute -top-3.5 left-6 bg-secondary text-white text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                  Phổ biến nhất
                </span>
              )}
              {isCurrent && (
                <span className="absolute -top-3.5 left-6 bg-primary text-on-primary text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                  Đang hoạt động
                </span>
              )}

              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="font-display font-extrabold text-ink text-xl">{plan.label}</h3>
                  <p className="text-xs font-semibold text-ink-soft leading-relaxed">{plan.description}</p>
                </div>

                <div className="py-2">
                  <span className="font-display text-3xl font-extrabold text-ink">{formatVnd(plan.price)}</span>
                  {plan.price > 0 && <span className="text-xs font-bold text-ink-soft ml-1">/ tháng</span>}
                </div>

                <ul className="space-y-2 pt-3 border-t border-border">
                  {plan.features.map((f, fi) => (
                    <li key={f} className="flex items-start gap-2 text-[13px] font-semibold text-ink-soft animate-slide-right" style={{ animationDelay: `${fi * 35}ms`, opacity: 0 }}>
                      <Icon name="check" size={16} weight="bold" className="text-sage flex-shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 mt-6 border-t border-border">
                {/* Gia hạn: cùng gói, còn <= 7 ngày */}
                {showRenew ? (
                  <Button onClick={() => handlePlanClick(planId)} className="w-full" variant="outline">
                    <Icon name="refresh" size={14} /> Gia hạn (còn {daysLeft} ngày)
                  </Button>
                ) : isCurrent ? (
                  <div className="w-full text-center py-2.5 bg-primary-light text-primary-dark rounded-2xl text-xs font-extrabold">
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
                  <Button disabled className="w-full" variant="outline">{planId === 'free' ? 'Gói mặc định' : 'Mặc định'}</Button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <section aria-labelledby="downgrade-title" className="rounded-2.5xl bg-sage-light px-5 py-5 md:px-6 flex items-start gap-3">
        <Icon name="shield" size={24} className="text-sage-dark flex-shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <h2 id="downgrade-title" className="font-sans text-base font-extrabold text-sage-dark">Khi hạ gói</h2>
          <p className="text-sm text-ink">Hạ gói hoặc hết hạn <strong>chỉ khoá tải mới, ảnh cũ giữ nguyên</strong>. Cả nhà vẫn xem, tải về và chia sẻ mọi kỷ niệm đã lưu như bình thường.</p>
          <p className="text-sm text-ink-soft">Khi dung lượng đã dùng thấp hơn giới hạn của gói (hoặc nâng gói trở lại), việc tải ảnh mới mở lại ngay.</p>
        </div>
      </section>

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
                  <Button onClick={() => { setConfirmPlan(null); navigate('/family-group') }} className="flex-1">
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
                      Gói mới chỉ khoá tải mới, ảnh cũ giữ nguyên — bạn tải ảnh mới lại được khi dung lượng dưới mức giới hạn.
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
