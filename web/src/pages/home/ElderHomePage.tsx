import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { healthService, type TodayData } from '../../services/healthService'
import { familyService, type FamilyMember } from '../../services/familyService'
import { PageLoader } from '../../components/Spinner'
import { Icon, type IconName } from '../../components/Icon'
import { ElderCheckIn } from '../../components/ElderCheckIn'
import { HealthConsentCard } from '../../components/HealthConsentCard'
import { StateErrorElder } from '../../components/StateBlocks'
import { canSpeak, speak, stopSpeaking } from '../../utils/speech'
import { solarToLunar, getCanChiYear } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'

const GLASS_ML = 250

/** Giờ máy dạng HH:MM — so với giờ hẹn của thuốc (cùng dạng chuỗi). */
const hhmmNow = (): string => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Cách gọi ông bà theo giới tính trong hồ sơ; chưa rõ thì "bác" như câu chữ cũ. */
function elderHonorific(gender: 'male' | 'female' | null | undefined): string {
  return gender === 'female' ? 'bà' : gender === 'male' ? 'ông' : 'bác'
}

/** Hàng hành động lớn của ông bà: cao ≥ 64px, chữ 24px, icon 28px (ràng buộc ii). */
const elderRow = 'w-full min-h-[72px] rounded-3xl px-6 py-3 flex items-center gap-4 text-left text-2xl font-extrabold transition-[filter] active:brightness-95 disabled:opacity-60'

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
  // allTaken chỉ đúng khi SỐ ĐÃ UỐNG bằng TỔNG — không dùng "không còn pending" vì liều hết hạn chuyển sang
  // 'missed', next=null nhưng vẫn có liều bỏ lỡ (F-005).
  const allTaken = !!meds && meds.total > 0 && meds.taken === meds.total
  const hasMissed = !!meds && (meds.missed ?? 0) > 0
  const unread = data?.unread_greetings ?? 0
  const xung = elderHonorific(user?.gender)
  const Xung = xung.charAt(0).toUpperCase() + xung.slice(1)

  const now = new Date()
  const lunar = solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const solarText = now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const lunarText = `${lunar.lunarDay} tháng ${lunar.lunarMonth}${lunar.isLeapMonth ? ' nhuận' : ''} âm lịch, năm ${getCanChiYear(lunar.lunarYear)}`
  const firstName = user?.name?.trim().split(/\s+/).pop() ?? ''

  const readAloud = () => {
    stopSpeaking()
    const parts = [`Chào ${xung} ${firstName}.`, `Hôm nay là ${solarText}, ${lunarText}.`]
    if (meds && meds.total > 0) {
      if (allTaken) parts.push(`Hôm nay ${xung} đã uống đủ thuốc.`)
      else if (next) parts.push(`Liều thuốc tiếp theo là ${next.medication_name}, lúc ${next.scheduled_time}.`)
    }
    if (unread > 0) parts.push(`${Xung} có ${unread} lời chúc mới của con cháu.`)
    speak(parts.join(' '))
  }

  // 3 mục điều hướng (ràng buộc ii) + hàng Kể chuyện + Đổi ảnh đại diện. Không có Lịch/Cài đặt (ràng buộc i).
  const familyRows: { label: string; icon: IconName; to: string; badge?: number; tone?: 'primary' }[] = [
    { label: 'Nhắn tin cho con cháu', icon: 'chat-circle', to: '/greetings', badge: unread, tone: 'primary' },
    { label: 'Xem ảnh kỷ niệm', icon: 'image', to: '/photos' },
    { label: 'Xem cây gia phả', icon: 'share', to: '/family-tree' },
    { label: 'Kể chuyện cho con cháu nghe', icon: 'microphone', to: '/story' },
    { label: 'Đổi ảnh đại diện', icon: 'user', to: '/profile' },
  ]

  // Thiết kế `04 · Trang chủ & 2 vai` → "Trang chủ Ông bà" + docs/design/dac-ta-man-trong-yeu.md mục 3.
  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8 md:py-11 space-y-10">
      {/* Thẻ chào */}
      <section className="bg-surface border border-border rounded-4xl px-6 md:px-9 py-8 space-y-3 animate-fade-in">
        <h1 className="font-display text-[34px] md:text-[40px] font-extrabold text-ink leading-tight animate-slide-down" style={{ animationDelay: '60ms', opacity: 0 }}>Chào {xung} {firstName}</h1>
        <p className="text-2xl font-bold text-ink-soft leading-snug animate-fade-in" style={{ animationDelay: '150ms', opacity: 0 }}>
          <span className="capitalize">{solarText}</span><br />{lunarText}
        </p>
        {canSpeak() && (
          <button type="button" onClick={readAloud} className="inline-flex items-center gap-3 rounded-3xl border-2 border-primary px-6 min-h-[64px] text-2xl font-extrabold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
            <Icon name="chat-circle" size={28} /> Đọc to trang này
          </button>
        )}
      </section>

      {failed && !data && (
        <StateErrorElder onRetry={() => { setLoading(true); void load() }} />
      )}

      {/* Sức khoẻ hôm nay */}
      {data && (
        <section aria-labelledby="eh-health" className="space-y-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
          <h2 id="eh-health" className="font-display text-[28px] font-extrabold text-ink">Sức khoẻ hôm nay</h2>

          {meds && meds.total > 0 && (
            allTaken ? (
              <p className={`${elderRow} bg-sage-light text-sage-dark`}><Icon name="check-circle" size={28} /> {Xung} đã uống đủ thuốc hôm nay</p>
            ) : next ? (
              <div className="space-y-2">
                {/* Nền xanh (chữ trắng ≥ 4.5:1) cho hành động quan trọng nhất */}
                <button type="button" onClick={takeMed} disabled={savingMed} className={`${elderRow} bg-sage text-white`}>
                  <Icon name="pill" size={28} /> Tôi đã uống thuốc
                </button>
                <p className="px-2 text-2xl text-ink-soft">
                  {next.medication_name} · lúc {next.scheduled_time}{next.dosage ? ` · ${next.dosage}` : ''}
                  {next.is_overdue && <span className="block font-bold text-secondary">Đã qua giờ một chút, {xung} uống ngay nhé.</span>}
                </p>
              </div>
            ) : hasMissed ? (
              <p className={`${elderRow} bg-secondary-light text-secondary-dark`}><Icon name="warning" size={28} /> Có {meds.missed} liều chưa uống — nhờ con cháu giúp {xung} nhé</p>
            ) : null
          )}

          <div className="space-y-2">
            <button type="button" onClick={drinkWater} disabled={savingWater} className={`${elderRow} bg-primary-light text-primary-dark`}>
              <Icon name="droplet" size={28} /> Tôi đã uống 1 ly nước
            </button>
            <p className="px-2 text-2xl text-ink-soft">Hôm nay: {data.water.ml} / {data.water.goal_ml} ml</p>
          </div>

          {currentFamily && <ElderCheckIn familyId={currentFamily.id} xung={xung} />}
        </section>
      )}

      {/* Gia đình */}
      <nav aria-labelledby="eh-family" className="space-y-4 animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
        <h2 id="eh-family" className="font-display text-[28px] font-extrabold text-ink">Gia đình</h2>
        <ul className="space-y-3">
          {familyRows.map((r, i) => (
            <li key={r.to} className="animate-slide-up" style={{ animationDelay: `${240 + i * 40}ms`, opacity: 0 }}>
              <button
                type="button"
                onClick={() => navigate(r.to)}
                className={`${elderRow} transition-all duration-200 active:scale-[0.98] hover:-translate-y-0.5 hover:shadow-sm ${r.tone === 'primary' ? 'bg-primary-light text-primary-dark hover:brightness-95' : 'bg-surface border border-border text-ink hover:bg-warm-50 hover:border-primary/30'}`}
              >
                <Icon name={r.icon} size={28} className="flex-shrink-0" />
                <span className="flex-1">{r.label}</span>
                {!!r.badge && (
                  <span className="min-w-[40px] h-10 px-3 rounded-full bg-primary text-on-primary text-2xl font-extrabold flex items-center justify-center" aria-label={`${r.badge} lời chúc mới`}>{r.badge}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Gọi điện nhanh: con cháu có số điện thoại — 1 chạm gọi ngay */}
      {callableMembers.length > 0 && (
        <section aria-labelledby="eh-call" className="space-y-4">
          <h2 id="eh-call" className="font-display text-[28px] font-extrabold text-ink">Gọi điện nhanh</h2>
          <ul className="space-y-3">
            {callableMembers.slice(0, 4).map((m, i) => (
              <li key={m.user_id} className="animate-slide-up" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
                <a href={`tel:${m.contact_phone || m.phone}`} className={`${elderRow} bg-surface border border-border text-ink hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}>
                  <Icon name="phone" size={28} className="text-sage flex-shrink-0" />
                  <span className="flex-1 min-w-0 truncate">Gọi {m.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <HealthConsentCard />
    </div>
  )
}
