import { useEffect, useMemo, useRef, useState } from 'react'
import { healthService, BMIResult, HealthRecord } from '../../services/healthService'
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
import { PageHeader } from '../../components/PageHeader'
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
  const [gender, setGender] = useState<'male' | 'female' | ''>('')
  const [result, setResult] = useState<BMIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [history, setHistory] = useState<HealthRecord[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const age = birthDate ? calcAge(birthDate) : null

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
      setResult(res.data.data)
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

  const bmiColor = result ? result.bmi < 18.5 ? 'text-info' : result.bmi < 25 ? 'text-success' : result.bmi < 30 ? 'text-warning' : 'text-danger' : ''

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="scale" size={22} />}
        title="Tính chỉ số BMI & TDEE"
        subtitle="Đánh giá cân nặng cơ thể và tính lượng năng lượng tiêu thụ hàng ngày"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-surface space-y-5">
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
            <span className="absolute inset-0 rounded-full bg-ink/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold text-center leading-tight px-1">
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
        <Button onClick={handleCalc} loading={loading} className="w-full mt-2">
          Tính toán ngay chỉ số cơ thể
        </Button>
      </Card>

      {result && (
        <Card padding="lg" className="bg-surface space-y-6 animate-slide-up">
          <div className="text-center space-y-2">
            <p className="text-xs font-bold text-muted uppercase tracking-wider">Chỉ số BMI của bạn</p>
            {/* Giải thích thuật ngữ "BMI" ngay tại chỗ — QA phản hồi hiện số "25.2" không kèm
                giải thích khiến người lớn tuổi không hiểu ý nghĩa con số. */}
            <p className="text-xs font-medium text-muted -mt-1">
              BMI (chỉ số khối cơ thể) = cân nặng so với chiều cao, giúp đánh giá bạn đang gầy, vừa hay thừa cân
            </p>
            <p className={`text-6xl font-black ${bmiColor} leading-none`}>
              {result.bmi.toFixed(1)}
            </p>
            <span className={`inline-flex items-center gap-1 px-3.5 py-1 rounded-full text-xs font-bold ${
              result.bmi < 18.5 ? 'bg-info/10 text-info' : result.bmi < 25 ? 'bg-success/10 text-success' : result.bmi < 30 ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'
            }`}>
              <Icon name="scale" size={12} /> {result.bmi_category}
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
            <div className="flex justify-between text-xs font-bold text-muted uppercase tracking-wide">
              <span>Thiếu</span>
              <span>Bình thường</span>
              <span>Thừa cân</span>
              <span>Béo phì</span>
            </div>
          </div>

          {/* Lưu cân nặng vào hồ sơ để theo dõi xu hướng */}
          <div className="pt-2 border-t border-border/60 space-y-2">
            {saved && <p className="text-sm font-bold text-success bg-success-light rounded-2xl py-2.5 text-center animate-fade-in inline-flex items-center justify-center gap-1 w-full"><Icon name="check" size={14} /> Đã lưu cân nặng hôm nay</p>}
            <Button variant="outline" onClick={handleSaveWeight} loading={saving} className="w-full">
              <Icon name="check" size={14} /> Lưu cân nặng hôm nay vào hồ sơ
            </Button>
          </div>
        </Card>
      )}

      {/* Lịch sử cân nặng */}
      {weightPoints.length >= 2 && (
        <Card padding="lg" className="bg-surface">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="chart-bar" size={16} /> Xu hướng cân nặng</p>
              <p className="text-xs font-bold text-muted mt-0.5">{weightPoints.length} lần ghi · 90 ngày</p>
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
            <span>{weightPoints[weightPoints.length - 1].label} · {weightPoints[weightPoints.length - 1].value}kg</span>
          </div>
        </Card>
      )}
    </div>
  )
}
