import { useEffect, useMemo, useRef, useState } from 'react'
import { healthService, BMIResult, BMIRecord, HealthRecord } from '../../services/healthService'
import { authService } from '../../services/authService'
import { memoryService } from '../../services/memoryService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { resizePhotoForUpload } from '../../utils/imageResize'
import { putToPresignedUrl } from '../../services/uploadService'
import { calcAge } from '../../utils/age'
import { Button } from '../../components/Button'
import { Input, Select } from '../../components/Input'
import { Card } from '../../components/Card'
import { Avatar } from '../../components/Avatar'
import { SubPageHeader } from '../../components/SubPageHeader'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Navigate } from 'react-router-dom'
import { LineChart } from '../../components/Charts'
import { Icon } from '../../components/Icon'
import { toast } from '../../store/useToastStore'
import { ACTIVITY_LEVELS, GENDERS_FOR_TDEE } from '../../config/constants'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function addDays(base: Date, n: number) { const d = new Date(base); d.setDate(d.getDate() + n); return d }

export default function BMIPage() {
  const today = ymd(new Date())
  const { user, setUser } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '')
  const [activity, setActivity] = useState('sedentary')
  // Chỉ dùng để chọn đúng công thức Harris-Benedict (nam/nữ chênh lệch vài trăm kcal/ngày) —
  // không lưu vào hồ sơ, không hỏi lại lần sau (giữ đúng nguyên tắc "hỏi ít" của app cho người lớn
  // tuổi). Trước đây server luôn dùng công thức nam cho MỌI người vì không có trường này ở đâu cả.
  const [gender, setGender] = useState<'male' | 'female' | ''>(user?.gender ?? '')
  const [result, setResult] = useState<BMIResult | null>(null)
  const [resultTime, setResultTime] = useState<Date | null>(null)
  const [prevBmiRecord, setPrevBmiRecord] = useState<BMIRecord | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [bmiHistory, setBmiHistory] = useState<BMIRecord[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [chartDays, setChartDays] = useState<30|90|180>(90)
  const [weightGoal, setWeightGoal] = useState<string>(() => { try { return localStorage.getItem('bmi_weight_goal') ?? '' } catch { return '' } })
  const [editingGoal, setEditingGoal] = useState(false)

  const age = birthDate ? calcAge(birthDate) : null

  const loadHistory = () => {
    healthService.getRecordsRange(ymd(addDays(new Date(), -(chartDays - 1))), today)
      .then(r => setHistory(r.data.data.records)).catch(() => {})
  }

  // Trạng thái cột lịch sử: đang tải · lỗi (có Thử lại) · rỗng — không để lỗi trông như "chưa có lần đo".
  const [bmiState, setBmiState] = useState<'loading' | 'ok' | 'error'>('loading')
  const loadBmiHistory = () => {
    healthService.getBMIHistory(50)
      .then(r => { setBmiHistory(r.data.data.records); setBmiState('ok') })
      .catch(() => setBmiState(s => s === 'ok' ? 'ok' : 'error'))
  }

  useEffect(() => { loadHistory() }, [chartDays]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadHistory()
    loadBmiHistory()
    // gợi ý chiều cao/cân nặng từ lần ghi BMI gần nhất (ưu tiên bmi_records, fallback health_records)
    healthService.getBMIHistory(1)
      .then(r => {
        const last = r.data.data.records[0]
        if (last) { setHeight(String(last.height_cm)); setWeight(String(last.weight_kg)) }
        else return healthService.getRecord(today).then(r2 => {
          if (r2.data.data.height_cm) setHeight(String(r2.data.data.height_cm))
          if (r2.data.data.weight_kg) setWeight(String(r2.data.data.weight_kg))
        })
      })
      .catch(() => {
        healthService.getRecord(today).then(r => {
          if (r.data.data.height_cm) setHeight(String(r.data.data.height_cm))
          if (r.data.data.weight_kg) setWeight(String(r.data.data.weight_kg))
        }).catch(() => {})
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleBirthDateChange = async (value: string) => {
    setBirthDate(value)
    if (!value || !user) return
    try {
      const res = await authService.updateProfile({ name: user.name ?? '', role: user.role ?? 'grandchild', font_size: user.font_size, birth_date: value })
      setUser(res.data.data.user)
    } catch { /* lưu hồ sơ thất bại — vẫn dùng giá trị tại chỗ để tính, không chặn người dùng */ }
  }

  const handleAvatarChange = async (file: File | undefined) => {
    if (!file || !currentFamily || !user) return
    setAvatarUploading(true)
    try {
      const { thumbnail } = await resizePhotoForUpload(file)
      const presigned = await memoryService.getPresignedUrl({
        family_id: currentFamily.id,
        file_name: 'avatar.jpg',
        file_size_bytes: thumbnail.blob.size,
        content_type: 'image/jpeg',
      })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, thumbnail.blob)
      const res = await authService.updateProfile({ name: user.name ?? '', role: user.role ?? 'grandchild', font_size: user.font_size, avatar_url: public_url })
      setUser(res.data.data.user)
    } catch { toast.error('Không thể cập nhật ảnh đại diện. Vui lòng thử lại.') }
    finally { setAvatarUploading(false) }
  }

  const handleCalc = async () => {
    const w = parseFloat(weight)
    const h = parseFloat(height)
    const e: Record<string, string> = {}
    // Bug thật: trước đây dùng `!weight || parseFloat(weight) <= 0` — với chuỗi không phải số hợp
    // lệ (vd nhập qua bàn phím ảo/IME/paste không bị input[type=number] chặn), parseFloat trả về
    // NaN và `NaN <= 0` luôn là false, nên điều kiện lỗi không được set dù giá trị không hợp lệ —
    // cùng lỗi NaN-bypass đã tìm và sửa ở handleSaveWeight bên dưới, dùng Number.isNaN cho đồng bộ.
    if (!weight || Number.isNaN(w) || w <= 0) e.weight = 'Nhập cân nặng hợp lệ'
    if (!height || Number.isNaN(h) || h <= 0) e.height = 'Nhập chiều cao hợp lệ'
    if (!birthDate || age === null) e.birthDate = 'Chọn ngày sinh hợp lệ'
    if (!gender) e.gender = 'Chọn giới tính để tính TDEE đúng'
    setErrors(e)
    if (Object.keys(e).length > 0 || age === null || !gender) return

    setLoading(true)
    try {
      const res = await healthService.calculateBMI({ weight_kg: w, height_cm: h, age, activity_level: activity, gender })
      const calc = res.data.data
      setPrevBmiRecord(bmiHistory[0] ?? null)
      setResult(calc)
      setResultTime(new Date())

      // Tự động lưu vào bmi_records + cập nhật snapshot users (bao gồm gender)
      healthService.saveBMIRecord({ weight_kg: w, height_cm: h, bmi: calc.bmi, bmi_category: calc.bmi_category, tdee_kcal: calc.tdee_kcal, activity_level: activity, gender })
        .then(() => {
          loadBmiHistory()
          // Đồng bộ gender + BMI snapshot vào store để Profile hiển thị ngay
          if (user) setUser({ ...user, gender, weight_kg: w, height_cm: h, bmi: calc.bmi, bmi_category: calc.bmi_category, tdee_kcal: calc.tdee_kcal, bmi_updated_at: new Date().toISOString() })
        })
        .catch(() => {})

      // Chỉ cập nhật health_records nếu cân nặng hoặc chiều cao thay đổi so với lần cuối
      const lastRecord = bmiHistory[0]
      const weightChanged = !lastRecord || Math.abs(Number(lastRecord.weight_kg) - w) >= 0.1
      const heightChanged = !lastRecord || Math.abs(Number(lastRecord.height_cm) - h) >= 0.1
      if (weightChanged || heightChanged) {
        healthService.upsertRecord(today, { weight_kg: w, height_cm: h })
          .then(() => { loadHistory(); setSaved(true); setTimeout(() => setSaved(false), 2200) })
          .catch(() => {})
      }
    } catch (err) { setErrors({ form: getFriendlyErrorMessage(err, 'Không thể tính. Vui lòng thử lại.') }) }
    finally { setLoading(false) }
  }

  // Bug thật: trước đây không kiểm tra lại weight/height tại thời điểm bấm nút này — nút "Lưu cân
  // nặng" chỉ hiện sau khi handleCalc() đã validate xong 1 lần, nhưng 2 ô nhập vẫn có thể sửa tiếp
  // sau đó (vd xoá trắng để gõ lại) mà không bị chặn. Xoá trắng rồi bấm "Lưu" gửi
  // weight_kg: parseFloat('') = NaN — JSON.stringify tự chuyển NaN thành null trên đường truyền,
  // server COALESCE(null, weight_kg) coi là "không đổi" nên âm thầm GIỮ NGUYÊN giá trị cũ, trong
  // khi catch cũ hoàn toàn im lặng (không toast gì) nên UI vẫn hiện "✓ Đã lưu cân nặng hôm nay" dù
  // giá trị mới của người dùng chưa hề được lưu — báo thành công giả. Validate lại + báo lỗi rõ khi
  // that bại, cùng chuẩn với handleCalc().
  const handleSaveWeight = async () => {
    const w = parseFloat(weight)
    const h = parseFloat(height)
    const e: Record<string, string> = {}
    if (!weight || Number.isNaN(w) || w <= 0) e.weight = 'Nhập cân nặng hợp lệ'
    if (!height || Number.isNaN(h) || h <= 0) e.height = 'Nhập chiều cao hợp lệ'
    if (Object.keys(e).length > 0) { setErrors(e); return }

    setSaving(true)
    try {
      await healthService.upsertRecord(today, { weight_kg: w, height_cm: h })
      loadHistory()
      setSaved(true)
      setTimeout(() => setSaved(false), 2200)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể lưu cân nặng. Vui lòng thử lại.'))
    } finally { setSaving(false) }
  }

  const weightPoints = useMemo(
    () => history.filter(r => r.weight_kg != null).map(r => ({ label: (r.record_date ?? '').slice(5, 10), value: Number(r.weight_kg) })),
    [history],
  )
  const weightDelta = weightPoints.length >= 2 ? +(weightPoints[weightPoints.length - 1].value - weightPoints[0].value).toFixed(1) : 0

  const bmiTrendPoints = useMemo(
    () => [...bmiHistory].reverse().map(r => ({
      label: new Date(r.recorded_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
      value: Number(r.bmi),
    })),
    [bmiHistory],
  )

  const goalKg = weightGoal ? parseFloat(weightGoal) : null
  const currentKg = weightPoints.length ? weightPoints[weightPoints.length - 1].value : null
  const goalDelta = goalKg && currentKg ? +(currentKg - goalKg).toFixed(1) : null

  const bmiColor = result ? result.bmi < 18.5 ? 'text-info' : result.bmi < 25 ? 'text-success' : result.bmi < 30 ? 'text-warning' : 'text-danger' : ''

  // Ông bà dùng màn "Sức khoẻ của tôi" chữ lớn (ràng buộc ii).
  if (user?.role === 'elder') return <Navigate to="/health" replace />

  // Thiết kế `08 · Sức khoẻ` → "BMI": hai cột — trái nhập & kết quả, phải xu hướng & lịch sử.
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <SubPageHeader
        backTo="/health"
        backLabel="Quay lại Sức khoẻ"
        icon="scale"
        title="Chỉ số cơ thể BMI"
        subtitle="Tính BMI và nhu cầu năng lượng mỗi ngày — chỉ để tham khảo, không phải chẩn đoán"
      />

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,352fr)_minmax(0,340fr)] lg:grid-cols-2 gap-5 items-start">
      <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>

      <Card padding="lg" className="bg-surface space-y-5 animate-scale-in" style={{ animationDelay: '100ms', opacity: 0 }}>
        {/* Ảnh đại diện + tuổi — cá nhân hoá chỉ số tính bên dưới */}
        <div className="flex items-center gap-4 pb-4 border-b border-border/60">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={avatarUploading}
            className="relative group flex-shrink-0 rounded-full disabled:opacity-70"
            aria-label="Đổi ảnh đại diện"
          >
            <Avatar src={user?.avatar_url} name={user?.name} size="xl" ring className="ring-4 ring-primary/10" />
            <span className="absolute inset-0 rounded-full bg-scrim/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold text-center leading-tight px-1">
              {avatarUploading ? 'Đang tải...' : <><Icon name="camera" size={12} className="inline -mt-0.5" /> Đổi ảnh</>}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => handleAvatarChange(e.target.files?.[0] ?? undefined)}
          />
          <div className="min-w-0">
            <p className="font-extrabold text-ink truncate">{user?.name ?? 'Bạn'}</p>
            <p className="text-xs font-semibold text-muted mt-0.5">Chỉ số dưới đây được tính riêng cho bạn</p>
          </div>
        </div>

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
          label="Ngày sinh *"
          type="date"
          max={today}
          value={birthDate ?? ''}
          onChange={e => handleBirthDateChange(e.target.value)}
          error={errors.birthDate}
          hint={age !== null ? `${age} tuổi` : undefined}
        />
        <div>
          <Select
            label="Giới tính *"
            value={gender}
            onChange={e => setGender(e.target.value as 'male' | 'female')}
            options={[{ value: '', label: 'Chọn giới tính' }, ...GENDERS_FOR_TDEE.map(g => ({ value: g.id, label: g.label }))]}
            error={errors.gender}
          />
          {!errors.gender && (
            <p className="text-xs font-medium text-muted ml-0.5 mt-1">Chỉ dùng để tính TDEE chính xác hơn, không lưu vào hồ sơ</p>
          )}
        </div>
        <Select
          label="Mức độ hoạt động thể chất"
          value={activity}
          onChange={e => setActivity(e.target.value)}
          options={ACTIVITY_LEVELS.map(a => ({ value: a.id, label: a.label }))}
        />

        {errors.form && <p className="text-sm font-semibold text-danger">{errors.form}</p>}
        <Button onClick={handleCalc} loading={loading} className="w-full md:w-auto lg:w-full mt-2">
          Tính toán ngay chỉ số cơ thể
        </Button>
      </Card>

      {result && (() => {
        const prevW = prevBmiRecord ? Number(prevBmiRecord.weight_kg) : null
        const prevBmi = prevBmiRecord ? Number(prevBmiRecord.bmi) : null
        const curW = parseFloat(weight)
        const wDelta = prevW !== null ? Math.round((curW - prevW) * 10) / 10 : null
        const bmiDelta = prevBmi !== null ? Math.round((result.bmi - prevBmi) * 10) / 10 : null
        // Cảnh báo thay đổi bất thường: >3 kg trong vòng 30 ngày
        const isAbnormal = prevBmiRecord && wDelta !== null && Math.abs(wDelta) >= 3 && (() => {
          const daysDiff = (new Date().getTime() - new Date(prevBmiRecord.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
          return daysDiff <= 30
        })()
        return (
          <Card padding="lg" className="bg-surface space-y-6 animate-slide-up">
            {/* Header: timestamp + delta */}
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-muted uppercase tracking-wider">Chỉ số BMI của bạn</p>
              {resultTime && (
                <p className="text-[11px] font-semibold text-muted">
                  {resultTime.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · {resultTime.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                </p>
              )}
            </div>

            <div className="text-center space-y-2">
              <p className="text-xs font-medium text-muted">
                BMI (chỉ số khối cơ thể) = cân nặng so với chiều cao, đánh giá bạn đang gầy, vừa hay thừa cân
              </p>
              <p className={`text-6xl font-black ${bmiColor} leading-none animate-number-pop`} style={{ animationDelay: '80ms' }}>
                {result.bmi.toFixed(1)}
              </p>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 px-3.5 py-1 rounded-full text-xs font-bold ${
                  result.bmi < 18.5 ? 'bg-info/10 text-info' : result.bmi < 25 ? 'bg-success/10 text-success' : result.bmi < 30 ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'
                }`}>
                  <Icon name="scale" size={12} /> {result.bmi_category}
                </span>
                {bmiDelta !== null && bmiDelta !== 0 && (
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${bmiDelta < 0 ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>
                    {bmiDelta > 0 ? 'Tăng' : 'Giảm'} {Math.abs(bmiDelta)} so với lần trước
                  </span>
                )}
              </div>
            </div>

            {/* Cân nặng delta */}
            {wDelta !== null && (
              <div className={`flex items-center justify-center gap-3 py-3 rounded-2xl ${
                wDelta === 0 ? 'bg-muted/5' : Math.abs(wDelta) >= 3 ? 'bg-warning-light/50' : 'bg-surface-2'
              }`}>
                <div className="text-center">
                  <p className="text-2xl font-black text-ink">{curW} kg</p>
                  <p className="text-xs font-semibold text-muted mt-0.5">Cân nặng hiện tại</p>
                </div>
                {wDelta !== 0 && (
                  <div className={`text-center px-3 border-l border-border/40`}>
                    <p className={`text-lg font-extrabold ${wDelta < 0 ? 'text-success' : 'text-warning'}`}>
                      {wDelta > 0 ? '+' : ''}{wDelta} kg
                    </p>
                    <p className="text-[11px] font-semibold text-muted">so với lần trước</p>
                  </div>
                )}
                {wDelta === 0 && (
                  <div className="text-center px-3 border-l border-border/40">
                    <p className="text-sm font-bold text-muted">Không thay đổi</p>
                    <p className="text-[11px] font-semibold text-muted">so với lần trước</p>
                  </div>
                )}
              </div>
            )}

            {/* Cảnh báo bất thường */}
            {isAbnormal && (
              <div className="flex items-start gap-2 bg-warning-light/60 border border-warning/30 rounded-2xl p-3">
                <Icon name="warning" size={16} className="text-warning flex-shrink-0 mt-0.5" />
                <p className="text-xs font-semibold text-warning leading-relaxed">
                  Cân nặng thay đổi {Math.abs(wDelta!)} kg trong thời gian ngắn. Gia đình nên chú ý và hỏi thăm sức khỏe thêm.
                </p>
              </div>
            )}

            {/* TDEE — giải thích dễ hiểu */}
            <div className="flex justify-around border-t border-border/60 pt-5">
              <div className="text-center animate-scale-in" style={{ opacity: 0 }}>
                <p className="text-3xl font-black text-gradient-primary leading-none animate-number-pop" style={{ animationDelay: '80ms' }}>
                  {result.tdee_kcal.toLocaleString()}
                </p>
                <p className="text-xs font-bold text-muted mt-2">Nhu cầu năng lượng mỗi ngày (kcal)</p>
                <p className="text-[11px] font-medium text-muted mt-0.5">Lượng calo cần để duy trì cân nặng hiện tại</p>
              </div>
            </div>

            <p className="text-sm font-medium text-success leading-relaxed text-center bg-success-light/50 rounded-2xl p-4 border border-success/20 italic animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
              "{result.friendly_message}"
            </p>

            {/* BMI scale */}
            <div className="space-y-2.5 pt-2 border-t border-border/60 animate-slide-up" style={{ animationDelay: '160ms', opacity: 0 }}>
              <p className="text-xs font-extrabold text-muted uppercase tracking-wider">Thang đo BMI tiêu chuẩn</p>
              <div className="flex rounded-full overflow-hidden h-3">
                <div className="flex-1 bg-info" title="Thiếu cân < 18.5" />
                <div className="flex-1 bg-success" title="Bình thường 18.5–25" />
                <div className="flex-1 bg-warning" title="Thừa cân 25–30" />
                <div className="flex-1 bg-danger" title="Béo phì > 30" />
              </div>
              <div className="flex justify-between text-xs font-bold text-muted uppercase tracking-wide">
                <span>Thiếu</span>
                <span>Bình thường</span>
                <span>Thừa cân</span>
                <span>Béo phì</span>
              </div>
            </div>

            {/* Disclaimer P0 #9 */}
            <p className="text-[11px] font-medium text-muted leading-relaxed border-t border-border/40 pt-3">
              * BMI là chỉ số tham khảo, không thay thế khám bác sĩ. Với người cao tuổi, cần xem thêm tình trạng sức khỏe thực tế và tư vấn chuyên môn.
            </p>

            {/* Trạng thái lưu tự động */}
            <div className="pt-1 border-t border-border/60">
              {saved ? (
                <p className="text-sm font-bold text-success bg-success-light rounded-2xl py-2.5 text-center animate-fade-in inline-flex items-center justify-center gap-1 w-full">
                  <Icon name="check" size={14} /> Đã lưu — cân nặng/chiều cao thay đổi, cập nhật hồ sơ
                </p>
              ) : (
                <p className="text-xs font-medium text-muted text-center py-2">
                  <Icon name="check" size={12} className="inline mr-1" /> Kết quả đã được lưu tự động
                </p>
              )}
            </div>
          </Card>
        )
      })()}

      </div>

      <div className="space-y-5 min-w-0">
      {bmiState === 'loading' && bmiHistory.length === 0 && (
        <div className="space-y-5" aria-busy="true"><Skeleton className="h-56 w-full !rounded-4xl" /><Skeleton className="h-40 w-full !rounded-4xl" /></div>
      )}
      {bmiState === 'error' && (
        <StateError title="Chưa tải được lịch sử đo" onRetry={() => { setBmiState('loading'); loadBmiHistory(); loadHistory() }} />
      )}
      {bmiState === 'ok' && bmiHistory.length === 0 && weightPoints.length < 2 && (
        <StateEmpty icon="scale" title="Chưa có lần đo nào" message="Nhập cân nặng, chiều cao rồi bấm Tính để xem chỉ số và theo dõi thay đổi theo thời gian." />
      )}

      {/* Xu hướng cân nặng + mục tiêu */}
      {weightPoints.length >= 2 && (
        <Card padding="lg" className="bg-surface space-y-4 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="chart-bar" size={16} /> Xu hướng cân nặng</p>
              <p className="text-xs font-bold text-muted mt-0.5">{weightPoints.length} lần ghi · {chartDays} ngày</p>
            </div>
            <div className="flex gap-1">
              {([30, 90, 180] as const).map(d => (
                <button key={d} onClick={() => setChartDays(d)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${chartDays === d ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-soft border-border hover:bg-warm-50'}`}>
                  {d}n
                </button>
              ))}
            </div>
          </div>

          {/* Mục tiêu cân nặng */}
          {editingGoal ? (
            <div className="flex items-center gap-2">
              <input
                type="number" min="30" max="200" step="0.5" placeholder="Mục tiêu (kg)"
                value={weightGoal}
                onChange={e => setWeightGoal(e.target.value)}
                className="flex-1 text-sm font-bold text-ink bg-warm-50 border border-border rounded-xl px-3 py-2 outline-none focus:border-primary"
                autoFocus
              />
              <button onClick={() => { try { if (weightGoal) localStorage.setItem('bmi_weight_goal', weightGoal); else localStorage.removeItem('bmi_weight_goal') } catch { /* private mode */ } setEditingGoal(false) }}
                className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold">Lưu</button>
              <button onClick={() => setEditingGoal(false)} className="px-3 py-2 rounded-xl bg-warm-100 text-ink-soft text-xs font-bold">Hủy</button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              {goalKg && currentKg ? (
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs font-bold text-muted mb-1.5">
                    <span>Mục tiêu: {goalKg} kg</span>
                    <span className={goalDelta! <= 0 ? 'text-success' : 'text-warning'}>
                      {goalDelta! <= 0 ? `Đã đạt mục tiêu (thấp hơn ${Math.abs(goalDelta!)} kg)` : `Cần giảm ${goalDelta} kg nữa`}
                    </span>
                  </div>
                  <div className="h-2 bg-warm-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${goalDelta! <= 0 ? 'bg-success' : 'bg-primary'}`}
                      style={{ width: `${Math.min(100, Math.max(5, goalDelta! <= 0 ? 100 : (1 - goalDelta! / (currentKg - goalKg + goalDelta!)) * 100))}%` }} />
                  </div>
                </div>
              ) : (
                <p className="text-xs font-medium text-muted">Chưa đặt mục tiêu cân nặng</p>
              )}
              <button onClick={() => setEditingGoal(true)} className="ml-3 text-xs font-bold text-primary hover:underline flex-shrink-0">
                {goalKg ? 'Sửa' : 'Đặt mục tiêu'}
              </button>
            </div>
          )}

          {weightDelta !== 0 && (
            <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold border ${weightDelta < 0 ? 'bg-success-light text-success border-success/20' : 'bg-warning-light text-warning border-warning/20'}`}>
              {weightDelta > 0 ? 'Tăng' : 'Giảm'} {Math.abs(weightDelta)} kg trong {chartDays} ngày
            </span>
          )}
          <LineChart data={weightPoints} />
          <div className="flex justify-between text-xs font-bold text-muted mt-1">
            <span>{weightPoints[0].label}</span>
            <span>{weightPoints[weightPoints.length - 1].label} · {weightPoints[weightPoints.length - 1].value}kg</span>
          </div>
        </Card>
      )}

      {/* Biểu đồ xu hướng BMI theo thời gian */}
      {bmiTrendPoints.length >= 2 && (
        <Card padding="lg" className="bg-surface space-y-3 animate-slide-up" style={{ animationDelay: '140ms', opacity: 0 }}>
          <div className="flex items-center justify-between">
            <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="scale" size={16} /> Xu hướng BMI</p>
            <div className="flex items-center gap-2">
              {(() => {
                const latest = bmiTrendPoints[bmiTrendPoints.length - 1].value
                return (
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${latest < 18.5 ? 'bg-info/10 text-info' : latest < 25 ? 'bg-success/10 text-success' : latest < 30 ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'}`}>
                    BMI {latest.toFixed(1)}
                  </span>
                )
              })()}
            </div>
          </div>
          <div className="flex gap-4 text-xs font-bold text-muted">
            <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-info" /> &lt;18.5 Thiếu</span>
            <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-success" /> 18.5–25 BT</span>
            <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-warning" /> 25–30 Thừa</span>
            <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-danger" /> &gt;30 Béo phì</span>
          </div>
          <LineChart data={bmiTrendPoints} />
          <div className="flex justify-between text-xs font-bold text-muted">
            <span>{bmiTrendPoints[0].label}</span>
            <span>{bmiTrendPoints[bmiTrendPoints.length - 1].label}</span>
          </div>
        </Card>
      )}

      {/* Lịch sử các lần tính BMI — hiển thị thay đổi theo thời gian */}
      {bmiHistory.length > 0 && (
        <Card padding="lg" className="bg-surface space-y-4 animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
          <div className="flex items-center justify-between">
            <p className="font-extrabold text-ink flex items-center gap-1.5">
              <Icon name="clock" size={16} /> Lịch sử tính BMI
            </p>
            <span className="text-xs font-bold text-muted">{bmiHistory.length} lần</span>
          </div>
          <div className="space-y-2">
            {bmiHistory.map((r, i) => {
              // MySQL DECIMAL → JS string: parse trước mọi phép so sánh/toFixed
              const bmi = Number(r.bmi), w = Number(r.weight_kg), h = Number(r.height_cm), tdee = Number(r.tdee_kcal)
              const prev = bmiHistory[i + 1]
              const prevW = prev ? Number(prev.weight_kg) : null
              const prevH = prev ? Number(prev.height_cm) : null
              const wChanged = prevW === null || Math.abs(w - prevW) >= 0.1
              const hChanged = prevH !== null && Math.abs(h - prevH) >= 0.1
              const bmiColor = bmi < 18.5 ? 'text-info' : bmi < 25 ? 'text-success' : bmi < 30 ? 'text-warning' : 'text-danger'
              const dt = new Date(r.recorded_at)
              const dateStr = dt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
              const timeStr = dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
              return (
                <div key={r.id} className={`flex items-center gap-3 py-3 border-b border-warm-100 last:border-0 animate-slide-up ${i === 0 ? 'bg-primary-light/20 -mx-2 px-2 rounded-2xl' : ''}`} style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-muted">{dateStr} {timeStr}</span>
                      {i === 0 && <span className="text-[10px] font-bold bg-primary text-white px-2 py-0.5 rounded-full">Mới nhất</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className={`font-extrabold text-sm ${wChanged ? 'text-ink' : 'text-muted'}`}>
                        {wChanged && prevW !== null && <span className={`text-[10px] mr-0.5 ${w < prevW ? 'text-success' : 'text-warning'}`}>{w < prevW ? 'Giảm' : 'Tăng'}</span>}
                        {w} kg
                      </span>
                      {hChanged && (
                        <span className="text-xs font-bold text-ink">{h} cm</span>
                      )}
                      <span className={`text-sm font-extrabold ${bmiColor}`}>BMI {bmi.toFixed(1)}</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        bmi < 18.5 ? 'bg-info/10 text-info' : bmi < 25 ? 'bg-success/10 text-success' : bmi < 30 ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'
                      }`}>{r.bmi_category}</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-bold text-muted">{tdee.toLocaleString()} kcal</p>
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}
      </div>
      </div>
    </div>
  )
}
