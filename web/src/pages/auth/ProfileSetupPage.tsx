import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { authService } from '../../services/authService'
import { useAuthStore } from '../../store/useAuthStore'
import { ROLES } from '../../config/constants'

export default function ProfileSetupPage() {
  const navigate = useNavigate()
  const { setUser } = useAuthStore()
  const [name, setName] = useState('')
  const [role, setRole] = useState<'grandchild' | 'elder'>('grandchild')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Vui lòng nhập tên'); return }
    setLoading(true)
    try {
      const res = await authService.updateProfile({ name: name.trim(), role, font_size: role === 'elder' ? 'large' : 'normal' })
      setUser(res.data.data.user)
      navigate(role === 'elder' ? '/create-family' : '/create-family')
    } catch {
      setError('Không thể cập nhật hồ sơ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-success-light flex items-center justify-center text-3xl mx-auto mb-4">👤</div>
          <h1 className="text-2xl font-bold text-ink">Hoàn tất hồ sơ</h1>
          <p className="text-sm text-muted mt-1">Thông tin này giúp gia đình nhận ra bạn</p>
        </div>

        <div className="bg-surface rounded-2xl shadow-card border border-border p-6">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input label="Họ và tên" placeholder="Nguyễn Văn A" value={name} onChange={e => setName(e.target.value)} error={error} autoFocus />

            <div>
              <label className="text-sm font-medium text-ink block mb-2">Bạn là</label>
              <div className="grid grid-cols-2 gap-3">
                {(Object.values(ROLES) as typeof ROLES[keyof typeof ROLES][]).map(r => (
                  <button key={r.id} type="button" onClick={() => setRole(r.id as 'grandchild' | 'elder')}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${role === r.id ? 'border-primary bg-primary-light' : 'border-border bg-white hover:bg-bg'}`}>
                    <span className="text-3xl">{r.icon}</span>
                    <span className={`text-sm font-medium ${role === r.id ? 'text-primary' : 'text-ink'}`}>{r.label}</span>
                    <span className="text-xs text-center text-muted leading-tight">{r.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              Tiếp tục
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
