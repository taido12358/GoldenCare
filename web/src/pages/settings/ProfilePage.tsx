import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import type { UserRole } from '../../services/authService'
import { memoryService } from '../../services/memoryService'
import { resizePhotoForUpload } from '../../utils/imageResize'
import { putToPresignedUrl } from '../../services/uploadService'
import { calcAge } from '../../utils/age'
import { useNavigate } from 'react-router-dom'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { FONT_SIZES, ROLES } from '../../config/constants'

// Con cháu ↔ Bố mẹ đổi được bất cứ lúc nào (quyền như nhau); Ông bà thì không tự đổi được.
const CAREGIVER_ROLES: UserRole[] = ['grandchild', 'parent']

function ymdToday() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function ProfilePage() {
  const { user, setUser } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [name, setName] = useState(user?.name ?? '')
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '')
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'x-large'>(user?.font_size ?? 'normal')
  const [role, setRole] = useState<UserRole | null>(user?.role ?? null)
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Bug thật: setTimeout(() => setSaved(false), 2000) không hề dọn dẹp khi unmount — lưu hồ sơ rồi
  // rời trang trong vòng 2s khiến setSaved gọi trên component đã unmount, cùng lỗi rò rỉ timer vừa
  // sửa ở PhotoViewerScreen.tsx (mobile) và copyCode (FamilyGroupPage.tsx).
  useEffect(() => () => {
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
  }, [])

  const age = birthDate ? calcAge(birthDate) : null

  const handleSave = async () => {
    // Trước đây return im lặng khi tên rỗng — không có toast/thông báo nào, người dùng bấm "Lưu
    // thay đổi" không thấy phản hồi gì và không biết vì sao. `error` đã có sẵn UI hiển thị (dùng
    // cho lỗi server thật ở catch bên dưới), chỉ là nhánh này chưa set nó.
    if (!name.trim()) { setError('Vui lòng nhập họ và tên'); return }
    if (!user?.role || !role) return
    setError('')
    setLoading(true)
    try {
      const res = await authService.updateProfile({ name: name.trim(), role, font_size: fontSize, birth_date: birthDate || null })
      setUser(res.data.data.user)
      setSaved(true)
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
      savedTimerRef.current = setTimeout(() => setSaved(false), 2000)
    } catch (err) { setError(getFriendlyErrorMessage(err, 'Không thể lưu thông tin')) }
    finally { setLoading(false) }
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
    } catch (err) { setError(getFriendlyErrorMessage(err, 'Không thể cập nhật ảnh đại diện')) }
    finally { setAvatarUploading(false) }
  }

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="user" size={22} />}
        title="Hồ sơ cá nhân"
        subtitle="Cập nhật tên hiển thị và cỡ chữ phù hợp với bạn"
        backTo="/settings"
      />

      {user?.bmi && (
        <Card padding="lg" className="bg-surface">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-bold text-ink">Chỉ số sức khỏe</p>
            {user.bmi_updated_at && (
              <span className="text-xs text-ink-faint">
                Cập nhật {new Date(user.bmi_updated_at).toLocaleDateString('vi-VN')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-warm-50 rounded-2xl p-3 text-center border border-border/60">
              <p className="text-lg font-extrabold text-ink">{Number(user.weight_kg).toFixed(1)}</p>
              <p className="text-xs text-ink-soft mt-0.5">kg</p>
            </div>
            <div className="bg-warm-50 rounded-2xl p-3 text-center border border-border/60">
              <p className="text-lg font-extrabold text-ink">{Number(user.height_cm).toFixed(0)}</p>
              <p className="text-xs text-ink-soft mt-0.5">cm</p>
            </div>
            <div className="bg-warm-50 rounded-2xl p-3 text-center border border-border/60">
              <p className={`text-lg font-extrabold ${Number(user.bmi) < 18.5 ? 'text-warning' : Number(user.bmi) < 25 ? 'text-success' : Number(user.bmi) < 30 ? 'text-warning' : 'text-danger'}`}>
                {Number(user.bmi).toFixed(1)}
              </p>
              <p className="text-xs text-ink-soft mt-0.5">BMI</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${Number(user.bmi) < 18.5 ? 'bg-warning/10 text-warning' : Number(user.bmi) < 25 ? 'bg-success/10 text-success' : Number(user.bmi) < 30 ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'}`}>
                {user.bmi_category}
              </span>
              {user.gender && (
                <span className="text-xs text-ink-soft">{user.gender === 'male' ? '♂ Nam' : '♀ Nữ'}</span>
              )}
            </div>
            {user.tdee_kcal && (
              <span className="text-xs text-ink-soft">{Number(user.tdee_kcal).toLocaleString()} kcal/ngày</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('/health/bmi')}
            className="mt-3 w-full text-xs font-semibold text-primary text-center py-2 rounded-xl hover:bg-primary-light/40 transition-colors"
          >
            Cập nhật chỉ số →
          </button>
        </Card>
      )}

      <Card padding="lg" className="bg-surface space-y-5">
        <div className="flex flex-col items-center gap-3 pb-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={avatarUploading}
            className="relative group rounded-full disabled:opacity-70"
            aria-label="Đổi ảnh đại diện"
          >
            <Avatar src={user?.avatar_url} name={user?.name} size="xl" ring className="ring-4 ring-primary/10" />
            <span className="absolute inset-0 rounded-full bg-ink/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold text-center leading-tight px-1">
              {avatarUploading ? 'Đang tải...' : '📷 Đổi ảnh'}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => handleAvatarChange(e.target.files?.[0] ?? undefined)}
          />
          <p className="text-base font-extrabold text-ink">{user?.name}</p>
        </div>

        <Input label="Họ và tên" value={name} onChange={e => setName(e.target.value)} />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-semibold text-ink-soft block mb-1.5 ml-0.5">Số điện thoại</label>
            <p className="text-sm font-bold text-ink-soft bg-warm-50 rounded-2xl px-4 py-3 border border-border/60">{user?.phone ?? 'Chưa liên kết'}</p>
          </div>
          <div>
            <label className="text-sm font-semibold text-ink-soft block mb-1.5 ml-0.5">Vai trò</label>
            {role && CAREGIVER_ROLES.includes(role) ? (
              <div className="grid grid-cols-2 gap-1 bg-warm-50 rounded-2xl p-1 border border-border/60" role="radiogroup" aria-label="Vai trò">
                {CAREGIVER_ROLES.map(r => (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={role === r}
                    onClick={() => setRole(r)}
                    className={`py-2 rounded-xl text-sm font-bold transition-colors ${role === r ? 'bg-surface text-primary shadow-sm' : 'text-ink-soft hover:text-ink'}`}
                  >
                    {ROLES[r].label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm font-bold text-ink-soft bg-warm-50 rounded-2xl px-4 py-3 border border-border/60">{ROLES[role ?? 'grandchild'].icon} {ROLES[role ?? 'grandchild'].label}</p>
            )}
          </div>
        </div>

        <Input
          label="Ngày sinh"
          type="date"
          max={ymdToday()}
          value={birthDate ?? ''}
          onChange={e => setBirthDate(e.target.value)}
          hint={age !== null ? `${age} tuổi — dùng để tự tính tuổi cho trang BMI/TDEE` : 'Dùng để tự tính tuổi cho trang BMI/TDEE'}
        />

        <div>
          <label className="text-sm font-semibold text-ink-soft block mb-2 ml-0.5">Cỡ chữ hiển thị</label>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(FONT_SIZES).map(([k, v]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFontSize(k as 'normal' | 'large' | 'x-large')}
                className={`py-3 rounded-2xl border-2 font-bold transition-[transform,border-color,background-color,color,box-shadow] duration-200 active:scale-95
                  ${k === 'normal' ? 'text-sm' : k === 'large' ? 'text-base' : 'text-lg'}
                  ${fontSize === k
                    ? 'border-primary bg-primary-light/60 text-primary shadow-sm shadow-primary/5'
                    : 'border-border bg-surface hover:border-ink-faint/50 hover:bg-warm-50 text-ink-soft'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        {saved && (
          <p className="text-sm font-bold text-success bg-success-light rounded-2xl px-4 py-3 text-center animate-fade-in">
            ✓ Đã lưu thành công
          </p>
        )}

        <Button onClick={handleSave} loading={loading} size="lg" className="w-full">Lưu thay đổi</Button>
      </Card>
    </div>
  )
}
