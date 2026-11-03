import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { CountUp } from '../../components/CountUp'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { SubPageHeader } from '../../components/SubPageHeader'
import { Skeleton } from '../../components/Skeleton'
import { StateError } from '../../components/StateBlocks'
import { Icon } from '../../components/Icon'
import { HEALTH_DEFAULTS } from '../../config/constants'
import { usePlanGate } from '../../hooks/usePlanGate'
import { UpgradePrompt } from '../../components/UpgradePrompt'
import { toast } from '../../store/useToastStore'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

const header = <SubPageHeader backTo="/health" backLabel="Quay lại Sức khoẻ" icon="droplet" title="Uống nước" subtitle={`Mỗi lần bấm ghi thêm một cốc ${HEALTH_DEFAULTS.waterPortionMl} ml`} />
const wrap = 'max-w-[820px] mx-auto px-4 md:px-6 py-6 md:py-7 space-y-5'
const card = 'bg-surface border border-border rounded-4xl p-5'
const GOAL_CHOICES = [1500, 2000, 2500]
const CHART_DAYS = 7

// Thiết kế `08 · Sức khoẻ` → "Uống nước".
export default function WaterTrackerPage() {
  const { user } = useAuthStore()
  const hasAccess = usePlanGate('basic')
  const today = ymd(new Date())
  const [intake, setIntake] = useState(0)
  const [goal, setGoal] = useState<number>(HEALTH_DEFAULTS.waterGoalMl)
  const [loading, setLoading] = useState(false)
  const [pageLoading, setPageLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState<HealthRecord[]>([])

  const loadHistory = useCallback(() => {
    if (!user) return
    healthService.getRecordsRange(ymd(addDays(new Date(), -(CHART_DAYS - 1))), today, user.id)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }, [user, today])

  const loadToday = useCallback(() => {
    if (!user) { setPageLoading(false); return }
    healthService.getRecord(today, user.id).then(r => {
      setIntake(r.data.data.water_intake_ml)
      setGoal(r.data.data.water_goal_ml)
      setFailed(false)
    }).catch(() => setFailed(true)).finally(() => setPageLoading(false))
  }, [user, today])

  useEffect(() => { if (hasAccess) loadToday() }, [hasAccess, loadToday])
  useEffect(() => { if (hasAccess) loadHistory() }, [hasAccess, loadHistory])

  // Thiết kế "Uống nước": bấm cốc trống = ghi thêm một cốc, bấm cốc đã tô = bỏ một cốc ghi nhầm.
  const save = async (patch: { water_intake_ml?: number; water_goal_ml?: number }, failMsg: string) => {
    if (loading) return
    setLoading(true)
    try {
      await healthService.upsertRecord(today, patch)
      if (patch.water_intake_ml !== undefined) setIntake(patch.water_intake_ml)
      if (patch.water_goal_ml !== undefined) setGoal(patch.water_goal_ml)
      loadHistory()
    } catch {
      toast.error(failMsg)
    } finally { setLoading(false) }
  }
  const tapCup = (filled: boolean) => {
    const portion = HEALTH_DEFAULTS.waterPortionMl
    const next = filled ? Math.max(0, intake - portion) : Math.min(intake + portion, goal * 1.5)
    save({ water_intake_ml: next, water_goal_ml: goal }, filled ? 'Chưa bỏ được cốc này. Vui lòng thử lại.' : 'Chưa ghi được. Vui lòng thử lại.')
  }

  const recMap = useMemo(() => {
    const m = new Map<string, HealthRecord>()
    for (const r of history) m.set((r.record_date ?? '').slice(0, 10), r)
    return m
  }, [history])
  const days = useMemo(() => Array.from({ length: CHART_DAYS }, (_, i) => {
    const d = addDays(new Date(), -(CHART_DAYS - 1 - i)); const key = ymd(d); const r = recMap.get(key)
    return { label: WD[d.getDay()], value: key === today ? intake : (r?.water_intake_ml ?? 0), today: key === today }
  }), [recMap, today, intake])
  const chartMax = Math.max(goal, ...days.map(d => d.value), 1)

  const glasses = Math.round(intake / HEALTH_DEFAULTS.waterPortionMl)
  const goalGlasses = Math.round(goal / HEALTH_DEFAULTS.waterPortionMl)

  // Ông bà dùng màn "Sức khoẻ của tôi" chữ lớn (ràng buộc ii).
  if (user?.role === 'elder') return <Navigate to="/health" replace />

  if (!hasAccess) return (
    <div className={wrap}>
      {header}
      <UpgradePrompt feature="Theo dõi nước uống chi tiết" minPlan="basic" />
    </div>
  )

  return (
    <div className={wrap}>
      {header}

      {pageLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_320px] gap-4" aria-busy="true"><Skeleton className="h-[340px] w-full !rounded-4xl" /><Skeleton className="h-64 w-full !rounded-4xl" /></div>
      ) : failed ? (
        <StateError title="Chưa tải được lượng nước hôm nay" onRetry={() => { setPageLoading(true); loadToday(); loadHistory() }} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_320px] gap-5 md:gap-4 items-start">
          <section className={`${card} space-y-3 animate-scale-in`} style={{ animationDelay: '80ms', opacity: 0 }} aria-labelledby="water-today">
            <h2 id="water-today" className="font-display text-lg font-bold text-ink">Hôm nay</h2>
            <div className="rounded-3xl bg-info-light py-5 text-center text-info">
              <p className="font-display text-[32px] md:text-[40px] font-extrabold leading-[1.4] animate-number-pop" style={{ animationDelay: '80ms' }}><CountUp value={intake} /> ml</p>
              <p className="text-sm font-extrabold">
                trên mục tiêu {goal.toLocaleString('vi-VN')} ml{glasses < goalGlasses ? ` · còn ${goalGlasses - glasses} cốc` : ' · đã đủ'}
              </p>
            </div>
            <ul className="grid grid-cols-4 md:grid-cols-8 gap-2" aria-label={`Cốc ${HEALTH_DEFAULTS.waterPortionMl} ml`}>
              {Array.from({ length: Math.max(goalGlasses, glasses) }, (_, i) => {
                const filled = i < glasses
                return (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => tapCup(filled)}
                      aria-label={filled ? `Cốc ${i + 1}: đã uống — bấm để bỏ` : `Cốc ${i + 1}: ghi thêm ${HEALTH_DEFAULTS.waterPortionMl} ml`}
                      className={`w-full h-[72px] rounded-[20px] flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-60
                        ${filled ? 'bg-info-light border-[1.5px] border-info text-info' : 'bg-warm-50 border border-border text-ink-soft hover:border-info'}`}
                    >
                      <Icon name="droplet" size={22} className={filled ? '' : 'text-ink'} />
                      <span className="text-[11px] font-extrabold leading-[15px]">{filled ? 'Đã uống' : `${HEALTH_DEFAULTS.waterPortionMl} ml`}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="text-sm text-ink-soft leading-[21px]">
              Bấm vào cốc trống để ghi thêm {HEALTH_DEFAULTS.waterPortionMl} ml. Bấm lại cốc đã tô để bỏ ghi nhầm.
            </p>
          </section>

          <div className="space-y-4">
            <section className={`${card} space-y-2 animate-slide-up`} style={{ animationDelay: '120ms', opacity: 0 }} aria-labelledby="water-goal">
              <h2 id="water-goal" className="font-display text-[17px] font-bold text-ink">Mục tiêu mỗi ngày</h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Mục tiêu mỗi ngày">
                {GOAL_CHOICES.map(g => (
                  <button key={g} type="button" disabled={loading} aria-pressed={goal === g}
                    onClick={() => { if (goal !== g) save({ water_goal_ml: g }, 'Chưa đổi được mục tiêu. Vui lòng thử lại.') }}
                    className={`px-3 py-2 rounded-2xl text-[13px] font-bold transition-colors disabled:opacity-60 ${goal === g ? 'bg-info-light border-2 border-info text-info' : 'bg-surface border border-border text-ink-soft hover:border-info'}`}>
                    {g.toLocaleString('vi-VN')} ml
                  </button>
                ))}
              </div>
            </section>

            <section className={`${card} space-y-2 animate-slide-up`} style={{ animationDelay: '160ms', opacity: 0 }} aria-labelledby="water-hist">
              <h2 id="water-hist" className="font-display text-[17px] font-bold text-ink">{CHART_DAYS} ngày gần đây</h2>
              <ul className="flex items-end gap-3 h-[156px] pt-1" aria-label={`Lượng nước ${CHART_DAYS} ngày gần đây`}>
                {days.map((d, i) => (
                  <li key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1 animate-scale-in" style={{ animationDelay: `${i * 25}ms`, opacity: 0 }}>
                    <span className="sr-only">{d.label}: {d.value.toLocaleString('vi-VN')} ml</span>
                    <div aria-hidden className={`w-full rounded-lg ${d.today ? 'bg-info' : 'bg-info-light'}`} style={{ height: `${Math.max(d.value > 0 ? 4 : 2, (d.value / chartMax) * 135)}px` }} />
                    <span aria-hidden className="text-[11px] font-extrabold text-ink-soft leading-[15px]">{d.label}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-ink-soft">Cột đậm là hôm nay.</p>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
