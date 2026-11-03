import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { CountUp } from '../../components/CountUp'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { SubPageHeader } from '../../components/SubPageHeader'
import { Skeleton } from '../../components/Skeleton'
import { StateError } from '../../components/StateBlocks'
import { BarChart, Ring } from '../../components/Charts'
import { Icon } from '../../components/Icon'
import { HEALTH_DEFAULTS } from '../../config/constants'
import { palette } from '../../config/theme'
import { usePlanGate } from '../../hooks/usePlanGate'
import { UpgradePrompt } from '../../components/UpgradePrompt'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

// Ước lượng phổ biến của app fitness (Google Fit/Apple Health dùng công thức tương tự) —
// KHÔNG có cảm biến chuyển động thật, suy ra từ số bước để hiển thị "cảm giác" đủ dữ liệu
// mà không bịa số liệu tách biệt khỏi bước chân.
const KCAL_PER_STEP = 0.04
const KM_PER_STEP = 0.0007
const MIN_PER_STEP = 1 / 110

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

const header = <SubPageHeader backTo="/health" backLabel="Quay lại Sức khoẻ" icon="footprints" title="Bước chân hôm nay" subtitle="Đi bộ đều đặn giúp tim mạch khoẻ và cơ thể dẻo dai" />
const wrap = 'max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6'
const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6'

