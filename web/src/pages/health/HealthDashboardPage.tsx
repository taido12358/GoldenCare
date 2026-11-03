import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { healthService, type HealthRecord, type TodayMedLog, type BMIRecord, type TodayData } from '../../services/healthService'
import { familyService, type FamilyMember } from '../../services/familyService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { BarChart, Ring } from '../../components/Charts'
import { Icon, type IconName } from '../../components/Icon'
import { Avatar } from '../../components/Avatar'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError, StateErrorElder } from '../../components/StateBlocks'
import { ElderCheckIn } from '../../components/ElderCheckIn'
import { HEALTH_DEFAULTS } from '../../config/constants'
import { palette } from '../../config/theme'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { useCachedState } from '../../hooks/useCachedState'
import { cacheGet, cacheSet } from '../../utils/pageCache'
import { solarToLunar, getCanChiYear } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const GLASS_ML = HEALTH_DEFAULTS.waterPortionMl
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

/** "Thứ Tư, 28 tháng 10 · 19 tháng 9 âm lịch" — ngày dương luôn kèm ngày âm (ràng buộc iv). */
function todayLine(withYear = false): string {
  const d = new Date()
  const l = solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate())
  const solar = d.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) })
  return `${solar.charAt(0).toUpperCase()}${solar.slice(1)} · ${l.lunarDay} tháng ${l.lunarMonth}${l.isLeapMonth ? ' nhuận' : ''} âm lịch${withYear ? `, năm ${getCanChiYear(l.lunarYear)}` : ''}`
}

/** Trạng thái liều thuốc ghi bằng CHỮ (không chỉ dựa vào màu). */
function medStatusText(s: TodayMedLog['status']): { text: string; cls: string } {
  switch (s) {
    case 'taken': return { text: 'Đã uống', cls: 'bg-sage-light text-sage-dark' }
    case 'skipped': return { text: 'Bỏ qua', cls: 'bg-warm-100 text-ink-soft' }
    case 'missed': return { text: 'Đã lỡ', cls: 'bg-danger-light text-danger' }
    default: return { text: 'Chưa uống', cls: 'bg-secondary-light text-secondary-dark' }
  }
}

function isSharingOff(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 403 && (err.response.data as { code?: string } | undefined)?.code === 'HEALTH_SHARING_OFF'
}

/** Thiết kế `08 · Sức khoẻ`. Ông bà có màn riêng chữ lớn; con cháu/phụ huynh có 2 tab "Của tôi" | "Ông bà". */
export default function HealthDashboardPage() {
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  return isElder ? <ElderHealth /> : <FamilyHealth />
}

// ───────────────────────── Con cháu / phụ huynh ─────────────────────────

