import { useState } from 'react'
import { healthService, BMIResult } from '../../services/healthService'
import { Button } from '../../components/Button'
import { Input, Select } from '../../components/Input'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { ACTIVITY_LEVELS } from '../../config/constants'

export default function BMIPage() {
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
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="⚖️"
        title="Tính chỉ số BMI & TDEE"
        subtitle="Đánh giá cân nặng cơ thể và tính lượng năng lượng tiêu thụ hàng ngày"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-white space-y-5">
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
        <Card padding="lg" className="bg-white space-y-6 animate-slide-up">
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

          <p className="text-sm font-medium text-emerald-800 leading-relaxed text-center bg-emerald-50/50 rounded-2xl p-4 border border-emerald-100/60 italic">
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
        </Card>
      )}
    </div>
  )
}
