import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService, HealthRecord, TodayMedLog, BMIRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { BarChart, LineChart, Ring } from '../../components/Charts'
import { Icon } from '../../components/Icon'
import { HEALTH_DEFAULTS } from '../../config/constants'
import { palette } from '../../config/theme'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { useCachedState } from '../../hooks/useCachedState'
import { cacheGet, cacheSet } from '../../utils/pageCache'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function HealthDashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const today = ymd(new Date())
  const plan = useCurrentPlan()

  // Đệm theo (tài khoản, ngày): quay lại tab Sức khỏe là hiện ngay, làm mới ngầm ở nền (xem utils/pageCache.ts).
  const ck = `health:${user?.id ?? ''}:${today}`
  const [todayRec, setTodayRec] = useCachedState<HealthRecord | null>(`${ck}:today`, null)
  const [history, setHistory] = useCachedState<HealthRecord[]>(`${ck}:history`, [])
  const [meds, setMeds] = useCachedState<TodayMedLog[]>(`${ck}:meds`, [])
  const [bmiHistory, setBmiHistory] = useCachedState<BMIRecord[]>(`${ck}:bmi`, [])
  const [loading, setLoading] = useState(() => cacheGet(`${ck}:loaded`) === undefined)
  const [chartDays, setChartDays] = useState<7|14|30>(7)

  useEffect(() => {
    if (!user) { setLoading(false); return }
    const from = ymd(addDays(new Date(), -29))
    Promise.all([
      healthService.getRecord(today, user.id).then(r => setTodayRec(r.data.data)).catch(() => {}),
      healthService.getRecordsRange(from, today, user.id).then(r => setHistory(r.data.data.records)).catch(() => {}),
      healthService.getMedicationsToday(user.id, today).then(r => setMeds(r.data.data.logs)).catch(() => {}),
      healthService.getBMIHistory(10).then(r => setBmiHistory(r.data.data.records)).catch(() => {}),
    ]).finally(() => { cacheSet(`health:${user.id}:${today}:loaded`, true); setLoading(false) })
  }, [user, today, setTodayRec, setHistory, setMeds, setBmiHistory])

  const recMap = useMemo(() => {
    const m = new Map<string, HealthRecord>()
    for (const r of history) m.set((r.record_date ?? '').slice(0, 10), r)
    return m
  }, [history])

  const steps = todayRec?.steps ?? 0
  const stepGoal = todayRec?.step_goal ?? HEALTH_DEFAULTS.stepGoal
  const water = todayRec?.water_intake_ml ?? 0
  const waterGoal = todayRec?.water_goal_ml ?? HEALTH_DEFAULTS.waterGoalMl

  // N ngày gần nhất cho biểu đồ (theo chartDays)
  const lastN = useMemo(() => Array.from({ length: chartDays }, (_, i) => {
    const d = addDays(new Date(), -(chartDays - 1 - i))
    const key = ymd(d)
    const r = recMap.get(key)
    const label = chartDays <= 7 ? WD[d.getDay()] : `${d.getDate()}/${d.getMonth() + 1}`
    return { date: key, isToday: key === today, label, steps: r?.steps ?? (key === today ? steps : 0), water: r?.water_intake_ml ?? (key === today ? water : 0) }
  }), [recMap, today, steps, water, chartDays])

  // Giữ last7 cho streak (logic cần đúng 7 ngày)
  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), -(6 - i))
    const key = ymd(d)
    const r = recMap.get(key)
    return { date: key, isToday: key === today, weekday: WD[d.getDay()], steps: r?.steps ?? (key === today ? steps : 0), water: r?.water_intake_ml ?? (key === today ? water : 0) }
  }), [recMap, today, steps, water])

  const stepsBars = lastN.map(d => ({ label: d.label, value: d.steps, highlight: d.isToday }))
  const waterBars = lastN.map(d => ({ label: d.label, value: d.water, highlight: d.isToday }))
  const avgSteps = Math.round(lastN.reduce((s, d) => s + d.steps, 0) / chartDays)

  // Chuỗi ngày đạt mục tiêu bước (tính ngược từ hôm nay)
  const streak = useMemo(() => {
    let n = 0
    for (let i = 0; i < 30; i++) {
      const key = ymd(addDays(new Date(), -i))
      const r = recMap.get(key)
      const s = r?.steps ?? (key === today ? steps : 0)
      const g = r?.step_goal ?? stepGoal
      if (s >= g && s > 0) n++; else break
    }
    return n
  }, [recMap, today, steps, stepGoal])

  // Xu hướng cân nặng
  const weightPoints = useMemo(
    () => history.filter(r => r.weight_kg != null).map(r => ({ label: (r.record_date ?? '').slice(5, 10), value: Number(r.weight_kg) })),
    [history],
  )
  const latestWeight = weightPoints.length ? weightPoints[weightPoints.length - 1].value : (todayRec?.weight_kg ?? null)
  const weightDelta = weightPoints.length >= 2 ? +(weightPoints[weightPoints.length - 1].value - weightPoints[0].value).toFixed(1) : 0
  const height = todayRec?.height_cm ?? null
  const bmi = latestWeight && height ? +(latestWeight / ((height / 100) ** 2)).toFixed(1) : null

  const medsTaken = meds.filter(m => m.status === 'taken').length
  const medsTotal = meds.length

  if (loading) return <PageLoader />

  return (
    <div className="page-container space-y-8 animate-fade-in">
      <PageHeader
        variant="hero"
        icon={<Icon name="heart-pulse" size={22} />}
        eyebrow="Chăm sóc mỗi ngày"
        title="Theo dõi Sức khỏe"
        subtitle={new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      />

      {/* ── Hôm nay ── */}
      <div className="space-y-4">
        <p className="eyebrow">Hôm nay</p>

        {/* Uống thuốc — mục ưu tiên, full-width */}
        <button onClick={() => navigate('/health/medications')} className="w-full text-left active:scale-[0.99] transition-transform">
          <Card hoverLift className={`border p-5 ${medsTaken >= medsTotal && medsTotal > 0 ? 'bg-success/5 border-success/20' : 'bg-surface border-border/60'}`}>
            <div className="flex items-center gap-4">
              <span className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${medsTaken >= medsTotal && medsTotal > 0 ? 'bg-success/10' : 'bg-primary-light'}`}>
                <Icon name="pill" size={22} className={medsTaken >= medsTotal && medsTotal > 0 ? 'text-success' : 'text-primary'} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold text-muted uppercase tracking-wide">Uống thuốc hôm nay</p>
                <p className="text-2xl font-black text-ink leading-none mt-0.5">{medsTaken}<span className="text-base font-bold text-muted"> / {medsTotal} liều</span></p>
              </div>
              <div className="flex-shrink-0">
                {medsTotal === 0
                  ? <span className="text-sm font-semibold text-muted">Không có lịch</span>
                  : medsTaken >= medsTotal
                    ? <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success/10 text-success text-sm font-bold"><Icon name="check" size={14} /> Hoàn thành</span>
                    : <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning/10 text-warning text-sm font-bold"><Icon name="warning" size={14} /> Còn {medsTotal - medsTaken} liều</span>
                }
              </div>
            </div>
          </Card>
        </button>

        {/* Bước chân · Nước uống · Cân nặng */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {plan === 'free' ? (
            <button onClick={() => navigate('/settings')} className="text-left">
              <Card className="bg-surface border border-dashed border-border/70 p-5 flex items-center gap-3 opacity-70 hover:opacity-90 transition-opacity h-full">
                <span className="w-10 h-10 rounded-xl bg-warm-100 flex items-center justify-center flex-shrink-0"><Icon name="lock" size={16} className="text-muted" /></span>
                <div className="min-w-0"><p className="text-sm font-bold text-ink">Bước chân</p><p className="text-xs text-muted mt-0.5">Nâng cấp để theo dõi</p></div>
              </Card>
            </button>
          ) : (
            <button onClick={() => navigate('/health/steps')} className="text-left active:scale-[0.98] transition-transform">
              <Card hoverLift className="bg-surface border border-border/60 p-5 flex items-center gap-4 h-full">
                <Ring value={steps} max={stepGoal} color={palette.primary.DEFAULT} size={68}><Icon name="footprints" size={22} className="text-primary" /></Ring>
                <div className="min-w-0">
                  <p className="text-2xl font-black text-ink leading-none">{steps.toLocaleString('vi-VN')}</p>
                  <p className="text-sm font-bold text-muted mt-1">/ {stepGoal.toLocaleString('vi-VN')} bước</p>
                </div>
              </Card>
            </button>
          )}

          {plan === 'free' ? (
            <button onClick={() => navigate('/settings')} className="text-left">
              <Card className="bg-surface border border-dashed border-border/70 p-5 flex items-center gap-3 opacity-70 hover:opacity-90 transition-opacity h-full">
                <span className="w-10 h-10 rounded-xl bg-warm-100 flex items-center justify-center flex-shrink-0"><Icon name="lock" size={16} className="text-muted" /></span>
                <div className="min-w-0"><p className="text-sm font-bold text-ink">Nước uống</p><p className="text-xs text-muted mt-0.5">Nâng cấp để theo dõi</p></div>
              </Card>
            </button>
          ) : (
            <button onClick={() => navigate('/health/water')} className="text-left active:scale-[0.98] transition-transform">
              <Card hoverLift className="bg-surface border border-border/60 p-5 flex items-center gap-4 h-full">
                <Ring value={water} max={waterGoal} color={palette.info.DEFAULT} size={68}><Icon name="droplet" size={22} className="text-info" /></Ring>
                <div className="min-w-0">
                  <p className="text-2xl font-black text-ink leading-none">{water}</p>
                  <p className="text-sm font-bold text-muted mt-1">/ {waterGoal} ml</p>
                </div>
              </Card>
            </button>
          )}

          <button onClick={() => navigate('/health/bmi')} className="text-left active:scale-[0.98] transition-transform">
            <Card hoverLift className="bg-surface border border-border/60 p-5 flex flex-col justify-center h-full">
              <p className="text-sm font-extrabold text-muted uppercase tracking-wide flex items-center gap-1.5"><Icon name="scale" size={14} /> Cân nặng</p>
              <p className="text-2xl font-black text-ink leading-none mt-2">{latestWeight ?? '—'}<span className="text-sm font-bold text-muted"> kg</span></p>
              <p className="text-sm font-bold mt-1">
                {bmi
                  ? <span className="text-primary">BMI {bmi} · {bmi < 18.5 ? 'Thiếu cân' : bmi < 25 ? 'Bình thường' : bmi < 30 ? 'Thừa cân' : 'Béo phì'}</span>
                  : <span className="text-muted">Chưa có BMI</span>
                }
                {weightDelta !== 0 && <span className={weightDelta < 0 ? 'text-success ml-2' : 'text-warning ml-2'}>{weightDelta > 0 ? '▲' : '▼'} {Math.abs(weightDelta)}kg</span>}
              </p>
            </Card>
          </button>
        </div>
      </div>

      {/* ── N ngày qua ── */}
      {plan !== 'free' && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="eyebrow">{chartDays} ngày qua</p>
            <div className="flex gap-1">
              {([7, 14, 30] as const).map(d => (
                <button key={d} onClick={() => setChartDays(d)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${chartDays === d ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-soft border-border hover:bg-warm-50'}`}>
                  {d}n
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card padding="lg" className="bg-surface border border-border/60">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="footprints" size={16} /> Bước chân</p>
                  <p className="text-xs font-bold text-muted mt-0.5">TB {avgSteps.toLocaleString('vi-VN')} bước/ngày</p>
                </div>
                {streak > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-secondary-light text-secondary-dark border border-secondary/20 text-xs font-extrabold">
                    <Icon name="flame" size={14} /> {streak} ngày
                  </span>
                )}
              </div>
              <BarChart data={stepsBars} goal={stepGoal} unit="bước" color="bg-primary" />
            </Card>

            <Card padding="lg" className="bg-surface border border-border/60">
              <div className="flex items-center justify-between mb-4">
                <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="droplet" size={16} /> Nước uống</p>
                <p className="text-xs font-bold text-muted">TB {Math.round(lastN.reduce((s, d) => s + d.water, 0) / chartDays)} ml/ngày</p>
              </div>
              <BarChart data={waterBars} goal={waterGoal} unit="ml" color="bg-info" />
            </Card>
          </div>
        </div>
      )}

      {/* ── BMI gần nhất ── */}
      {bmiHistory.length > 0 && (() => {
        const latest = bmiHistory[0]
        const bmi = Number(latest.bmi), w = Number(latest.weight_kg)
        const bmiColorCls = bmi < 18.5 ? 'text-info' : bmi < 25 ? 'text-success' : bmi < 30 ? 'text-warning' : 'text-danger'
        const bgCls = bmi < 18.5 ? 'bg-info/10' : bmi < 25 ? 'bg-success/10' : bmi < 30 ? 'bg-warning/10' : 'bg-danger/10'
        return (
          <button onClick={() => navigate('/health/bmi')} className="w-full text-left active:scale-[0.99] transition-transform">
            <Card hoverLift padding="lg" className="bg-surface border border-border/60">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-2xl ${bgCls} flex items-center justify-center flex-shrink-0`}>
                    <span className={`text-xl font-black ${bmiColorCls}`}>{bmi.toFixed(1)}</span>
                  </div>
                  <div>
                    <p className="font-extrabold text-ink">Chỉ số cơ thể</p>
                    <p className="text-sm font-bold text-muted mt-0.5">{w} kg · {latest.bmi_category}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-muted">{new Date(latest.recorded_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</p>
                  <p className="text-xs font-bold text-primary mt-1">Cập nhật →</p>
                </div>
              </div>
            </Card>
          </button>
        )
      })()}

      {/* ── Xu hướng cân nặng ── */}
      {weightPoints.length >= 2 && (
        <div>
          <p className="eyebrow mb-3">Xu hướng cân nặng</p>
          <Card padding="lg" className="bg-surface border border-border/60">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-2xl font-black text-ink leading-none">{latestWeight} <span className="text-sm font-bold text-muted">kg</span></p>
                <p className="text-xs font-bold text-muted mt-1">{weightPoints.length} lần ghi · 30 ngày</p>
              </div>
              {weightDelta !== 0 && (
                <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold border ${weightDelta < 0 ? 'bg-success-light text-success border-success/20' : 'bg-warning-light text-warning border-warning/20'}`}>
                  {weightDelta > 0 ? '▲ Tăng' : '▼ Giảm'} {Math.abs(weightDelta)} kg
                </span>
              )}
            </div>
            <LineChart data={weightPoints} />
            <div className="flex justify-between text-xs font-bold text-muted mt-1">
              <span>{weightPoints[0].label}</span>
              <span>{weightPoints[weightPoints.length - 1].label}</span>
            </div>
          </Card>
        </div>
      )}

      {/* ── Lối tắt ── */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: 'Quản lý uống thuốc', icon: 'pill' as const, to: '/health/medications', cls: 'bg-tint-green border-success/20 hover:bg-success-light/50', iconCls: 'text-success' },
          { label: 'Chỉ số cơ thể BMI', icon: 'scale' as const, to: '/health/bmi', cls: 'bg-tint-yellow border-secondary/20 hover:bg-secondary-light/50', iconCls: 'text-secondary' },
        ].map(item => (
          <button key={item.to} onClick={() => navigate(item.to)} className={`rounded-3xl p-5 flex items-center gap-4 border transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-98 ${item.cls}`}>
            <Icon name={item.icon} size={30} className={item.iconCls} />
            <span className="text-base font-extrabold text-ink-soft text-left leading-snug">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
