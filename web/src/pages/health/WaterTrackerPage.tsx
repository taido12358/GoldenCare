import { useCallback, useEffect, useMemo, useState } from 'react'
import { Card } from '../../components/Card'
import { CountUp } from '../../components/CountUp'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { BarChart, Ring } from '../../components/Charts'
import { Icon } from '../../components/Icon'
import { HEALTH_DEFAULTS } from '../../config/constants'
import { palette } from '../../config/theme'
import { usePlanGate } from '../../hooks/usePlanGate'
import { UpgradePrompt } from '../../components/UpgradePrompt'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function WaterTrackerPage() {
  const { user } = useAuthStore()
  const hasAccess = usePlanGate('basic')
  const today = ymd(new Date())
  const [intake, setIntake] = useState(0)
  const [goal, setGoal] = useState<number>(HEALTH_DEFAULTS.waterGoalMl)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [chartDays, setChartDays] = useState<7|14|30>(14)

  const loadHistory = useCallback(() => {
    if (!user) return
    healthService.getRecordsRange(ymd(addDays(new Date(), -(chartDays - 1))), today, user.id)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }, [user, today, chartDays])

  useEffect(() => {
    if (!user) return
    healthService.getRecord(today, user.id).then(r => {
      setIntake(r.data.data.water_intake_ml)
      setGoal(r.data.data.water_goal_ml)
    }).catch(() => {})
    loadHistory()
  }, [user, today, loadHistory])

  const add = async (ml: number) => {
    if (loading) return
    const next = Math.min(intake + ml, goal * 1.5)
    setLoading(true)
    try {
      await healthService.upsertRecord(today, { water_intake_ml: next, water_goal_ml: goal })
      setIntake(next)
      loadHistory()
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  // Trước đây nút "Hoàn tác" không có guard nào (không disabled, không chia sẻ `loading`
  // với các nút +ml) — bấm liên tục bắn nhiều request upsertRecord chồng nhau, và vì
  // `intake` được chụp theo closure lúc bấm (không phải giá trị mới nhất từ lần bấm
  // trước), kết quả cuối cùng có thể sai.
  const undo = async () => {
    if (loading) return
    const next = Math.max(0, intake - HEALTH_DEFAULTS.waterPortionMl)
    setLoading(true)
    try {
      await healthService.upsertRecord(today, { water_intake_ml: next })
      setIntake(next)
      loadHistory()
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  const recMap = useMemo(() => {
    const m = new Map<string, HealthRecord>()
    for (const r of history) m.set((r.record_date ?? '').slice(0, 10), r)
    return m
  }, [history])
  const days = useMemo(() => Array.from({ length: chartDays }, (_, i) => {
    const d = addDays(new Date(), -(chartDays - 1 - i)); const key = ymd(d); const r = recMap.get(key)
    const label = chartDays <= 7 ? WD[d.getDay()] : `${d.getDate()}/${d.getMonth() + 1}`
    return { label, value: key === today ? intake : (r?.water_intake_ml ?? 0), highlight: key === today }
  }), [recMap, today, intake, chartDays])
  const avg = Math.round(days.reduce((s, d) => s + d.value, 0) / chartDays)

  const glasses = Math.round(intake / HEALTH_DEFAULTS.waterPortionMl)
  const goalGlasses = Math.round(goal / HEALTH_DEFAULTS.waterPortionMl)

  if (!hasAccess) return (
    <div className="page-container max-w-xl animate-fade-in">
      <PageHeader icon={<Icon name="droplet" size={22} />} title="Nước uống hôm nay" subtitle="Uống đủ nước để duy trì sức khoẻ và năng lượng mỗi ngày" backTo="/health" backLabel="Quay lại Sức khỏe" />
      <div className="mt-6"><UpgradePrompt feature="Theo dõi nước uống" minPlan="basic" /></div>
    </div>
  )

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="droplet" size={22} />}
        title="Nước uống hôm nay"
        subtitle="Cung cấp đủ nước để duy trì năng lượng và thanh lọc cơ thể"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-surface space-y-6">
        <div className="flex flex-col items-center">
          <Ring value={intake} max={goal} color={palette.info.DEFAULT} size={200}>
            <div className="text-center">
              <p className="text-4xl font-black text-ink leading-none"><CountUp value={intake} /></p>
              <p className="text-xs font-bold text-muted mt-1.5">/ {goal} ml</p>
            </div>
          </Ring>
          <p className="text-sm font-bold text-muted mt-3 tracking-wide uppercase">{glasses} / {goalGlasses} cốc nước</p>
        </div>

        {/* Cup visual icons */}
        <div className="bg-warm-50/50 p-4 rounded-2xl border border-dashed border-border/80 flex flex-wrap gap-2.5 justify-center">
          {Array.from({ length: goalGlasses }).map((_, i) => (
            <Icon
              key={i}
              name="droplet"
              size={28}
              weight={i < glasses ? 'fill' : 'regular'}
              className={`text-info transition-[opacity,transform] duration-300 drop-shadow-sm ${
                i < glasses ? 'opacity-100 scale-105' : 'opacity-15'
              }`}
            />
          ))}
        </div>

        {/* Quick add */}
        <div className="space-y-3">
          <label className="text-sm font-bold text-ink-soft block ml-0.5">Thêm nhanh lượng nước uống</label>
          <div className="grid grid-cols-4 gap-3">
            {[150, 200, 250, 500].map(ml => (
              <Button 
                key={ml} 
                variant="outline" 
                size="sm" 
                loading={loading} 
                onClick={() => add(ml)}
                className="hover-lift rounded-xl"
              >
                +{ml}ml
              </Button>
            ))}
          </div>
        </div>

        {intake > 0 && (
          <Button
            variant="ghost"
            size="sm"
            loading={loading}
            className="w-full text-danger border-t border-warm-100 pt-4 hover:bg-danger-light"
            onClick={undo}
          >
            ↩️ Hoàn tác cốc nước vừa uống
          </Button>
        )}
      </Card>

      {/* Lịch sử */}
      <Card padding="lg" className="bg-surface">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="history" size={16} className="text-info" /> {chartDays} ngày gần đây</p>
            <p className="text-xs font-bold text-muted mt-0.5">TB {avg} ml/ngày</p>
          </div>
          <div className="flex gap-1">
            {([7, 14, 30] as const).map(d => (
              <button key={d} onClick={() => setChartDays(d)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${chartDays === d ? 'bg-info text-white border-info' : 'bg-surface text-ink-soft border-border hover:bg-warm-50'}`}>
                {d}n
              </button>
            ))}
          </div>
        </div>
        <BarChart data={days} goal={goal} unit="ml" color="bg-info" height={150} />
      </Card>
    </div>
  )
}
