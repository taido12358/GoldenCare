import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { healthService, type TodayData, type TodayEvent } from '../../services/healthService'
import { familyService, type FamilyMember } from '../../services/familyService'
import { PageLoader } from '../../components/Spinner'
import { Button } from '../../components/Button'
import { Avatar } from '../../components/Avatar'
import { Icon, type IconName } from '../../components/Icon'
import { InstallCard } from '../../components/InstallCard'
import { HealthConsentCard } from '../../components/HealthConsentCard'
import { VoiceReminderCard } from '../../components/VoiceReminderCard'
import { toast } from '../../store/useToastStore'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'

const GLASS_ML = 250

/** Giờ máy dạng HH:MM — so với giờ hẹn của thuốc (cùng dạng chuỗi). */
const hhmmNow = (): string => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Câu đọc-to cho sự kiện — ngôn ngữ ấm áp, không ghi ngày tháng khô khan. */
function eventSentence(ev: TodayEvent): string {
  const title = ev.title.charAt(0).toLowerCase() + ev.title.slice(1)
  if (ev.days_until === 0) return `Hôm nay là ${title} ạ.`
  if (ev.days_until === 1) return `Ngày mai là ${title} ạ.`
  return `Còn ${ev.days_until} ngày nữa là ${title}.`
}

