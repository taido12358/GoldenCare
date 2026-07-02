import { useCallback, useEffect, useMemo, useState } from 'react'
import { Card } from '../../components/Card'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { BarChart } from '../../components/Charts'
import { HEALTH_DEFAULTS } from '../../config/constants'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function StepsPage() {
  const { user } = useAuthStore()
  const today = ymd(new Date())
  const [record, setRecord] = useState<HealthRecord | null>(null)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [steps, setSteps] = useState('')
  const [goal, setGoal] = useState(String(HEALTH_DEFAULTS.stepGoal))
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)

  const loadHistory = useCallback(() => {
    if (!user) return
    healthService.getRecordsRange(ymd(addDays(new Date(), -13)), today, user.id)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }, [user, today])

  useEffect(() => {
    if (!user) return
    healthService.getRecord(today, user.id).then(r => {
      setRecord(r.data.data)
      setSteps(String(r.data.data.steps))
      setGoal(String(r.data.data.step_goal))
    }).catch(() => {})
    loadHistory()
  }, [user, today, loadHistory])

  const handleSave = async () => {
    if (!user) return
    setLoading(true)
    try {
      const res = await healthService.upsertRecord(today, { steps: parseInt(steps) || 0, step_goal: parseInt(goal) || HEALTH_DEFAULTS.stepGoal })
      setRecord(res.data.data)
      loadHistory()
      setSaved(true)
      setTimeout(() => setSaved(false), 2200)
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
    return { label: WD[d.getDay()], value: r?.steps ?? 0, highlight: key === today }
  }), [recMap, today])

  const goalNum = parseInt(goal) || HEALTH_DEFAULTS.stepGoal
  const avg = Math.round(days.reduce((s, d) => s + d.value, 0) / 14)
  const daysReached = days.filter(d => d.value >= goalNum && d.value > 0).length
  const pct = Math.min(((record?.steps ?? 0) / (record?.step_goal ?? HEALTH_DEFAULTS.stepGoal)) * 100, 100)

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader icon="🚶" title="Bước chân hôm nay" subtitle="Đếm bước chân để rèn luyện tim mạch và tăng cường sức dẻo dai" backTo="/health" backLabel="Quay lại Sức khỏe" />

      <Card padding="lg" className="bg-wood-soft space-y-6">
        <div className="text-center space-y-1">
          <p className="text-6xl font-black text-gradient-primary leading-none">{(record?.steps ?? 0).toLocaleString('vi-VN')}</p>
          <p className="text-sm font-bold text-muted mt-2 tracking-wide uppercase">Mục tiêu: {(record?.step_goal ?? HEALTH_DEFAULTS.stepGoal).toLocaleString('vi-VN')} bước</p>
        </div>

        <div className="space-y-2">
          <div className="w-full bg-warm-100 rounded-full h-4 overflow-hidden shadow-inner">
            <div className="h-full bg-gradient-to-r from-primary to-primary-mid rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex justify-between items-center text-xs font-bold text-muted px-0.5">
            <span>0%</span><span>Đã hoàn thành {pct.toFixed(0)}%</span><span>100%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-warm-100 pt-5">
          <Input label="Số bước đi hôm nay" type="number" min="0" value={steps} onChange={e => setSteps(e.target.value)} />
          <Input label="Mục tiêu bước đi" type="number" min="1000" step="500" value={goal} onChange={e => setGoal(e.target.value)} />
        </div>

        {saved && <p className="text-sm font-bold text-success bg-success-light rounded-2xl py-2.5 text-center animate-fade-in">✓ Đã lưu dữ liệu vận động</p>}
        <Button onClick={handleSave} loading={loading} className="w-full">Lưu dữ liệu vận động</Button>
      </Card>

      {/* Lịch sử 14 ngày */}
      <Card padding="lg" className="bg-wood-soft">
        <div className="flex items-center justify-between mb-4">
          <p className="font-extrabold text-ink">📊 14 ngày gần đây</p>
          <div className="flex gap-2">
            <span className="px-2.5 py-1 rounded-full bg-warm-100 text-ink-soft text-xs font-bold">TB {avg.toLocaleString('vi-VN')}</span>
            <span className="px-2.5 py-1 rounded-full bg-secondary-light text-secondary-dark text-xs font-bold">🔥 {daysReached}/14 đạt</span>
          </div>
        </div>
        <BarChart data={days} goal={goalNum} unit="bước" color="bg-primary" height={150} />
      </Card>
    </div>
  )
}
