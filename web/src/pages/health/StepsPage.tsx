import { useCallback, useEffect, useMemo, useState } from 'react'
import { Card } from '../../components/Card'
import { CountUp } from '../../components/CountUp'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { BarChart, Ring } from '../../components/Charts'
import { Icon } from '../../components/Icon'
import { HEALTH_DEFAULTS } from '../../config/constants'
import { palette } from '../../config/theme'
import { usePlanGate } from '../../hooks/usePlanGate'
import { UpgradePrompt } from '../../components/UpgradePrompt'

// Ước lượng phổ biến của app fitness (Google Fit/Apple Health dùng công thức tương tự) —
// KHÔNG có cảm biến chuyển động thật, suy ra từ số bước để hiển thị "cảm giác" đủ dữ liệu
// mà không bịa số liệu tách biệt khỏi bước chân.
const KCAL_PER_STEP = 0.04
const KM_PER_STEP = 0.0007
const MIN_PER_STEP = 1 / 110

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function StepsPage() {
  const { user } = useAuthStore()
  const hasAccess = usePlanGate('basic')
  const today = ymd(new Date())
  const [record, setRecord] = useState<HealthRecord | null>(null)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [steps, setSteps] = useState('')
  const [goal, setGoal] = useState(String(HEALTH_DEFAULTS.stepGoal))
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)

  const [chartDays, setChartDays] = useState<7|14|30>(14)

  const loadHistory = useCallback(() => {
    if (!user) return
    healthService.getRecordsRange(ymd(addDays(new Date(), -(chartDays - 1))), today, user.id)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }, [user, today, chartDays])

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

  const days = useMemo(() => Array.from({ length: chartDays }, (_, i) => {
    const d = addDays(new Date(), -(chartDays - 1 - i)); const key = ymd(d); const r = recMap.get(key)
    const label = chartDays <= 7 ? WD[d.getDay()] : `${d.getDate()}/${d.getMonth() + 1}`
    return { label, value: r?.steps ?? 0, highlight: key === today }
  }), [recMap, today, chartDays])

  // Bug thật: biểu đồ 14 ngày + badge "đạt" trước đây dùng goalNum (input mục tiêu CHƯA lưu) để
  // chấm điểm các ngày trong quá khứ — gõ số mới vào ô "Mục tiêu bước đi" (trước khi bấm Lưu) làm
  // các cột đã đạt mục tiêu thật (theo record?.step_goal đã lưu) đổi màu/rớt khỏi "đạt" ngay lập
  // tức, dù chưa lưu gì. Ring phía trên đã đúng khi dùng record?.step_goal — đồng bộ chart theo đó.
  const chartGoal = record?.step_goal ?? HEALTH_DEFAULTS.stepGoal
  const avg = Math.round(days.reduce((s, d) => s + d.value, 0) / chartDays)
  const daysReached = days.filter(d => d.value >= chartGoal && d.value > 0).length
  const curSteps = record?.steps ?? 0

  if (!hasAccess) return (
    <div className="page-container max-w-xl animate-fade-in">
      <PageHeader icon={<Icon name="footprints" size={22} />} title="Bước chân hôm nay" subtitle="Đếm bước chân để rèn luyện tim mạch và tăng cường sức dẻo dai" backTo="/health" backLabel="Quay lại Sức khỏe" />
      <div className="mt-6"><UpgradePrompt feature="Theo dõi bước chân" minPlan="basic" /></div>
    </div>
  )

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader icon={<Icon name="footprints" size={22} />} title="Bước chân hôm nay" subtitle="Đếm bước chân để rèn luyện tim mạch và tăng cường sức dẻo dai" backTo="/health" backLabel="Quay lại Sức khỏe" />

      <Card padding="lg" className="bg-surface space-y-6">
        <div className="flex flex-col items-center">
          <Ring value={curSteps} max={record?.step_goal ?? HEALTH_DEFAULTS.stepGoal} color={palette.primary.DEFAULT} size={200}>
            <div className="text-center">
              <p className="text-4xl font-black text-ink leading-none"><CountUp value={curSteps} /></p>
              <p className="text-xs font-bold text-muted mt-1.5">/ {(record?.step_goal ?? HEALTH_DEFAULTS.stepGoal).toLocaleString('vi-VN')} bước</p>
            </div>
          </Ring>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-warm-100 pt-5 text-center">
          <div className="space-y-1">
            <Icon name="flame" size={20} className="text-primary mx-auto" />
            <p className="text-base font-extrabold text-ink">{Math.round(curSteps * KCAL_PER_STEP)}</p>
            <p className="text-[11px] font-semibold text-muted">kcal</p>
          </div>
          <div className="space-y-1">
            <Icon name="route" size={20} className="text-primary mx-auto" />
            <p className="text-base font-extrabold text-ink">{(curSteps * KM_PER_STEP).toFixed(1)}</p>
            <p className="text-[11px] font-semibold text-muted">km</p>
          </div>
          <div className="space-y-1">
            <Icon name="clock" size={20} className="text-primary mx-auto" />
            <p className="text-base font-extrabold text-ink">{Math.round(curSteps * MIN_PER_STEP)}</p>
            <p className="text-[11px] font-semibold text-muted">phút</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-warm-100 pt-5">
          <Input label="Số bước đi hôm nay" type="number" min="0" value={steps} onChange={e => setSteps(e.target.value)} />
          <Input label="Mục tiêu bước đi" type="number" min="1000" step="500" value={goal} onChange={e => setGoal(e.target.value)} />
        </div>

        {saved && <p className="text-sm font-bold text-success bg-success-light rounded-2xl py-2.5 text-center animate-fade-in inline-flex items-center justify-center gap-1.5 w-full"><Icon name="check" size={16} /> Đã lưu dữ liệu vận động</p>}
        <Button onClick={handleSave} loading={loading} className="w-full">Lưu dữ liệu vận động</Button>
      </Card>

      {/* Lịch sử */}
      <Card padding="lg" className="bg-surface">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="history" size={16} className="text-primary" /> {chartDays} ngày gần đây</p>
            <div className="flex gap-2 mt-1">
              <span className="px-2 py-0.5 rounded-full bg-warm-100 text-ink-soft text-xs font-bold">TB {avg.toLocaleString('vi-VN')}</span>
              <span className="px-2 py-0.5 rounded-full bg-secondary-light text-secondary-dark text-xs font-bold inline-flex items-center gap-1"><Icon name="flame" size={12} /> {daysReached}/{chartDays} đạt</span>
            </div>
          </div>
          <div className="flex gap-1">
            {([7, 14, 30] as const).map(d => (
              <button key={d} onClick={() => setChartDays(d)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${chartDays === d ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-soft border-border hover:bg-warm-50'}`}>
                {d}n
              </button>
            ))}
          </div>
        </div>
        <BarChart data={days} goal={chartGoal} unit="bước" color="bg-primary" height={150} />
      </Card>
    </div>
  )
}
