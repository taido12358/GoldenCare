import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { SetupStepper } from '../../components/SetupStepper'
import { AvatarUploader } from '../../components/AvatarUploader'
import { authService } from '../../services/authService'
import { useAuthStore } from '../../store/useAuthStore'
import { FONT_SIZES } from '../../config/constants'

type FontSize = 'normal' | 'large' | 'x-large' | 'xx-large'

/** Xem trước cỡ chữ ngay khi chọn; App.tsx sẽ áp lại đúng giá trị đã lưu sau khi bấm Tiếp tục. */
function previewFontScale(size: FontSize) {
  if (size === 'normal') document.documentElement.removeAttribute('data-font-scale')
  else document.documentElement.setAttribute('data-font-scale', size)
}

export default function ProfileSetupPage() {
  const navigate = useNavigate()
  const { user, setUser } = useAuthStore()
  const [name, setName] = useState(user?.name ?? '')
  const [fontSize, setFontSize] = useState<FontSize>(user?.font_size ?? 'normal')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { previewFontScale(fontSize) }, [fontSize])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Bạn cho mình biết tên nhé'); return }
    setLoading(true)
    try {
      // Người tự đăng ký luôn là thành viên thường; người lớn tuổi được thêm qua mã QR (thêm người thân).
      // Chỉ đặt vai trò khi tài khoản chưa có, để không đổi vai trò của người đã có.
      const res = await authService.updateProfile({
        name: name.trim(),
        font_size: fontSize,
        ...(user?.role ? {} : { role: 'grandchild' as const }),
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

  return (
    <AuthSplitLayout
      eyebrow="Một chút về bạn"
      headline="Để người thân dễ dàng nhận ra bạn trong gia đình."
    >
      <SetupStepper currentStep={2} />

      <h1 className="text-2xl font-extrabold text-ink tracking-tight mb-1">Bạn tên là gì?</h1>
      <p className="text-sm font-medium text-ink-soft mb-7">Cả nhà sẽ thấy tên và ảnh này. Ảnh có thể thêm sau.</p>

      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-2">
            <AvatarUploader size={112} />
            <p className="text-xs font-medium text-muted">
              {user?.avatar_url ? 'Bấm vào ảnh để đổi' : 'Bấm vào đây để thêm ảnh đại diện (không bắt buộc)'}
            </p>
          </div>

          <Input
            label="Họ và tên"
            placeholder="Nguyễn Văn A"
            value={name}
            onChange={e => { setName(e.target.value); setError('') }}
            error={error}
            autoFocus
          />

          <div>
            <label className="text-sm font-bold text-ink-soft block mb-2 ml-0.5">Cỡ chữ dễ đọc với bạn</label>
            <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Cỡ chữ">
              {(Object.entries(FONT_SIZES) as [FontSize, typeof FONT_SIZES[FontSize]][]).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={fontSize === k}
                  onClick={() => setFontSize(k)}
                  className={`py-3 rounded-2xl border-2 font-bold transition-[transform,border-color,background-color,color,box-shadow] duration-200 active:scale-95
                    ${k === 'normal' ? 'text-sm' : k === 'large' ? 'text-base' : k === 'x-large' ? 'text-lg' : 'text-xl'}
                    ${fontSize === k
                      ? 'border-primary bg-primary-light/60 text-primary shadow-sm shadow-primary/5'
                      : 'border-border bg-surface hover:border-ink-faint/50 hover:bg-warm-50 text-ink-soft'}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
            Tiếp tục →
          </Button>
        </form>
      </div>
    </AuthSplitLayout>
  )
}
