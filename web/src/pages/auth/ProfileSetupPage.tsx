import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { SetupStepper } from '../../components/SetupStepper'
import { authService } from '../../services/authService'
import type { UserRole } from '../../services/authService'
import { useAuthStore } from '../../store/useAuthStore'
import { ROLES } from '../../config/constants'

// Mô tả theo việc người dùng sẽ làm, không theo thế hệ — bố mẹ vừa là con của ông bà vừa là bố mẹ
// của cháu, trước đây không biết chọn "Con cháu" hay "Ông bà".
const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  grandchild: 'Tôi thiết lập app, quan tâm ông bà, cha mẹ từ xa',
  parent: 'Tôi chăm lo cho bố mẹ mình và giữ kết nối với con cháu',
  elder: 'Tôi muốn giao diện đơn giản, xem ảnh và nhận lời chúc',
}

export default function ProfileSetupPage() {
  const navigate = useNavigate()
  const { setUser } = useAuthStore()
  const [name, setName] = useState('')
  const [role, setRole] = useState<UserRole>('grandchild')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Vui lòng nhập tên'); return }
    setLoading(true)
    try {
      const font_size = role === 'grandchild' ? 'normal' : 'large'
      const res = await authService.updateProfile({ name: name.trim(), role, font_size })
      setUser(res.data.data.user)
      navigate('/create-family')
    } catch {
      setError('Không thể cập nhật hồ sơ')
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

      <h1 className="text-2xl font-extrabold text-ink tracking-tight mb-1">Bạn là ai trong gia đình?</h1>
      <p className="text-sm font-medium text-ink-soft mb-7">Thông tin này giúp chúng tôi hiển thị đúng giao diện cho bạn</p>

      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <Input
            label="Họ và tên của bạn"
            placeholder="Nguyễn Văn A"
            value={name}
            onChange={e => setName(e.target.value)}
            error={error}
            autoFocus
          />

          <div>
            <label className="text-sm font-bold text-ink-soft block mb-3 ml-0.5">Vai trò trong gia đình</label>
            <div className="flex flex-col gap-3" role="radiogroup" aria-label="Vai trò trong gia đình">
              {(Object.values(ROLES) as typeof ROLES[keyof typeof ROLES][]).map(r => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={role === r.id}
                  onClick={() => setRole(r.id)}
                  className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-[transform,border-color,background-color,box-shadow,color] duration-300 active:scale-98 text-left
                    ${role === r.id
                      ? 'border-primary bg-primary-light/60 shadow-sm shadow-primary/5 text-primary'
                      : 'border-border bg-surface hover:border-ink-faint/50 hover:bg-warm-50 text-ink'}`}
                >
                  <span className="text-4xl filter drop-shadow-sm flex-shrink-0">{r.icon}</span>
                  <span className="flex flex-col">
                    <span className="text-base font-bold">{r.label}</span>
                    <span className="text-sm font-medium text-muted leading-normal">{ROLE_DESCRIPTIONS[r.id]}</span>
                  </span>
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
