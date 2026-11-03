import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Input } from '../../components/Input'
import { SubPageHeader } from '../../components/SubPageHeader'
import { PairingSteps, pairingValidity, shortPairUrl, usePairingActions } from '../../components/PairingShare'
import { PairQr } from '../../components/PairQr'
import { EmptyState } from '../../components/EmptyState'
import { familyService, type PairingLink } from '../../services/familyService'
import { subscriptionService } from '../../services/subscriptionService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import type { IconName } from '../../components/Icon'

const card = 'bg-surface border border-border rounded-4xl p-5 flex flex-col gap-4'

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
  const { copied, copy, share } = usePairingActions(result?.pairing.url ?? null, result?.name ?? name)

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
    <div className="max-w-[948px] mx-auto px-4 md:px-7 lg:px-6 py-6 md:py-7 space-y-4 animate-fade-in">
      <SubPageHeader backTo="/family-group" backLabel="Quay lại Gia đình" icon="qr-code" title="Thêm ông bà vào gia đình" subtitle="Ông bà không cần email, không cần mật khẩu — chỉ quét một mã" />

      {/* Thiết kế `10 · Cài đặt & Gói dịch vụ` → "Thêm ông bà — QR ghép cặp": Bước 1 (biểu mẫu) | Bước 2 (mã QR, 360px).
          Mã chỉ có sau khi server tạo tài khoản, nên trước đó cột phải là khung chờ — không hiện mã giả. */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <section className={`${card} animate-slide-up`} style={{ animationDelay: '80ms', opacity: 0 }} aria-labelledby="ae-step1">
          <h2 id="ae-step1" className="font-display text-lg font-bold text-ink">Bước 1 — Nhập tên ông bà</h2>

          {(seats || limitHit) && !result && (
            <div className={`rounded-2xl px-4 py-3 text-sm font-medium ${full ? 'bg-danger-light text-danger' : 'bg-primary-light/50 text-ink-soft'}`} role="status">
              {seats && <p><b>Gói {seats.planName}</b>: đang có {seats.count}/{seats.limit} thành viên (tính cả bạn và người thân).</p>}
              {full && (
                <div className="mt-2 space-y-2">
                  <p>Gói hiện tại đã đủ chỗ nên chưa thêm được người thân. Hãy nâng cấp gói để thêm.</p>
                  <Button type="button" size="sm" onClick={() => navigate('/subscription')}>Xem các gói</Button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4" noValidate>
            <Input
              label="Tên hiển thị"
              hint="Tên này hiện trên máy của ông bà và trong cả nhà."
              placeholder="Ví dụ: Bà Nguyễn Thị Lan"
              value={result ? result.name : name}
              onChange={e => setName(e.target.value)}
              maxLength={100}
              required
              autoFocus
              disabled={!!result}
            />
            <Input
              label="Số điện thoại liên hệ"
              hint="Không bắt buộc. Dùng để con cháu gọi nhanh từ hồ sơ."
              placeholder="0912 345 678"
              inputMode="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              disabled={!!result}
            />
            <p className="flex gap-2 rounded-2xl bg-warm-50 px-4 py-3 text-[13px] leading-5 text-ink-faint">
              <Icon name="info" size={16} className="mt-0.5 flex-shrink-0" />
              Tài khoản của ông bà do bạn tạo và quản lý. Ông bà vào bằng mã QR, giao diện luôn ở chế độ chữ lớn và không có phần thanh toán.
            </p>
            {error && <p role="alert" className="text-sm font-semibold text-danger bg-danger-light rounded-xl px-4 py-3">{error}</p>}
            {result ? (
              <p role="status" className="flex items-center gap-2 rounded-2xl bg-success-light px-4 py-3 text-sm font-bold text-success">
                <Icon name="check" size={18} weight="bold" className="flex-shrink-0" /> Đã tạo tài khoản cho {result.name}
              </p>
            ) : (
              <Button type="submit" className="w-full" loading={loading} disabled={!name.trim() || full}>
                Tạo tài khoản và sinh mã
              </Button>
            )}
          </form>
        </section>

        <section className={`${card} items-center text-center`} aria-labelledby="ae-step2">
          <h2 id="ae-step2" className="font-display text-[17px] font-bold text-ink">Bước 2 — Đưa máy cho ông bà quét</h2>
          {result ? (
            <PairQr value={result.pairing.url} size={200} label={`Mã QR đăng nhập cho ${result.name}`} />
          ) : (
            <div className="flex h-[200px] w-[200px] flex-col items-center justify-center gap-2 rounded-[20px] border border-border bg-warm-50 px-6 text-xs font-semibold text-ink-soft" aria-hidden>
              <Icon name="qr-code" size={28} className="text-ink" />
              Mã QR hiện ở đây sau khi tạo tài khoản
            </div>
          )}
          <p className="inline-flex items-center gap-2 rounded-xl bg-secondary-light px-3 py-2 text-xs font-extrabold text-secondary">
            <Icon name="info" size={14} className="flex-shrink-0" />
            {result ? `Mã dùng được trong ${pairingValidity(result.pairing.expires_at)}` : 'Mã chỉ dùng được một lần'}
          </p>
          <div className="flex w-full items-center gap-2 rounded-2xl bg-warm-50 p-3 text-left">
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink-soft">
              {result ? shortPairUrl(result.pairing.url) : 'Đường dẫn đăng nhập sẽ hiện ở đây'}
            </span>
            <button
              type="button"
              onClick={copy}
              disabled={!result}
              aria-label={copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}
              className="flex-shrink-0 rounded-xl bg-surface p-2 text-ink hover:text-primary-dark disabled:opacity-40 transition-colors"
            >
              <Icon name={copied ? 'check' : 'copy'} size={15} />
            </button>
          </div>
          <Button variant="outline" size="sm" onClick={share} disabled={!result} className="w-full md:w-auto">Gửi qua Zalo / tin nhắn</Button>
          <div className="w-full text-left"><PairingSteps compact /></div>
        </section>
      </div>

      {/* Bước tiếp theo — liên kết Luồng Chăm sóc ngay sau khi thêm ông bà */}
      {result && (
        <section className={card} aria-labelledby="ae-next">
          <h2 id="ae-next" className="text-sm font-semibold text-ink">Trong khi chờ người thân quét mã, bạn có thể chuẩn bị sẵn:</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full">
            {NEXT_STEPS.map((s, si) => (
              <button
                key={s.to}
                type="button"
                onClick={() => navigate(s.to)}
                className="w-full flex items-center gap-3 text-left p-3 rounded-2xl bg-primary-light/40 hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-slide-up"
                style={{ animationDelay: `${si * 60}ms`, opacity: 0 }}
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
          <Button onClick={() => navigate('/family-group')} className="w-full md:w-auto">Xong</Button>
        </section>
      )}
    </div>
  )
}
