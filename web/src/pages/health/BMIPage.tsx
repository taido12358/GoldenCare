import { useEffect, useMemo, useState } from 'react'
import { healthService, BMIResult, HealthRecord } from '../../services/healthService'
import { Button } from '../../components/Button'
import { Input, Select } from '../../components/Input'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { LineChart } from '../../components/Charts'
import { ACTIVITY_LEVELS } from '../../config/constants'

function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function BMIPage() {
  const today = ymd(new Date())
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [age, setAge] = useState('')
  const [activity, setActivity] = useState('sedentary')
  const [result, setResult] = useState<BMIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const loadHistory = () => {
    healthService.getRecordsRange(ymd(addDays(new Date(), -89)), today)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }

  useEffect(() => {
    loadHistory()
    // gợi ý chiều cao từ lần ghi gần nhất
    healthService.getRecord(today).then(r => {
      if (r.data.data.height_cm) setHeight(String(r.data.data.height_cm))
      if (r.data.data.weight_kg) setWeight(String(r.data.data.weight_kg))
    }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleCalc = async () => {
    const e: Record<string, string> = {}
    if (!weight || parseFloat(weight) <= 0) e.weight = 'Nhập cân nặng hợp lệ'
    if (!height || parseFloat(height) <= 0) e.height = 'Nhập chiều cao hợp lệ'
    if (!age || parseInt(age) <= 0) e.age = 'Nhập tuổi hợp lệ'
    setErrors(e)
    if (Object.keys(e).length > 0) return

    setLoading(true)
    try {
      const res = await healthService.calculateBMI({ weight_kg: parseFloat(weight), height_cm: parseFloat(height), age: parseInt(age), activity_level: activity })
      setResult(res.data.data)
    } catch { setErrors({ form: 'Không thể tính. Vui lòng thử lại.' }) }
    finally { setLoading(false) }
  }

  const handleSaveWeight = async () => {
    setSaving(true)
    try {
      await healthService.upsertRecord(today, { weight_kg: parseFloat(weight), height_cm: parseFloat(height) })
      loadHistory()
      setSaved(true)
      setTimeout(() => setSaved(false), 2200)
    } catch { /* ignore */ }
    finally { setSaving(false) }
  }

  const weightPoints = useMemo(
    () => history.filter(r => r.weight_kg != null).map(r => ({ label: (r.record_date ?? '').slice(5, 10), value: Number(r.weight_kg) })),
    [history],
  )
  const weightDelta = weightPoints.length >= 2 ? +(weightPoints[weightPoints.length - 1].value - weightPoints[0].value).toFixed(1) : 0

  const bmiColor = result ? result.bmi < 18.5 ? 'text-info' : result.bmi < 25 ? 'text-success' : result.bmi < 30 ? 'text-warning' : 'text-danger' : ''

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="⚖️"
        title="Tính chỉ số BMI & TDEE"
        subtitle="Đánh giá cân nặng cơ thể và tính lượng năng lượng tiêu thụ hàng ngày"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-wood-soft space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Input 
            label="Cân nặng (kg) *" 
            type="number" 
            min="1" 
            step="0.1" 
            placeholder="65" 
            value={weight} 
            onChange={e => setWeight(e.target.value)} 
            error={errors.weight} 
          />
          <Input 
            label="Chiều cao (cm) *" 
            type="number" 
            min="50" 
            placeholder="170" 
            value={height} 
            onChange={e => setHeight(e.target.value)} 
            error={errors.height} 
          />
        </div>
        <Input 
          label="Độ tuổi (năm) *" 
          type="number" 
          min="1" 
          max="120" 
          placeholder="30" 
          value={age} 
          onChange={e => setAge(e.target.value)} 
          error={errors.age} 
        />
        <Select 
          label="Mức độ hoạt động thể chất" 
          value={activity} 
          onChange={e => setActivity(e.target.value)}
          options={ACTIVITY_LEVELS.map(a => ({ value: a.id, label: a.label }))} 
        />
        
        {errors.form && <p className="text-sm font-semibold text-danger">{errors.form}</p>}
        <Button onClick={handleCalc} loading={loading} className="w-full mt-2">
          Tính toán ngay chỉ số cơ thể
        </Button>
      </Card>

      {result && (
        <Card padding="lg" className="bg-wood-soft space-y-6 animate-slide-up">
          <div className="text-center space-y-2">
            <p className="text-xs font-bold text-muted uppercase tracking-wider">Chỉ số BMI của bạn</p>
            <p className={`text-6xl font-black ${bmiColor} leading-none`}>
              {result.bmi.toFixed(1)}
            </p>
            <span className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold ${
              result.bmi < 18.5 ? 'bg-info/10 text-info' : result.bmi < 25 ? 'bg-success/10 text-success' : result.bmi < 30 ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'
            }`}>
              ⚖️ {result.bmi_category}
            </span>
          </div>

          <div className="flex justify-around border-t border-border/60 pt-5">
            <div className="text-center">
              <p className="text-3xl font-black text-gradient-primary leading-none">
                {result.tdee_kcal.toLocaleString()}
              </p>
              <p className="text-xs font-bold text-muted mt-2 uppercase tracking-wide">TDEE (kcal/ngày)</p>
            </div>
          </div>

          <p className="text-sm font-medium text-success leading-relaxed text-center bg-success-light/50 rounded-2xl p-4 border border-success/20 italic">
            "{result.friendly_message}"
          </p>

          {/* BMI scale */}
          <div className="space-y-2.5 pt-2 border-t border-border/60">
            <p className="text-xs font-extrabold text-muted uppercase tracking-wider">Thang đo BMI tiêu chuẩn</p>
            <div className="flex rounded-full overflow-hidden h-3">
              <div className="flex-1 bg-info" title="Thiếu cân < 18.5" />
              <div className="flex-1 bg-success" title="Bình thường 18.5–25" />
              <div className="flex-1 bg-warning" title="Thừa cân 25–30" />
              <div className="flex-1 bg-danger" title="Béo phì > 30" />
            </div>
            <div className="flex justify-between text-[10px] font-bold text-muted uppercase tracking-wide">
              <span>Thiếu</span>
              <span>Bình thường</span>
              <span>Thừa cân</span>
              <span>Béo phì</span>
            </div>
          </div>

          {/* Lưu cân nặng vào hồ sơ để theo dõi xu hướng */}
          <div className="pt-2 border-t border-border/60 space-y-2">
            {saved && <p className="text-sm font-bold text-success bg-success-light rounded-2xl py-2.5 text-center animate-fade-in">✓ Đã lưu cân nặng hôm nay</p>}
            <Button variant="outline" onClick={handleSaveWeight} loading={saving} className="w-full">
              💾 Lưu cân nặng hôm nay vào hồ sơ
            </Button>
          </div>
        </Card>
      )}

      {/* Lịch sử cân nặng */}
      {weightPoints.length >= 2 && (
        <Card padding="lg" className="bg-wood-soft">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-extrabold text-ink">📉 Xu hướng cân nặng</p>
              <p className="text-xs font-bold text-muted mt-0.5">{weightPoints.length} lần ghi · 90 ngày</p>
            </div>
            {weightDelta !== 0 && (
              <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold border ${weightDelta < 0 ? 'bg-success-light text-success border-success/20' : 'bg-warning-light text-warning border-warning/20'}`}>
                {weightDelta > 0 ? '▲ Tăng' : '▼ Giảm'} {Math.abs(weightDelta)} kg
              </span>
            )}
          </div>
          <LineChart data={weightPoints} />
          <div className="flex justify-between text-[10px] font-bold text-muted mt-1">
            <span>{weightPoints[0].label}</span>
            <span>{weightPoints[weightPoints.length - 1].label} · {weightPoints[weightPoints.length - 1].value}kg</span>
          </div>
        </Card>
      )}
    </div>
  )
}
