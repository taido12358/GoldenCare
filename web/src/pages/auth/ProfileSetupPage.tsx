import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Icon, type IconName } from '../../components/Icon'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { SetupStepper } from '../../components/SetupStepper'
import { AvatarUploader } from '../../components/AvatarUploader'
import { authService, type UserRole } from '../../services/authService'
import { useAuthStore } from '../../store/useAuthStore'
import { FONT_SIZES } from '../../config/constants'

type FontSize = keyof typeof FONT_SIZES

/** Xem trước cỡ chữ ngay khi chọn; App.tsx sẽ áp lại đúng giá trị đã lưu sau khi bấm Tiếp tục. */
function previewFontScale(size: FontSize) {
  if (size === 'normal') document.documentElement.removeAttribute('data-font-scale')
  else document.documentElement.setAttribute('data-font-scale', size)
}

const ROLES: { value: UserRole; label: string; hint: string; icon: IconName }[] = [
  { value: 'grandchild', label: 'Con cháu', hint: 'Đầy đủ tính năng', icon: 'user' },
  { value: 'parent', label: 'Phụ huynh', hint: 'Như con cháu', icon: 'users' },
  { value: 'elder', label: 'Ông bà', hint: 'Giao diện chữ to', icon: 'heart' },
]

const FONT_PREVIEW: Record<FontSize, string> = { normal: 'text-sm', large: 'text-base', 'x-large': 'text-lg' }

/**
 * Thiết kế `03 · Xác thực & Onboarding` → "Hoàn thiện hồ sơ" (Bước 1/3).
 * Đây là nơi DUY NHẤT ông bà đặt cỡ chữ — ông bà không có Tab Cài đặt (ràng buộc i).
 * Vai trò chỉ chọn được khi tài khoản chưa có vai trò (server cũng chặn đổi vai trò sau khi đã vào gia đình).
 */
export default function ProfileSetupPage() {
  const navigate = useNavigate()
  const { user, setUser } = useAuthStore()
  const canPickRole = !user?.role
  const [name, setName] = useState(user?.name ?? '')
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '')
  const [role, setRole] = useState<UserRole>(user?.role ?? 'grandchild')
  const [fontSize, setFontSize] = useState<FontSize>(user?.font_size ?? 'normal')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { previewFontScale(fontSize) }, [fontSize])

  const pickRole = (r: UserRole) => {
    setRole(r)
    // Ông bà mặc định chữ "Lớn".
    if (r === 'elder' && fontSize === 'normal') setFontSize('large')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Bạn cho mình biết tên nhé'); return }
    setLoading(true)
    try {
      const res = await authService.updateProfile({
        name: name.trim(),
        font_size: fontSize,
        ...(birthDate ? { birth_date: birthDate } : {}),
        ...(canPickRole ? { role } : {}),
      })
      setUser(res.data.data.user)
      const pendingCode = sessionStorage.getItem('pending_invite_code')
      if (pendingCode) {
        sessionStorage.removeItem('pending_invite_code')
        navigate(`/join-family?code=${pendingCode}`)
      } else {
        navigate('/create-family')
      }
    } catch {
      setError('Chưa lưu được, bạn thử lại nhé')
    } finally {
      setLoading(false)
    }
  }

  const choiceClass = (on: boolean) =>
    `flex flex-col items-center justify-center gap-1.5 rounded-3xl border-2 px-2 py-4 text-center transition-colors ${
      on ? 'border-primary bg-primary-light text-primary-dark' : 'border-border bg-surface text-ink hover:border-ink-soft/40'
    }`

  return (
    <AuthSplitLayout>
      <SetupStepper currentStep={1} />
      <h2 className="text-[22px] font-extrabold text-ink leading-tight animate-slide-down">Vài thông tin về bạn</h2>
      <p className="mt-2 text-sm text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>
        Tên và ảnh giúp người thân nhận ra bạn trong gia đình. Bạn có thể đổi lại bất cứ lúc nào.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
        <div className="flex items-center gap-4">
          <div className="flex-shrink-0"><AvatarUploader size={88} /></div>
          <div>
            <p className="text-base font-bold text-ink">Ảnh đại diện</p>
            <p className="mt-1 text-xs text-ink-soft leading-relaxed">JPG hoặc PNG. Bỏ qua cũng được — chúng tôi dùng chữ cái đầu của tên.</p>
          </div>
        </div>

        <Input
          label="Tên hiển thị"
          placeholder="Nguyễn Minh Anh"
          value={name}
          onChange={e => { setName(e.target.value); setError('') }}
          error={error}
          hint="Tên này hiện trong gia đình và trên cây gia phả."
          autoFocus
        />

        <Input
          label="Ngày sinh (không bắt buộc)"
          type="date"
          value={birthDate}
          max={new Date().toISOString().slice(0, 10)}
          onChange={e => setBirthDate(e.target.value)}
          hint="Dùng để nhắc sinh nhật. Nhập theo dương lịch."
        />

        {canPickRole && (
          <fieldset>
            <legend className="text-sm font-bold text-ink mb-2 ml-1">Bạn là ai trong nhà?</legend>
            <div className="grid grid-cols-3 gap-2" role="radiogroup">
              {ROLES.map((r, ri) => (
                <button key={r.value} type="button" role="radio" aria-checked={role === r.value} onClick={() => pickRole(r.value)} className={`${choiceClass(role === r.value)} animate-scale-in`} style={{ animationDelay: `${ri * 50}ms`, opacity: 0 }}>
                  <span className={`inline-flex h-7 w-10 items-center justify-center rounded-full ${role === r.value ? 'bg-primary text-on-primary' : 'bg-primary-light text-primary-dark'}`}>
                    <Icon name={r.icon} size={18} />
                  </span>
                  <span className="text-sm sm:text-base font-bold leading-tight">{r.label}</span>
                  <span className="text-[11px] sm:text-xs text-ink-soft leading-tight">{r.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="text-sm font-bold text-ink mb-2 ml-1">Cỡ chữ hiển thị</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {(Object.keys(FONT_SIZES) as FontSize[]).map((k, ki) => (
              <button key={k} type="button" role="radio" aria-checked={fontSize === k} onClick={() => setFontSize(k)} className={`${choiceClass(fontSize === k)} !rounded-2xl !py-3 animate-scale-in`} style={{ animationDelay: `${ki * 50}ms`, opacity: 0 }}>
                <span className={`font-extrabold ${FONT_PREVIEW[k]}`} aria-hidden>A</span>
                <span className="text-xs text-ink-soft">{FONT_SIZES[k].label}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <Button type="submit" size="lg" loading={loading} className="w-full">Tiếp tục</Button>
      </form>
    </AuthSplitLayout>
  )
}
