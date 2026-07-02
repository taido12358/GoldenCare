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
    <div className="min-h-screen flex items-center justify-center bg-wood p-4 relative overflow-hidden">
      {/* Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-md animate-fade-in relative z-10">
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-3xl bg-success-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-success/5 animate-pulse-subtle">
            👤
          </div>
          <h1 className="text-3xl font-extrabold text-ink tracking-tight">Thiết lập hồ sơ</h1>
          <p className="text-sm font-semibold text-muted mt-2">Thông tin này giúp các thành viên nhận ra bạn</p>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 md:p-10">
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
              <div className="grid grid-cols-2 gap-4">
                {(Object.values(ROLES) as typeof ROLES[keyof typeof ROLES][]).map(r => (
                  <button 
                    key={r.id} 
                    type="button" 
                    onClick={() => setRole(r.id as 'grandchild' | 'elder')}
                    className={`flex flex-col items-center gap-2 p-5 rounded-2xl border-2 transition-all duration-300 active:scale-95 text-center
                      ${role === r.id 
                        ? 'border-primary bg-primary-light/60 shadow-sm shadow-primary/5 text-primary' 
                        : 'border-border bg-white hover:border-ink-faint/50 hover:bg-warm-50 text-ink'}`}
                  >
                    <span className="text-4xl filter drop-shadow-sm mb-1">{r.icon}</span>
                    <span className="text-sm font-bold">{r.label}</span>
                    <span className="text-xs font-medium text-muted mt-1 leading-normal">{r.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              Hoàn tất & Tiếp tục
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
