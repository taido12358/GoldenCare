import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService, BMIResult } from '../../services/healthService'
import { Button } from '../../components/Button'
import { Input, Select } from '../../components/Input'
import { Card } from '../../components/Card'
import { ACTIVITY_LEVELS } from '../../config/constants'

export default function BMIPage() {
  const navigate = useNavigate()
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [age, setAge] = useState('')
  const [activity, setActivity] = useState('sedentary')
  const [result, setResult] = useState<BMIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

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

  const bmiColor = result ? result.bmi < 18.5 ? 'text-info' : result.bmi < 25 ? 'text-success' : result.bmi < 30 ? 'text-warning' : 'text-danger' : ''

  return (
    <div className="page-container max-w-xl">
      <button onClick={() => navigate('/health')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">⚖️ Tính BMI & TDEE</h1>

      <div className="bg-surface rounded-2xl border border-border p-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Cân nặng (kg) *" type="number" min="1" step="0.1" placeholder="65" value={weight} onChange={e => setWeight(e.target.value)} error={errors.weight} />
          <Input label="Chiều cao (cm) *" type="number" min="50" placeholder="170" value={height} onChange={e => setHeight(e.target.value)} error={errors.height} />
        </div>
        <Input label="Tuổi *" type="number" min="1" max="120" placeholder="30" value={age} onChange={e => setAge(e.target.value)} error={errors.age} />
        <Select label="Mức độ hoạt động" value={activity} onChange={e => setActivity(e.target.value)}
          options={ACTIVITY_LEVELS.map(a => ({ value: a.id, label: a.label }))} />
        {errors.form && <p className="text-sm text-danger">{errors.form}</p>}
        <Button onClick={handleCalc} loading={loading} className="w-full">Tính ngay</Button>
      </div>

      {result && (
        <Card className="mt-5 space-y-4">
          <div className="text-center">
            <p className={`text-5xl font-bold ${bmiColor}`}>{result.bmi.toFixed(1)}</p>
            <p className="text-sm font-medium text-ink mt-1">{result.bmi_category}</p>
          </div>
          <div className="flex justify-around border-t border-border pt-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-primary">{result.tdee_kcal.toLocaleString()}</p>
              <p className="text-xs text-muted">kcal/ngày (TDEE)</p>
            </div>
          </div>
          <p className="text-sm text-ink leading-relaxed text-center bg-success-light rounded-xl p-3">{result.friendly_message}</p>

          {/* BMI scale */}
          <div>
            <p className="text-xs font-medium text-muted mb-2">Thang BMI</p>
            <div className="flex rounded-full overflow-hidden h-3">
              <div className="flex-1 bg-info" title="Thiếu cân < 18.5" />
              <div className="flex-1 bg-success" title="Bình thường 18.5–25" />
              <div className="flex-1 bg-warning" title="Thừa cân 25–30" />
              <div className="flex-1 bg-danger" title="Béo phì > 30" />
            </div>
            <div className="flex justify-between text-xs text-muted mt-1"><span>Thiếu cân</span><span>Bình thường</span><span>Thừa cân</span><span>Béo phì</span></div>
          </div>
        </Card>
      )}
    </div>
  )
}