// Thiết kế `08 · Sức khoẻ` → "Bước chân". Ông bà không vào trang này (khoá gói không render cho ông bà — UpgradePrompt tự ẩn).
export default function StepsPage() {
  const { user } = useAuthStore()
  const hasAccess = usePlanGate('basic')
  const today = ymd(new Date())
  const [record, setRecord] = useState<HealthRecord | null>(null)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [steps, setSteps] = useState('')
  const [goal, setGoal] = useState(String(HEALTH_DEFAULTS.stepGoal))
  const [loading, setLoading] = useState(false)
  const [pageLoading, setPageLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [saved, setSaved] = useState(false)

  const [chartDays, setChartDays] = useState<7|14|30>(14)

  const loadHistory = useCallback(() => {
    if (!user) return
    healthService.getRecordsRange(ymd(addDays(new Date(), -(chartDays - 1))), today, user.id)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }, [user, today, chartDays])

  const loadToday = useCallback(() => {
    if (!user) { setPageLoading(false); return }
    healthService.getRecord(today, user.id).then(r => {
      setRecord(r.data.data)
      setSteps(String(r.data.data.steps))
      setGoal(String(r.data.data.step_goal))
      setFailed(false)
    }).catch(() => setFailed(true)).finally(() => setPageLoading(false))
  }, [user, today])

  useEffect(() => { if (hasAccess) loadToday() }, [hasAccess, loadToday])
  useEffect(() => { if (hasAccess) loadHistory() }, [hasAccess, loadHistory])

  const handleSave = async () => {
    if (!user) return
    setLoading(true)
    try {
      const res = await healthService.upsertRecord(today, { steps: parseInt(steps) || 0, step_goal: parseInt(goal) || HEALTH_DEFAULTS.stepGoal })
      setRecord(res.data.data)
      loadHistory()
      setSaved(true)
      setTimeout(() => setSaved(false), 2200)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa lưu được. Vui lòng thử lại.'))
    } finally { setLoading(false) }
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
  const noHistory = days.every(d => d.value === 0)

  // Ông bà dùng màn "Sức khoẻ của tôi" chữ lớn (ràng buộc ii).
  if (user?.role === 'elder') return <Navigate to="/health" replace />

  if (!hasAccess) return (
    <div className={wrap}>
      {header}
      <UpgradePrompt feature="Đếm bước chân" minPlan="basic" />
    </div>
  )

  return (
    <div className={wrap}>
      {header}

      {pageLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" aria-busy="true"><Skeleton className="h-[460px] w-full !rounded-4xl" /><Skeleton className="h-64 w-full !rounded-4xl" /></div>
      ) : failed ? (
        <StateError title="Chưa tải được số bước hôm nay" onRetry={() => { setPageLoading(true); loadToday(); loadHistory() }} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <section className={`${card} space-y-6 animate-scale-in`} style={{ animationDelay: '80ms', opacity: 0 }} aria-label="Hôm nay">
            <div className="flex flex-col items-center">
              <Ring value={curSteps} max={chartGoal} color={palette.primary.DEFAULT} size={200}>
                <div className="text-center">
                  <p className="font-display text-4xl font-extrabold text-ink leading-none"><CountUp value={curSteps} /></p>
                  <p className="text-xs font-bold text-ink-soft mt-1.5">/ {chartGoal.toLocaleString('vi-VN')} bước</p>
                </div>
              </Ring>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-border pt-5 text-center">
              {[
                { icon: 'flame' as const, v: Math.round(curSteps * KCAL_PER_STEP), u: 'kcal' },
                { icon: 'route' as const, v: (curSteps * KM_PER_STEP).toFixed(1), u: 'km' },
                { icon: 'clock' as const, v: Math.round(curSteps * MIN_PER_STEP), u: 'phút' },
              ].map((x, xi) => (
                <div key={x.u} className="space-y-1 animate-scale-in" style={{ animationDelay: `${200 + xi * 60}ms`, opacity: 0 }}>
                  <Icon name={x.icon} size={20} className="text-primary mx-auto" />
                  <p className="text-base font-extrabold text-ink">{x.v}</p>
                  <p className="text-[11px] font-semibold text-ink-soft">{x.u} (ước tính)</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-border pt-5">
              <Input label="Số bước đi hôm nay" type="number" min="0" value={steps} onChange={e => setSteps(e.target.value)} />
              <Input label="Mục tiêu bước đi" type="number" min="1000" step="500" value={goal} onChange={e => setGoal(e.target.value)} />
            </div>

            {saved && <p role="status" className="text-sm font-bold text-sage-dark bg-sage-light rounded-2xl py-2.5 inline-flex items-center justify-center gap-1.5 w-full"><Icon name="check" size={16} /> Đã lưu số bước</p>}
            <Button onClick={handleSave} loading={loading} className="w-full">Lưu số bước</Button>
          </section>

          <section className={`${card} animate-slide-up`} style={{ animationDelay: '130ms', opacity: 0 }} aria-labelledby="steps-hist">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 id="steps-hist" className="font-display text-lg font-extrabold text-ink flex items-center gap-1.5"><Icon name="history" size={18} className="text-primary" /> {chartDays} ngày gần đây</h2>
                <div className="flex flex-wrap gap-2 mt-1">
                  <span className="px-2 py-0.5 rounded-full bg-warm-100 text-ink-soft text-xs font-bold">TB {avg.toLocaleString('vi-VN')} bước</span>
                  <span className="px-2 py-0.5 rounded-full bg-secondary-light text-secondary-dark text-xs font-bold">Đạt mục tiêu {daysReached}/{chartDays} ngày</span>
                </div>
              </div>
              <div className="flex flex-shrink-0 gap-1" role="group" aria-label="Khoảng thời gian">
                {([7, 14, 30] as const).map(d => (
                  <button key={d} type="button" onClick={() => setChartDays(d)} aria-pressed={chartDays === d}
                    className={`min-h-[32px] px-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${chartDays === d ? 'bg-primary text-on-primary' : 'bg-warm-50 text-ink-soft hover:bg-warm-100'}`}>
                    {d} ngày
                  </button>
                ))}
              </div>
            </div>
            {noHistory
              ? <p className="rounded-2.5xl bg-warm-50 px-4 py-6 text-center text-sm text-ink-soft">Chưa có số bước nào trong {chartDays} ngày qua. Nhập số bước hôm nay để bắt đầu.</p>
              : <BarChart data={days} goal={chartGoal} unit="bước" color="bg-primary" height={150} minBarWidth={chartDays === 30 ? 18 : undefined} />}
          </section>
        </div>
      )}
    </div>
  )
}