function FamilyHealth() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'elders' ? 'elders' : 'me'
  const setTab = (t: 'me' | 'elders') => setParams(t === 'elders' ? { tab: 'elders' } : {}, { replace: true })

  return (
    <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <section className="bg-figma-gradient text-on-primary rounded-4xl px-6 md:px-8 py-6 md:py-7 flex items-center gap-4 animate-fade-in">
        <span className="hidden sm:inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface/20 flex-shrink-0"><Icon name="heart-pulse" size={28} /></span>
        <div className="min-w-0">
          <p className="text-xs font-extrabold tracking-[0.12em] opacity-90">SỨC KHOẺ</p>
          <h1 className="font-display text-[26px] md:text-[32px] font-extrabold leading-tight">Hôm nay nhà mình thế nào?</h1>
          <p className="text-sm font-semibold opacity-90">{todayLine(true)}</p>
        </div>
      </section>

      <div role="tablist" aria-label="Sức khoẻ" className="inline-flex rounded-2xl bg-warm-100 p-1">
        {([['me', 'Của tôi'], ['elders', 'Ông bà']] as const).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-[44px] px-5 rounded-xl text-sm font-extrabold transition-colors ${tab === id ? 'bg-surface text-primary-dark shadow-sm' : 'text-ink-soft hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'me' ? <MyHealth /> : <EldersHealth />}
    </div>
  )
}

const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6 space-y-4'

function CardTitle({ icon, title, tone = 'bg-primary-light text-primary-dark', action }: { icon: IconName; title: string; tone?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl flex-shrink-0 ${tone}`}><Icon name={icon} size={22} /></span>
      <h2 className="flex-1 min-w-0 font-display text-lg font-extrabold text-ink truncate">{title}</h2>
      {action}
    </div>
  )
}

function MoreLink({ to, label = 'Chi tiết' }: { to: string; label?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-0.5 text-[13px] font-extrabold text-primary-dark hover:underline flex-shrink-0">
      {label} <Icon name="chevron-right" size={16} />
    </Link>
  )
}

/** Khoá theo gói — chỉ con cháu/phụ huynh thấy (trang này không render cho ông bà, ràng buộc i). */
function PlanLock({ text }: { text: string }) {
  const navigate = useNavigate()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  if (isElder) return null
  return (
    <div className="rounded-2.5xl bg-warm-50 px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <span className="flex items-center gap-2 flex-1 text-sm font-semibold text-ink-soft"><Icon name="lock" size={18} className="text-primary flex-shrink-0" /> {text}</span>
      <button type="button" onClick={() => navigate('/subscription')} className="self-start sm:self-auto min-h-[40px] px-4 rounded-full bg-primary text-on-primary text-sm font-extrabold hover:bg-primary-dark btn-3d [--lip:rgb(var(--color-primary-lip))]">Xem gói</button>
    </div>
  )
}

function MyHealth() {
  const { user } = useAuthStore()
  const plan = useCurrentPlan()
  const paid = plan !== 'free'
  const today = ymd(new Date())

  // Đệm theo (tài khoản, ngày): quay lại tab Sức khoẻ là hiện ngay, làm mới ngầm ở nền (xem utils/pageCache.ts).
  const ck = `health:${user?.id ?? ''}:${today}`
  const [todayRec, setTodayRec] = useCachedState<HealthRecord | null>(`${ck}:today`, null)
  const [history, setHistory] = useCachedState<HealthRecord[]>(`${ck}:history`, [])
  const [meds, setMeds] = useCachedState<TodayMedLog[]>(`${ck}:meds`, [])
  const [bmiHistory, setBmiHistory] = useCachedState<BMIRecord[]>(`${ck}:bmi`, [])
  const [loading, setLoading] = useState(() => cacheGet(`${ck}:loaded`) === undefined)
  const [failed, setFailed] = useState(false)
  const [chartDays, setChartDays] = useState<7 | 14 | 30>(7)
  const [savingWater, setSavingWater] = useState(false)
  const [savingMed, setSavingMed] = useState<string | null>(null)

  const load = useCallback(() => {
    if (!user) { setLoading(false); return }
    const from = ymd(addDays(new Date(), -29))
    let anyFailed = false
    const fail = () => { anyFailed = true }
    Promise.all([
      healthService.getRecord(today, user.id).then(r => setTodayRec(r.data.data)).catch(fail),
      healthService.getRecordsRange(from, today, user.id).then(r => setHistory(r.data.data.records)).catch(fail),
      healthService.getMedicationsToday(user.id, today).then(r => setMeds(r.data.data.logs)).catch(fail),
      healthService.getBMIHistory(10).then(r => setBmiHistory(r.data.data.records)).catch(fail),
    ]).finally(() => {
      setFailed(anyFailed)
      if (!anyFailed) cacheSet(`health:${user.id}:${today}:loaded`, true)
      setLoading(false)
    })
  }, [user, today, setTodayRec, setHistory, setMeds, setBmiHistory])

  useEffect(() => { load() }, [load])

  const recMap = useMemo(() => {
    const m = new Map<string, HealthRecord>()
    for (const r of history) m.set((r.record_date ?? '').slice(0, 10), r)
    return m
  }, [history])

  const steps = todayRec?.steps ?? 0
  const stepGoal = todayRec?.step_goal ?? HEALTH_DEFAULTS.stepGoal
  const water = todayRec?.water_intake_ml ?? 0
  const waterGoal = todayRec?.water_goal_ml ?? HEALTH_DEFAULTS.waterGoalMl

  const waterBars = useMemo(() => Array.from({ length: chartDays }, (_, i) => {
    const d = addDays(new Date(), -(chartDays - 1 - i))
    const key = ymd(d)
    const label = chartDays <= 7 ? WD[d.getDay()] : `${d.getDate()}/${d.getMonth() + 1}`
    return { label, value: recMap.get(key)?.water_intake_ml ?? (key === today ? water : 0), highlight: key === today }
  }), [recMap, today, water, chartDays])
  const avgWater = Math.round(waterBars.reduce((s, d) => s + d.value, 0) / chartDays)

  // Xu hướng cân nặng: 7 lần ghi gần nhất (biểu đồ 7 cột) — chỉ hiện khi có ≥ 2 lần ghi.
  const weightPoints = useMemo(
    () => history.filter(r => r.weight_kg != null).map(r => {
      const [, m, d] = (r.record_date ?? '').slice(0, 10).split('-')
      return { label: `${Number(d)}/${Number(m)}`, value: Number(r.weight_kg) }
    }).slice(-7),
    [history],
  )
  const weightDelta = weightPoints.length >= 2 ? +(weightPoints[weightPoints.length - 1].value - weightPoints[0].value).toFixed(1) : 0

  const sortedMeds = useMemo(() => [...meds].sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time)), [meds])
  const medsTaken = meds.filter(m => m.status === 'taken').length

  const drinkWater = async () => {
    if (savingWater) return
    setSavingWater(true)
    const before = todayRec
    const ml = water + GLASS_ML
    setTodayRec(todayRec ? { ...todayRec, water_intake_ml: ml } : todayRec)
    try {
      await healthService.upsertRecord(today, { water_intake_ml: ml })
      // Lấy lại bản ghi từ server (kể cả khi hôm nay chưa có bản ghi nào trước đó).
      if (user) healthService.getRecord(today, user.id).then(r => setTodayRec(r.data.data)).catch(() => {})
      toast.success(`Đã ghi thêm ${GLASS_ML} ml`)
    } catch {
      setTodayRec(before)
      toast.error('Chưa ghi được. Vui lòng thử lại.')
    } finally {
      setSavingWater(false)
    }
  }

  const takeMed = async (log: TodayMedLog) => {
    if (savingMed) return
    setSavingMed(log.id)
    const before = meds
    setMeds(meds.map(m => m.id === log.id ? { ...m, status: 'taken' } : m))
    try {
      await healthService.updateMedicationLog(log.id, 'taken')
    } catch {
      setMeds(before)
      toast.error('Chưa ghi nhận được. Vui lòng thử lại.')
    } finally {
      setSavingMed(null)
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" aria-busy="true">
        {[0, 1].map(c => <div key={c} className="space-y-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-48 w-full !rounded-4xl" />)}</div>)}
      </div>
    )
  }
  if (failed && !todayRec && history.length === 0 && meds.length === 0 && bmiHistory.length === 0) {
    return <StateError title="Chưa tải được số liệu sức khoẻ" onRetry={() => { setLoading(true); load() }} />
  }

  const latestBmi = bmiHistory[0]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      {/* Cột trái */}
      <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
        <section className={card} aria-labelledby="h-meds">
          <CardTitle icon="pill" title="Thuốc hôm nay" tone="bg-sage-light text-sage-dark" action={<MoreLink to="/health/medications" label="Quản lý" />} />
          {sortedMeds.length === 0 ? (
            <div className="rounded-2.5xl bg-warm-50 px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="flex-1 text-sm text-ink-soft">Hôm nay chưa có lịch uống thuốc.</p>
              <Link to="/health/medications" className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-primary-light text-primary-dark text-sm font-extrabold"><Icon name="plus" size={16} /> Thêm lịch thuốc</Link>
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink-soft" id="h-meds">Đã uống {medsTaken}/{sortedMeds.length} liều</p>
              <ul className="space-y-2">
                {sortedMeds.map((m, i) => {
                  const st = medStatusText(m.status)
                  return (
                    <li key={m.id} className="flex items-center gap-3 rounded-2.5xl bg-warm-50 px-4 py-3 animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                      <span className="font-display text-lg font-extrabold text-ink w-14 flex-shrink-0">{m.scheduled_time.slice(0, 5)}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[15px] font-bold text-ink truncate">{m.medication_name}</span>
                        {m.dosage && <span className="block text-xs text-ink-soft truncate">{m.dosage}</span>}
                      </span>
                      {m.status === 'pending' ? (
                        <button type="button" onClick={() => void takeMed(m)} disabled={!!savingMed} className="min-h-[40px] px-4 rounded-full bg-sage text-white text-sm font-extrabold flex items-center gap-1.5 flex-shrink-0 disabled:opacity-60">
                          <Icon name="check" size={16} weight="bold" /> Đã uống
                        </button>
                      ) : (
                        <span className={`px-3 py-1 rounded-full text-xs font-extrabold flex-shrink-0 ${st.cls}`}>{st.text}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>

        <section className={card} aria-labelledby="h-water">
          <CardTitle icon="droplet" title="Uống nước" tone="bg-info-light text-info" action={paid ? <MoreLink to="/health/water" /> : undefined} />
          <div className="flex items-center gap-4" id="h-water">
            <Ring value={water} max={waterGoal} color={palette.info.DEFAULT} size={76}><Icon name="droplet" size={24} className="text-info" /></Ring>
            <div className="flex-1 min-w-0">
              <p className="font-display text-[28px] font-extrabold text-ink leading-none">{water.toLocaleString('vi-VN')} <span className="text-base font-bold text-ink-soft">/ {waterGoal.toLocaleString('vi-VN')} ml</span></p>
              <p className="text-sm text-ink-soft mt-1">{water >= waterGoal ? 'Đã đủ nước hôm nay' : `Còn khoảng ${Math.ceil((waterGoal - water) / GLASS_ML)} cốc nữa`}</p>
            </div>
          </div>
          <button type="button" onClick={() => void drinkWater()} disabled={savingWater} className="w-full min-h-[48px] rounded-2xl bg-info-light text-info font-extrabold flex items-center justify-center gap-2 hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none">
            <Icon name="plus" size={18} /> Uống 1 cốc · {GLASS_ML} ml
          </button>
        </section>

        <section className={card} aria-labelledby="h-steps">
          <CardTitle icon="footprints" title="Bước chân" action={paid ? <MoreLink to="/health/steps" /> : undefined} />
          {paid ? (
            <div className="flex items-center gap-4" id="h-steps">
              <Ring value={steps} max={stepGoal} color={palette.primary.DEFAULT} size={76}><Icon name="footprints" size={24} className="text-primary" /></Ring>
              <div className="min-w-0">
                <p className="font-display text-[28px] font-extrabold text-ink leading-none">{steps.toLocaleString('vi-VN')} <span className="text-base font-bold text-ink-soft">/ {stepGoal.toLocaleString('vi-VN')} bước</span></p>
                <p className="text-sm text-ink-soft mt-1">{steps >= stepGoal ? 'Đã đạt mục tiêu hôm nay' : 'Đi thêm một chút nữa nhé'}</p>
              </div>
            </div>
          ) : (
            <PlanLock text="Đếm bước chân có ở gói Cơ bản trở lên" />
          )}
        </section>
      </div>

      {/* Cột phải */}
      <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '140ms', opacity: 0 }}>
        <section className={card} aria-labelledby="h-bmi">
          <CardTitle icon="scale" title="Chỉ số cơ thể" tone="bg-secondary-light text-secondary-dark" action={<MoreLink to="/health/bmi" label={latestBmi ? 'Cập nhật' : 'Tính BMI'} />} />
          {latestBmi ? (
            <>
              {/* Giá trị và phân loại lấy nguyên từ server — không tự tính lại ở client. */}
              <div className="flex items-end gap-3 flex-wrap animate-scale-in" id="h-bmi" style={{ opacity: 0 }}>
                <p className="font-display text-[36px] font-extrabold text-ink leading-none animate-number-pop" style={{ animationDelay: '60ms' }}>{Number(latestBmi.bmi).toFixed(1)}</p>
                <span className="mb-1 px-3 py-1 rounded-full bg-primary-light text-primary-dark text-xs font-extrabold">{latestBmi.bmi_category}</span>
                <span className="mb-1 text-sm text-ink-soft">{Number(latestBmi.weight_kg)} kg · {Number(latestBmi.height_cm)} cm · đo {(() => { const d = new Date(latestBmi.recorded_at); return `${d.getDate()}/${d.getMonth() + 1}` })()}</span>
              </div>
              <BmiScale value={Number(latestBmi.bmi)} />
              <p className="text-xs text-ink-soft">Chỉ để tham khảo, không phải chẩn đoán. Hỏi bác sĩ khi cần lời khuyên.</p>
            </>
          ) : (
            <p className="rounded-2.5xl bg-warm-50 px-4 py-4 text-sm text-ink-soft" id="h-bmi">Chưa có lần đo nào. Nhập cân nặng và chiều cao để xem chỉ số cơ thể.</p>
          )}
        </section>

        <section className={card} aria-labelledby="h-water-chart">
          <CardTitle
            icon="droplet"
            title={`Nước uống ${chartDays} ngày`}
            tone="bg-info-light text-info"
            action={paid ? (
              <div className="flex gap-1" role="group" aria-label="Khoảng thời gian">
                {([7, 14, 30] as const).map(d => (
                  <button key={d} type="button" onClick={() => setChartDays(d)} aria-pressed={chartDays === d}
                    className={`min-h-[32px] px-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${chartDays === d ? 'bg-primary text-on-primary' : 'bg-warm-50 text-ink-soft hover:bg-warm-100'}`}>
                    {d} ngày
                  </button>
                ))}
              </div>
            ) : undefined}
          />
          {paid ? (
            <>
              <p className="text-sm font-semibold text-ink-soft" id="h-water-chart">Trung bình {avgWater.toLocaleString('vi-VN')} ml/ngày</p>
              <BarChart data={waterBars} goal={waterGoal} unit="ml" color="bg-info" minBarWidth={chartDays === 30 ? 18 : undefined} />
            </>
          ) : (
            <PlanLock text="Biểu đồ sức khoẻ có ở gói Cơ bản trở lên" />
          )}
        </section>

        {weightPoints.length >= 2 && (
          <section className={card} aria-labelledby="h-weight">
            <CardTitle icon="scale" title="Xu hướng cân nặng" tone="bg-secondary-light text-secondary-dark" />
            <div className="flex items-center justify-between gap-3" id="h-weight">
              <p className="font-display text-[28px] font-extrabold text-ink leading-none">{weightPoints[weightPoints.length - 1].value} <span className="text-base font-bold text-ink-soft">kg</span></p>
              {weightDelta !== 0 && (
                <span className="px-3 py-1 rounded-full bg-warm-50 text-ink-soft text-xs font-extrabold">
                  {weightDelta > 0 ? 'Tăng' : 'Giảm'} {Math.abs(weightDelta)} kg qua {weightPoints.length} lần ghi
                </span>
              )}
            </div>
            <BarChart data={weightPoints.map((p, i) => ({ ...p, highlight: i === weightPoints.length - 1 }))} unit="kg" color="bg-secondary" showValues />
          </section>
        )}

        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Quản lý uống thuốc', icon: 'pill' as const, to: '/health/medications', cls: 'bg-sage-light', iconCls: 'text-sage-dark' },
            { label: 'Chỉ số cơ thể BMI', icon: 'scale' as const, to: '/health/bmi', cls: 'bg-tint-yellow', iconCls: 'text-secondary-dark' },
          ].map((item, ii) => (
            <Link key={item.to} to={item.to} className={`rounded-3xl p-5 min-h-[88px] flex items-center gap-3 border border-border hover:brightness-[0.98] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in ${item.cls}`} style={{ animationDelay: `${ii * 60}ms`, opacity: 0 }}>
              <Icon name={item.icon} size={28} className={`${item.iconCls} flex-shrink-0`} />
              <span className="text-[15px] font-extrabold text-ink leading-snug">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Thang BMI tham khảo — cùng ngưỡng với server (18.5 / 25 / 30). */
function BmiScale({ value }: { value: number }) {
  const min = 15, max = 35
  const pos = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))
  const seg = (a: number, b: number) => `${((b - a) / (max - min)) * 100}%`
  return (
    <div className="space-y-1.5" aria-hidden="true">
      <div className="relative h-3 rounded-full overflow-hidden flex">
        <span className="bg-info" style={{ width: seg(15, 18.5) }} />
        <span className="bg-sage" style={{ width: seg(18.5, 25) }} />
        <span className="bg-secondary" style={{ width: seg(25, 30) }} />
        <span className="bg-danger" style={{ width: seg(30, 35) }} />
      </div>
      <div className="relative h-3">
        <span className="absolute -top-1 w-0 h-0 border-x-[6px] border-x-transparent border-b-[8px] border-b-ink -translate-x-1/2" style={{ left: `${pos}%` }} />
      </div>
      <div className="flex justify-between text-[11px] font-bold text-ink-soft">
        <span>Thiếu cân</span><span>Bình thường</span><span>Thừa cân</span><span>Béo phì</span>
      </div>
    </div>
  )
}

interface ElderView { member: FamilyMember; today: TodayData | null; sharingOff: boolean; failed: boolean }

/** Tab "Ông bà" — chỉ xem, chỉ người đã đồng ý chia sẻ. 403 HEALTH_SHARING_OFF là trạng thái bình thường. */
function EldersHealth() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [elders, setElders] = useState<ElderView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    if (!currentFamily) { setLoading(false); return }
    try {
      const members = (await familyService.getMembers(currentFamily.id)).data.data.members.filter(m => m.role === 'elder')
      const views = await Promise.all(members.map(async (member): Promise<ElderView> => {
        try {
          const today = (await healthService.getToday(currentFamily.id, member.user_id)).data.data
          return { member, today, sharingOff: false, failed: false }
        } catch (err) {
          const off = isSharingOff(err)
          return { member, today: null, sharingOff: off, failed: !off }
        }
      }))
      setElders(views)
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [currentFamily])

  useEffect(() => { void load() }, [load])

  return (
    <div className="space-y-5">
      <p className="rounded-2.5xl bg-warm-50 px-4 py-3 flex items-start gap-2.5 text-[13px] font-bold text-ink-soft">
        <Icon name="eye" size={18} className="flex-shrink-0 mt-px" />
        Bạn chỉ xem được sức khoẻ của người thân đã đồng ý chia sẻ, và không thay đổi được gì.
      </p>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-busy="true">{[0, 1].map(i => <Skeleton key={i} className="h-56 w-full !rounded-4xl" />)}</div>
      ) : error ? (
        <StateError title="Chưa tải được thông tin ông bà" onRetry={() => { setLoading(true); void load() }} />
      ) : elders.length === 0 ? (
        <StateEmpty icon="users" title="Gia đình chưa có ông bà" message="Thêm ông bà vào gia đình để cùng nhắc thuốc và hỏi thăm mỗi ngày." actionLabel="Thêm ông bà" onAction={() => navigate('/family-group/add-elder')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {elders.map(({ member, today, sharingOff, failed }, i) => {
            const meds = today?.medications
            return (
              <article key={member.id} className="bg-surface border border-border rounded-4xl p-5 md:p-6 space-y-3 animate-scale-in" style={{ animationDelay: `${i * 60}ms`, opacity: 0 } as React.CSSProperties}>
                <div className="flex items-center gap-3">
                  <Avatar src={member.avatar_url} name={member.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg font-extrabold text-ink truncate">{member.name}</h2>
                    <p className="text-xs font-semibold text-ink-soft">{sharingOff ? 'Chưa bật chia sẻ sức khoẻ' : 'Đang chia sẻ sức khoẻ với gia đình'}</p>
                  </div>
                </div>

                {sharingOff && (
                  <p className="rounded-2.5xl bg-warm-50 px-4 py-3 text-sm text-ink-soft">
                    {member.name} chưa bật chia sẻ sức khoẻ. Bạn vẫn có thể gọi điện hoặc nhắn lời chúc để hỏi thăm.
                  </p>
                )}
                {failed && (
                  <div className="rounded-2.5xl bg-danger-light px-4 py-3 flex items-center gap-3">
                    <p role="alert" className="flex-1 text-sm font-semibold text-danger">Chưa tải được thông tin của {member.name}.</p>
                    <button type="button" onClick={() => { setLoading(true); void load() }} className="text-sm font-extrabold text-danger underline">Thử lại</button>
                  </div>
                )}

                {today && meds && (
                  <ul className="space-y-2">
                    <ElderStat icon="pill" label="Thuốc hôm nay" value={meds.total === 0 ? 'Chưa có lịch thuốc' : `Đã uống ${meds.taken}/${meds.total} liều${meds.missed > 0 ? ` · lỡ ${meds.missed}` : ''}`} warn={meds.missed > 0} />
                    {meds.next && <ElderStat icon="clock" label="Liều kế tiếp" value={`${meds.next.scheduled_time.slice(0, 5)} · ${meds.next.medication_name}${meds.next.is_overdue ? ' (đã quá giờ)' : ''}`} warn={meds.next.is_overdue} />}
                    <ElderStat icon="droplet" label="Uống nước" value={`${today.water.ml.toLocaleString('vi-VN')} / ${today.water.goal_ml.toLocaleString('vi-VN')} ml`} />
                    {today.steps && <ElderStat icon="footprints" label="Bước chân" value={`${today.steps.steps.toLocaleString('vi-VN')} / ${today.steps.goal.toLocaleString('vi-VN')} bước`} />}
                  </ul>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {(member.contact_phone || member.phone) && (
                    <a href={`tel:${member.contact_phone || member.phone}`} className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-primary text-on-primary text-sm font-extrabold hover:bg-primary-dark btn-3d [--lip:rgb(var(--color-primary-lip))]">
                      <Icon name="phone" size={16} /> Gọi điện
                    </a>
                  )}
                  <Link to={`/greetings/send?to=${member.user_id}`} className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-primary-light text-primary-dark text-sm font-extrabold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                    <Icon name="mail-heart" size={16} /> Gửi lời chúc
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ElderStat({ icon, label, value, warn }: { icon: IconName; label: string; value: string; warn?: boolean }) {
  return (
    <li className="flex items-center gap-3 rounded-2.5xl bg-warm-50 px-4 py-3 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ opacity: 0 }}>
      <Icon name={icon} size={22} className={`flex-shrink-0 ${warn ? 'text-danger' : 'text-primary-dark'}`} />
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold text-ink-soft">{label}</span>
        <span className={`block text-sm font-bold ${warn ? 'text-danger' : 'text-ink'}`}>{value}</span>
      </span>
    </li>
  )
}

// ───────────────────────── Ông bà ─────────────────────────

/** "Sức khoẻ của tôi" — chữ ≥ 24px, nút ≥ 64px, không thanh dưới, không gói/thanh toán (ràng buộc i, ii). */
function ElderHealth() {
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [data, setData] = useState<TodayData | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [savingMed, setSavingMed] = useState<string | null>(null)
  const [savingWater, setSavingWater] = useState(false)
  const xung = user?.gender === 'female' ? 'bà' : user?.gender === 'male' ? 'ông' : 'bác'
  const Xung = xung.charAt(0).toUpperCase() + xung.slice(1)

  const load = useCallback(async () => {
    if (!currentFamily || !user) { setLoading(false); return }
    try {
      setData((await healthService.getToday(currentFamily.id, user.id)).data.data)
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [currentFamily, user])

  useEffect(() => { void load() }, [load])

  const takeMed = async (log: TodayMedLog) => {
    if (!data || savingMed) return
    setSavingMed(log.id)
    const before = data
    const logs = data.medications.logs.map(l => l.id === log.id ? { ...l, status: 'taken' as const } : l)
    setData({ ...data, medications: { ...data.medications, logs, taken: data.medications.taken + 1 } })
    try {
      await healthService.updateMedicationLog(log.id, 'taken')
      toast.success(`Đã ghi nhận: đã uống ${log.medication_name}`)
    } catch {
      setData(before)
      toast.error(`Chưa ghi nhận được. ${Xung} bấm lại giúp con nhé.`)
    } finally {
      setSavingMed(null)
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
      toast.error(`Chưa ghi nhận được. ${Xung} bấm lại giúp con nhé.`)
    } finally {
      setSavingWater(false)
    }
  }

  const logs = data ? [...data.medications.logs].sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time)) : []
  const elderCard = 'bg-surface border border-border rounded-5xl px-6 py-6 space-y-4'

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8 md:py-11 space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-[36px] md:text-[44px] font-extrabold text-ink leading-tight">Sức khoẻ của tôi</h1>
        <p className="text-2xl md:text-[26px] font-bold text-ink-soft">{todayLine()}</p>
      </div>

      {loading ? (
        <div className="space-y-6" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-48 w-full !rounded-5xl" />)}</div>
      ) : failed || !data ? (
        <StateErrorElder onRetry={() => { setLoading(true); void load() }} />
      ) : (
        <>
          <section className={elderCard} aria-labelledby="eh-meds">
            <h2 id="eh-meds" className="font-display text-[28px] font-extrabold text-ink flex items-center gap-3"><Icon name="pill" size={32} className="text-sage-dark" /> Thuốc hôm nay</h2>
            {logs.length === 0 ? (
              <p className="text-2xl text-ink-soft">Hôm nay {xung} không có lịch uống thuốc.</p>
            ) : (
              <ul className="space-y-3">
                {logs.map(l => {
                  const st = medStatusText(l.status)
                  return (
                    <li key={l.id} className="rounded-3xl bg-warm-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                      <span className="flex-1 min-w-0">
                        <span className="block text-2xl font-extrabold text-ink">{l.scheduled_time.slice(0, 5)} · {l.medication_name}</span>
                        {l.dosage && <span className="block text-2xl text-ink-soft">{l.dosage}</span>}
                      </span>
                      {l.status === 'pending' ? (
                        <button type="button" onClick={() => void takeMed(l)} disabled={!!savingMed} className="min-h-[64px] px-6 rounded-3xl bg-sage text-white text-2xl font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
                          <Icon name="check" size={28} weight="bold" /> Đã uống
                        </button>
                      ) : (
                        <span className={`self-start sm:self-auto px-5 py-2 rounded-full text-2xl font-extrabold ${st.cls}`}>{st.text}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className={elderCard} aria-labelledby="eh-water">
            <h2 id="eh-water" className="font-display text-[28px] font-extrabold text-ink flex items-center gap-3"><Icon name="droplet" size={32} className="text-info" /> Uống nước</h2>
            <p className="text-2xl text-ink-soft">Hôm nay: <span className="font-extrabold text-ink">{data.water.ml.toLocaleString('vi-VN')} / {data.water.goal_ml.toLocaleString('vi-VN')} ml</span></p>
            <button type="button" onClick={() => void drinkWater()} disabled={savingWater} className="w-full min-h-[72px] rounded-3xl px-6 bg-primary-light text-primary-dark text-2xl font-extrabold flex items-center gap-4 disabled:opacity-60">
              <Icon name="droplet" size={28} /> Tôi đã uống 1 ly nước
            </button>
          </section>

          {currentFamily && <ElderCheckIn familyId={currentFamily.id} xung={xung} className="rounded-5xl" />}
        </>
      )}
    </div>
  )
}
