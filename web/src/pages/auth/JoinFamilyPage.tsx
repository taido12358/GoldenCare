import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'

export default function JoinFamilyPage() {
  const navigate = useNavigate()
  const { setCurrentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) { setError('Vui lòng nhập mã mời'); return }
    setLoading(true)
    try {
      const res = await familyService.join(code.trim().toUpperCase())
      setCurrentFamily({ ...res.data.data.family, my_role: res.data.data.member_role as 'admin' | 'member' | 'elder' })
      navigate(user?.role === 'elder' ? '/elder-home' : '/home')
    } catch {
      setError('Mã mời không hợp lệ hoặc đã hết hạn')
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
          <div className="w-20 h-20 rounded-3xl bg-info-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-info/5 animate-pulse-subtle">
            🔗
          </div>
          <h1 className="text-3xl font-extrabold text-ink tracking-tight">Tham gia gia đình</h1>
          <p className="text-sm font-semibold text-muted mt-2">Nhập mã mời được gửi từ người thân của bạn</p>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 md:p-10">
          <form onSubmit={handleJoin} className="flex flex-col gap-5">
            <Input 
              label="Mã mời gia đình" 
              placeholder="ABC123" 
              value={code} 
              onChange={e => setCode(e.target.value.toUpperCase())} 
              error={error} 
              autoFocus
              hint="Mã gồm 6 ký tự viết liền, không phân biệt hoa thường" 
            />
            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              Tham gia ngay
            </Button>
          </form>

          <button 
            onClick={() => navigate('/create-family')} 
            className="mt-6 w-full text-sm font-bold text-ink-soft hover:text-ink transition-colors text-center block underline underline-offset-4"
          >
            Tạo nhóm gia đình mới của bạn
          </button>
        </div>
      </div>
    </div>
  )
}
