import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Icon } from '../../components/Icon'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { PairingShare } from '../../components/PairingShare'
import { EmptyState } from '../../components/EmptyState'
import { familyService, type PairingLink } from '../../services/familyService'
import { subscriptionService } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import type { IconName } from '../../components/Icon'

const NEXT_STEPS: { icon: IconName; label: string; desc: string; to: string }[] = [
  { icon: 'bandaids', label: 'Thêm lịch nhắc thuốc', desc: 'Để người thân không bao giờ quên liều quan trọng', to: '/health/medications' },
  { icon: 'calendar', label: 'Thêm ngày giỗ, sinh nhật', desc: 'Nhắc trước 3 ngày theo cả lịch Âm và Dương', to: '/calendar/add' },
  { icon: 'heart-pulse', label: 'Xem sức khỏe hôm nay', desc: 'Theo dõi uống nước, bước chân và liều thuốc', to: '/elder-care' },
]

/** "Thêm ông bà": con cháu tạo hộ tài khoản (tên + SĐT liên hệ), nhận link/QR để ông bà mở 1 lần trên máy của họ. */
export default function AddElderPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ name: string; pairing: PairingLink } | null>(null)
  // Hạn mức thành viên theo gói (lấy từ server): gói Miễn phí chỉ có 1 người (chính bạn) nên chưa thêm được ông bà.
  const [seats, setSeats] = useState<{ plan: string; planName: string; limit: number; count: number } | null>(null)
  const [limitHit, setLimitHit] = useState(false)

  const familyId = currentFamily?.id
  useEffect(() => {
    if (!familyId) return
    let alive = true
    Promise.all([subscriptionService.getCurrentSubscription(familyId), subscriptionService.getPlans(), familyService.getMembers(familyId)])
      .then(([sub, plans, members]) => {
        const plan = plans.data.data.plans.find(p => p.id === sub.data.data.plan)
        if (!alive || !plan || plan.max_members == null) return
        setSeats({ plan: plan.id, planName: plan.name, limit: plan.max_members, count: members.data.data.members.length })
      })
      .catch(() => { /* chỉ để hiển thị trước; server vẫn chặn khi vượt hạn mức */ })
    return () => { alive = false }
  }, [familyId])

  const full = seats ? seats.count >= seats.limit : limitHit

  if (!currentFamily || currentFamily.my_role !== 'admin') {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState
          icon={<Icon name="lock" size={36} className="text-muted" />}
          title="Chỉ quản trị viên gia đình mới thêm được người thân"
          message="Hãy nhờ người quản trị của gia đình thực hiện."
          action={<Button variant="outline" onClick={() => navigate('/family-group')}>Quay lại</Button>}
        />
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading || !name.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await familyService.createElder(currentFamily.id, {
        name: name.trim(),
        ...(phone.trim() ? { contact_phone: phone.trim() } : {}),
      })
      setResult({ name: res.data.data.elder.name, pairing: res.data.data.pairing })
    } catch (err) {
      if ((err as { response?: { data?: { code?: string } } })?.response?.data?.code === 'MEMBER_LIMIT') setLimitHit(true)
      setError(getFriendlyErrorMessage(err, 'Không thể tạo tài khoản, vui lòng thử lại.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-2xl">
      <PageHeader
        icon={<Icon name="user-plus" size={22} />}
        title="Thêm người thân"
        subtitle="Tạo sẵn tài khoản — người thân chỉ cần quét mã, không cần email hay mật khẩu"
        backTo="/family-group"
      />

      {result ? (
        <Card padding="lg" className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-success-light text-success flex items-center justify-center"><Icon name="check" size={20} weight="bold" /></span>
            <div>
              <p className="font-bold text-ink">Đã tạo tài khoản cho {result.name}</p>
              <p className="text-sm text-ink-soft font-medium">Đưa mã bên dưới cho người thân để đăng nhập trên điện thoại của họ.</p>
            </div>
          </div>
          <PairingShare url={result.pairing.url} expiresAt={result.pairing.expires_at} elderName={result.name} />

          {/* Bước tiếp theo — liên kết Luồng Chăm sóc ngay sau khi thêm ông bà */}
          <div className="border-t border-border pt-4 space-y-3">
            <p className="text-sm font-semibold text-ink">Trong khi chờ người thân quét mã, bạn có thể chuẩn bị sẵn:</p>
            {NEXT_STEPS.map(s => (
              <button
                key={s.to}
                type="button"
                onClick={() => navigate(s.to)}
                className="w-full flex items-center gap-3 text-left p-3 rounded-2xl bg-primary-light/40 hover:bg-primary-light transition-colors"
              >
                <span className="w-9 h-9 rounded-xl bg-primary/20 text-primary flex items-center justify-center flex-shrink-0">
                  <Icon name={s.icon} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{s.label}</p>
                  <p className="text-xs font-medium text-ink-soft">{s.desc}</p>
                </div>
                <Icon name="arrow-right" size={14} className="text-primary flex-shrink-0" />
              </button>
            ))}
          </div>

          <Button onClick={() => navigate('/family-group')} variant="dark" size="lg" className="w-full">Xong</Button>
        </Card>
      ) : (
        <Card padding="lg">
          {/* 3 bước giải thích flow trước khi điền form */}
          <div className="mb-6 flex flex-col sm:flex-row gap-3">
            {([
              { step: '1', icon: 'user-plus' as const, label: 'Nhập tên người thân', desc: 'Nhập tên để tạo tài khoản cho họ' },
              { step: '2', icon: 'qr-code' as const, label: 'Nhận mã QR', desc: 'Bạn sẽ nhận mã để gửi qua Zalo / SMS' },
              { step: '3', icon: 'scan' as const, label: 'Người thân quét mã', desc: 'Quét bằng camera — không cần mật khẩu' },
            ] as const).map(s => (
              <div key={s.step} className="flex items-start gap-3 flex-1 bg-warm-50 rounded-2xl px-4 py-3">
                <span className="w-7 h-7 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0 mt-0.5">{s.step}</span>
                <div>
                  <p className="text-sm font-bold text-ink">{s.label}</p>
                  <p className="text-xs font-medium text-ink-soft mt-0.5">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {(seats || limitHit) && (
            <div className={`mb-5 rounded-2xl px-4 py-3 text-sm font-medium ${full ? 'bg-danger-light text-danger' : 'bg-primary-light/50 text-ink-soft'}`} role="status">
              {seats && <p><b>Gói {seats.planName}</b>: đang có {seats.count}/{seats.limit} thành viên (tính cả bạn và người thân).</p>}
              {full && (
                <div className="mt-2 space-y-2">
                  <p>Gói hiện tại đã đủ chỗ nên chưa thêm được người thân. Hãy nâng cấp gói để thêm.</p>
                  <Button type="button" size="sm" onClick={() => navigate('/subscription')}>Xem các gói</Button>
                </div>
              )}
            </div>
          )}
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Input
              label="Tên người thân"
              placeholder="Ví dụ: Bà Lan"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={100}
              required
              autoFocus
            />
            <Input
              label="Số điện thoại người thân (không bắt buộc)"
              hint="Để con cháu gọi nhanh khi cần. Không dùng để đăng nhập."
              placeholder="0901 234 567"
              inputMode="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
            />
            {error && <p role="alert" className="text-sm font-semibold text-danger bg-danger-light rounded-xl px-4 py-3">{error}</p>}
            <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!name.trim() || full}>
              Tạo tài khoản và lấy mã QR
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}
