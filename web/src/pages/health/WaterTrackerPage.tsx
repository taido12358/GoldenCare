import { useCallback, useEffect, useMemo, useState } from 'react'
import { Card } from '../../components/Card'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { BarChart } from '../../components/Charts'
import { HEALTH_DEFAULTS } from '../../config/constants'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function WaterTrackerPage() {
  const { user } = useAuthStore()
  const today = ymd(new Date())
  const [intake, setIntake] = useState(0)
  const [goal, setGoal] = useState<number>(HEALTH_DEFAULTS.waterGoalMl)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<HealthRecord[]>([])

  const loadHistory = useCallback(() => {
    if (!user) return
    healthService.getRecordsRange(ymd(addDays(new Date(), -13)), today, user.id)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }, [user, today])

  useEffect(() => {
    if (!user) return
    healthService.getRecord(today, user.id).then(r => {
      setIntake(r.data.data.water_intake_ml)
      setGoal(r.data.data.water_goal_ml)
    }).catch(() => {})
    loadHistory()
  }, [user, today, loadHistory])

  const add = async (ml: number) => {
    const next = Math.min(intake + ml, goal * 1.5)
    setLoading(true)
    try {
      await healthService.upsertRecord(today, { water_intake_ml: next, water_goal_ml: goal })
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
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = addDays(new Date(), -(13 - i)); const key = ymd(d); const r = recMap.get(key)
    return { label: WD[d.getDay()], value: key === today ? intake : (r?.water_intake_ml ?? 0), highlight: key === today }
  }), [recMap, today, intake])
  const avg = Math.round(days.reduce((s, d) => s + d.value, 0) / 14)

  const pct = Math.min((intake / goal) * 100, 100)
  const glasses = Math.round(intake / HEALTH_DEFAULTS.waterPortionMl)
  const goalGlasses = Math.round(goal / HEALTH_DEFAULTS.waterPortionMl)

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="💧"
        title="Nước uống hôm nay"
        subtitle="Cung cấp đủ nước để duy trì năng lượng và thanh lọc cơ thể"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-wood-soft space-y-6">
        <div className="text-center space-y-1">
          <p className="text-6xl font-black text-gradient-primary leading-none">{intake}</p>
          <p className="text-sm font-bold text-muted mt-2 tracking-wide uppercase">
            Mục tiêu: {goal} ml • {glasses} / {goalGlasses} cốc nước
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-full bg-warm-100 rounded-full h-4 overflow-hidden shadow-inner">
            <div 
              className="h-full bg-gradient-to-r from-cyan-400 to-info rounded-full transition-all duration-500" 
              style={{ width: `${pct}%` }} 
            />
          </div>
          <div className="flex justify-between items-center text-xs font-bold text-muted px-0.5">
            <span>0%</span>
            <span>Đã hoàn thành {pct.toFixed(0)}%</span>
            <span>100%</span>
          </div>
        </div>

        {/* Cup visual icons */}
        <div className="bg-warm-50/50 p-4 rounded-2xl border border-dashed border-border/80 flex flex-wrap gap-2.5 justify-center">
          {Array.from({ length: goalGlasses }).map((_, i) => (
            <span 
              key={i} 
              className={`text-3xl transition-all duration-300 filter drop-shadow-sm ${
                i < glasses ? 'opacity-100 scale-105' : 'opacity-15 grayscale'
              }`}
            >
              🥤
            </span>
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
            className="w-full text-danger border-t border-warm-100 pt-4 hover:bg-danger-light" 
            onClick={async () => {
              await healthService.upsertRecord(today, { water_intake_ml: Math.max(0, intake - HEALTH_DEFAULTS.waterPortionMl) })
              setIntake(prev => Math.max(0, prev - HEALTH_DEFAULTS.waterPortionMl))
            }}
          >
            ↩️ Hoàn tác cốc nước vừa uống
          </Button>
        )}
      </Card>

      {/* Lịch sử 14 ngày */}
      <Card padding="lg" className="bg-wood-soft">
        <div className="flex items-center justify-between mb-4">
          <p className="font-extrabold text-ink">📊 14 ngày gần đây</p>
          <span className="px-2.5 py-1 rounded-full bg-warm-100 text-ink-soft text-xs font-bold">TB {avg} ml/ngày</span>
        </div>
        <BarChart data={days} goal={goal} unit="ml" color="bg-info" height={150} />
      </Card>
    </div>
  )
}