/** Thẻ lớn dùng chung: tile icon + tiêu đề, nội dung bên dưới. Phẳng, không gradient/animation (Rule/05). */
function TodayCard({ icon, title, tone = 'primary', children }: { icon: IconName; title: string; tone?: 'primary' | 'success'; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="bg-surface rounded-3xl border border-border p-6 space-y-4">
      <div className="flex items-center gap-3">
        <span className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${tone === 'success' ? 'bg-success-light text-success' : 'bg-primary-light text-primary'}`}>
          <Icon name={icon} size={26} />
        </span>
        <h2 className="text-2xl font-bold text-ink leading-tight">{title}</h2>
      </div>
      {children}
    </section>
  )
}

/**
 * "Hôm nay" của ông bà (Rule/05): mỗi việc một thẻ lớn, một chạm; chữ ≥ 20px, nút ≥ 56px; ngôn ngữ ấm áp;
 * không hero/gradient/animation; không thanh toán/dung lượng. Một request duy nhất (GET …/today).
 */
export default function ElderHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [data, setData] = useState<TodayData | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [savingMed, setSavingMed] = useState(false)
  const [savingWater, setSavingWater] = useState(false)
  const [checkingIn, setCheckingIn] = useState(false)
  const [checkedInStatus, setCheckedInStatus] = useState<'healthy'|'tired'|'call_me'|null>(null)
  const [callableMembers, setCallableMembers] = useState<FamilyMember[]>([])
  const setGlobalGreetingUnread = useGreetingUnreadStore(s => s.setCount)

  const load = useCallback(async () => {
    if (!currentFamily || !user) { setLoading(false); return }
    try {
      const res = await healthService.getToday(currentFamily.id, user.id)
      setData(res.data.data)
      setGlobalGreetingUnread(res.data.data.unread_greetings ?? 0)
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [currentFamily, user, setGlobalGreetingUnread])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!currentFamily) return
    familyService.getMembers(currentFamily.id)
      .then(r => {
        const phones = r.data.data.members.filter(m => m.role !== 'elder' && !!(m.contact_phone || m.phone))
        setCallableMembers(phones)
      })
      .catch(() => {})
  }, [currentFamily])

  // Quay lại ứng dụng (mở lại từ màn hình chính) → làm mới để không hiện dữ liệu cũ.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const takeMed = async () => {
    const next = data?.medications.next
    if (!data || !next || savingMed) return
    setSavingMed(true)
    const before = data
    // Cập nhật ngay để ông bà thấy kết quả (liều kế tiếp / "đủ thuốc"); lỗi thì hoàn lại + báo rõ — dữ liệu thuốc không được "giả thành công".
    const logs = data.medications.logs.map(l => l.id === next.id ? { ...l, status: 'taken' as const } : l)
    const pending = logs.find(l => l.status === 'pending')
    setData({
      ...data,
      medications: {
        ...data.medications, logs, taken: data.medications.taken + 1,
        next: pending ? { ...pending, is_overdue: pending.scheduled_time < hhmmNow() } : null,
      },
    })
    if (navigator.vibrate) navigator.vibrate(15)
    try {
      await healthService.updateMedicationLog(next.id, 'taken')
      toast.success(`Đã ghi nhận: đã uống ${next.medication_name}`)
    } catch {
      setData(before)
      toast.error('Chưa ghi nhận được. Bác bấm lại giúp con nhé.')
    } finally {
      setSavingMed(false)
    }
  }

  const doCheckIn = async (status: 'healthy'|'tired'|'call_me') => {
    if (!currentFamily || checkingIn) return
    setCheckingIn(true)
    try {
      const res = await healthService.checkIn(currentFamily.id, undefined, status)
      setCheckedInStatus(status)
      const recipients = res.data?.data?.recipients ?? 0
      if (recipients > 0) {
        const msg = status === 'call_me' ? 'Đã báo con cháu: Bác muốn được gọi!' : status === 'tired' ? 'Đã báo con cháu: Bác hơi mệt.' : 'Đã báo con cháu: Bác đang khỏe!'
        toast.success(msg)
      } else {
        toast.success('Đã lưu trạng thái. Chưa có con cháu đăng ký nhận thông báo — bác gọi điện trực tiếp nhé.')
      }
    } catch {
      toast.error('Chưa gửi được. Bác thử lại nhé.')
    } finally {
      setCheckingIn(false)
    }
  }

  const drinkWater = async () => {
    if (!data || savingWater) return
    setSavingWater(true)
    const before = data
    const ml = data.water.ml + GLASS_ML
    setData({ ...data, water: { ...data.water, ml } })
    try {
      await healthService.upsertRecord(data.date, { water_intake_ml: ml })
    } catch {
      setData(before)
      toast.error('Chưa ghi nhận được. Bác bấm lại giúp con nhé.')
    } finally {
      setSavingWater(false)
    }
  }

  if (loading) return <PageLoader />

  const meds = data?.medications
  const next = meds?.next ?? null
  // allTaken chỉ đúng khi SỐ ĐÃ UỐNG bằng TỔNG — không được dùng "không còn pending" vì khi
  // liều hết hạn → chuyển sang 'missed', next=null nhưng vẫn có liều bỏ lỡ (F-005).
  const allTaken = !!meds && meds.total > 0 && meds.taken === meds.total
  const hasMissed = !!meds && (meds.missed ?? 0) > 0
  const waterPct = data ? Math.min(100, Math.round((data.water.ml / data.water.goal_ml) * 100)) : 0
  const nearest = data?.events[0] ?? null
  const unread = data?.unread_greetings ?? 0

  const tiles: { label: string; icon: IconName; to: string; badge?: number }[] = [
    { label: 'Ảnh kỷ niệm', icon: 'image', to: '/photos' },
    { label: 'Lời chúc', icon: 'mail-heart', to: '/greetings', badge: unread },
    { label: 'Lịch sự kiện', icon: 'calendar', to: '/calendar' },
    { label: 'Sức khỏe', icon: 'heart-pulse', to: '/health' },
  ]

  return (
    <div className="max-w-2xl mx-auto px-5 py-8 space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl md:text-4xl font-bold text-ink leading-tight">Xin chào, {user?.name ?? 'bác'}</h1>
        <p className="text-xl font-semibold text-ink-soft">
          {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </header>

      {/* 3-state check-in — báo trạng thái sức khỏe cho con cháu */}
      {checkedInStatus ? (
        <div className={`w-full rounded-3xl border p-6 flex items-center gap-5 ${checkedInStatus === 'call_me' ? 'bg-danger-light border-danger/30' : checkedInStatus === 'tired' ? 'bg-warning/10 border-warning/30' : 'bg-success-light border-success/30'}`}>
          <span className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 ${checkedInStatus === 'call_me' ? 'bg-danger/20 text-danger' : checkedInStatus === 'tired' ? 'bg-warning/20 text-warning' : 'bg-success/20 text-success'}`}>
            <Icon name={checkedInStatus === 'call_me' ? 'phone' : checkedInStatus === 'tired' ? 'warning' : 'check'} size={34} weight="fill" />
          </span>
          <span className="space-y-1">
            <span className="block text-2xl font-bold text-ink leading-tight">
              {checkedInStatus === 'call_me' ? 'Đã báo: Muốn được gọi lại' : checkedInStatus === 'tired' ? 'Đã báo: Tôi hơi mệt' : 'Đã báo: Tôi đang khỏe!'}
            </span>
            <span className="block text-xl text-ink-soft">Con cháu đã nhận được thông báo rồi ạ.</span>
          </span>
          <button type="button" onClick={() => setCheckedInStatus(null)} className="ml-auto text-sm text-muted hover:text-ink-soft flex-shrink-0">Đổi</button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xl font-semibold text-ink-soft px-1">Hôm nay bác thế nào?</p>
          <div className="grid grid-cols-3 gap-3">
            <button onClick={() => doCheckIn('healthy')} disabled={checkingIn} className="rounded-3xl border bg-success-light border-success/30 p-4 flex flex-col items-center gap-2 text-center active:brightness-95 disabled:opacity-60">
              <span className="w-12 h-12 rounded-2xl bg-success/20 text-success flex items-center justify-center">
                <Icon name="heart" size={26} weight="fill" />
              </span>
              <span className="text-lg font-bold text-ink leading-tight">Tôi khỏe</span>
            </button>
            <button onClick={() => doCheckIn('tired')} disabled={checkingIn} className="rounded-3xl border bg-warning/10 border-warning/30 p-4 flex flex-col items-center gap-2 text-center active:brightness-95 disabled:opacity-60">
              <span className="w-12 h-12 rounded-2xl bg-warning/20 text-warning flex items-center justify-center">
                <Icon name="warning" size={26} weight="fill" />
              </span>
              <span className="text-lg font-bold text-ink leading-tight">Hơi mệt</span>
            </button>
            <button onClick={() => doCheckIn('call_me')} disabled={checkingIn} className="rounded-3xl border bg-danger-light border-danger/30 p-4 flex flex-col items-center gap-2 text-center active:brightness-95 disabled:opacity-60">
              <span className="w-12 h-12 rounded-2xl bg-danger/20 text-danger flex items-center justify-center">
                <Icon name="phone" size={26} weight="fill" />
              </span>
              <span className="text-lg font-bold text-ink leading-tight">Gọi cho tôi</span>
            </button>
          </div>
        </div>
      )}

      <HealthConsentCard />
      <InstallCard />

      {failed && !data && (
        <section role="alert" className="bg-surface rounded-3xl border border-border p-6 space-y-4 text-center">
          <p className="text-xl text-ink-soft leading-relaxed">Chưa tải được thông tin hôm nay ạ. Bác kiểm tra mạng rồi thử lại nhé.</p>
          <Button onClick={() => { setLoading(true); void load() }} size="lg" className="w-full min-h-[56px] text-xl">Thử lại</Button>
        </section>
      )}

      {currentFamily && <VoiceReminderCard familyId={currentFamily.id} elder />}

      {meds && meds.total > 0 && (
        <TodayCard icon="pill" title="Uống thuốc" tone={allTaken ? 'success' : 'primary'}>
          {allTaken ? (
            <p className="text-xl text-ink font-semibold leading-relaxed">Hôm nay bác đã uống đủ thuốc rồi ạ. Giỏi quá!</p>
          ) : hasMissed && !next ? (
            <p className="text-xl font-semibold text-warning leading-relaxed">
              Có {meds.missed} liều chưa uống hôm nay. Nhờ con cháu giúp bác nhé.
            </p>
          ) : next ? (
            <>
              {hasMissed && (
                <p className="text-base font-semibold text-warning mb-2">Lưu ý: có {meds.missed} liều đã qua giờ.</p>
              )}
              <div>
                <p className="text-2xl font-bold text-ink leading-snug">{next.medication_name}</p>
                <p className="text-xl text-ink-soft mt-1">
                  Lúc {next.scheduled_time}{next.dosage ? ` · ${next.dosage}` : ''}
                </p>
                {next.is_overdue && <p className="text-xl font-semibold text-warning mt-2">Đã qua giờ một chút rồi, bác uống ngay nhé.</p>}
              </div>
              {/* Xanh (tương phản chữ trắng ≥ 4.5:1) thay vì cam thương hiệu (3.6:1) cho hành động quan trọng nhất */}
              <Button onClick={takeMed} loading={savingMed} size="lg" className="w-full min-h-[64px] text-2xl !bg-success hover:!brightness-110">
                <Icon name="check" size={28} weight="bold" /> Đã uống
              </Button>
            </>
          ) : null}
        </TodayCard>
      )}

      {data && (
        <TodayCard icon="droplet" title="Uống nước">
          <div>
            <p className="text-xl text-ink font-semibold">{data.water.ml} / {data.water.goal_ml} ml</p>
            <div className="mt-3 h-4 rounded-full bg-primary-light overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={waterPct} aria-label="Lượng nước đã uống hôm nay">
              <div className="h-full bg-primary rounded-full" style={{ width: `${waterPct}%` }} />
            </div>
          </div>
          <Button onClick={drinkWater} loading={savingWater} variant="outline" size="lg" className="w-full min-h-[64px] text-2xl">
            <Icon name="plus" size={26} weight="bold" /> Thêm 1 ly ({GLASS_ML} ml)
          </Button>
        </TodayCard>
      )}

      {data?.steps && (
        <TodayCard icon="footprints" title="Đi bộ">
          <p className="text-xl text-ink font-semibold">{data.steps.steps.toLocaleString('vi-VN')} / {data.steps.goal.toLocaleString('vi-VN')} bước</p>
        </TodayCard>
      )}

      {nearest && (
        <TodayCard icon="calendar-heart" title="Sắp tới">
          <button
            type="button"
            onClick={() => navigate(`/calendar/event/${nearest.id}`)}
            className="w-full text-left hover:bg-warm-50 active:brightness-95 rounded-2xl -mx-1 px-1 py-1 transition-colors"
          >
            <p className="text-xl text-ink font-semibold leading-relaxed">{eventSentence(nearest)}</p>
          </button>
          {data && data.events.length > 1 && (
            <ul className="space-y-2">
              {data.events.slice(1, 3).map(ev => (
                <li key={`${ev.id}-${ev.solar_date}`}>
                  <button
                    type="button"
                    onClick={() => navigate(`/calendar/event/${ev.id}`)}
                    className="w-full text-left text-lg text-ink-soft hover:text-ink hover:bg-warm-50 active:brightness-95 rounded-2xl -mx-1 px-1 py-1 transition-colors"
                  >
                    {ev.title} — {ev.days_until === 0 ? 'hôm nay' : `còn ${ev.days_until} ngày`}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => navigate('/calendar')}
            className="text-xl font-bold text-primary hover:text-primary-dark transition-colors"
          >
            Xem toàn bộ lịch →
          </button>
        </TodayCard>
      )}

      {/* Gọi điện nhanh: con cháu có số điện thoại — 1 chạm gọi ngay (Rule/05) */}
      {callableMembers.length > 0 && (
        <section aria-label="Gọi điện nhanh" className="bg-surface rounded-3xl border border-border p-6 space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl bg-success-light text-success flex items-center justify-center flex-shrink-0">
              <Icon name="phone" size={26} />
            </span>
            <h2 className="text-2xl font-bold text-ink leading-tight">Gọi điện nhanh</h2>
          </div>
          <div className="space-y-3">
            {callableMembers.slice(0, 4).map(m => (
              <a
                key={m.id}
                href={`tel:${(m.contact_phone || m.phone)!.replace(/\s/g, '')}`}
                className="flex items-center gap-4 min-h-[72px] rounded-2xl border border-border bg-warm-50 hover:bg-success-light active:brightness-95 transition-colors px-4"
              >
                <Avatar src={m.avatar_url} name={m.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-bold text-ink leading-tight truncate">{m.name}</p>
                  <p className="text-base text-ink-soft truncate">{m.contact_phone || m.phone}</p>
                </div>
                <span className="w-12 h-12 rounded-full bg-success text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Icon name="phone" size={22} weight="fill" />
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Kể chuyện: hành động nổi bật — ông bà kể, cả nhà nghe lại (ADR-0010) */}
      <button
        onClick={() => navigate('/story')}
        className="w-full bg-primary-light border border-border rounded-3xl p-6 min-h-[112px] flex items-center gap-5 text-left hover:brightness-95 active:brightness-95 transition"
      >
        <span className="w-16 h-16 rounded-2xl bg-surface text-primary flex items-center justify-center flex-shrink-0"><Icon name="microphone" size={34} weight="fill" /></span>
        <span className="space-y-1">
          <span className="block text-2xl font-bold text-ink leading-tight">Kể chuyện</span>
          <span className="block text-xl text-ink-soft leading-snug">Bác kể, con cháu nghe lại và giữ làm kỷ niệm</span>
        </span>
      </button>

      {/* Hỏi trợ lý: hỏi bằng giọng nói, trả lời to + đọc thành tiếng (ADR-0010 GĐ3B) */}
      <button
        onClick={() => navigate('/assistant')}
        className="w-full bg-surface border border-border rounded-3xl p-6 min-h-[112px] flex items-center gap-5 text-left hover:bg-primary-light active:bg-primary-light transition-colors"
      >
        <span className="w-16 h-16 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="sparkle" size={34} weight="fill" /></span>
        <span className="space-y-1">
          <span className="block text-2xl font-bold text-ink leading-tight">Hỏi trợ lý</span>
          <span className="block text-xl text-ink-soft leading-snug">Hỏi lịch, giờ uống thuốc, ngày Âm — hoặc nhờ nhắn con cháu</span>
        </span>
      </button>

      <nav aria-label="Các mục chính" className="grid grid-cols-2 gap-4">
        {tiles.map(t => (
          <button
            key={t.to}
            onClick={() => navigate(t.to)}
            className="relative bg-surface border border-border rounded-3xl p-5 min-h-[128px] flex flex-col items-center justify-center gap-3 text-ink hover:bg-primary-light active:bg-primary-light transition-colors"
          >
            <span className="text-primary"><Icon name={t.icon} size={40} /></span>
            <span className="text-xl font-bold text-center leading-tight">{t.label}</span>
            {!!t.badge && (
              <span className="absolute top-3 right-3 min-w-[32px] h-8 px-2 rounded-full bg-primary text-white text-lg font-bold flex items-center justify-center" aria-label={`${t.badge} lời chúc mới`}>{t.badge}</span>
            )}
          </button>
        ))}
      </nav>
    </div>
  )
}
