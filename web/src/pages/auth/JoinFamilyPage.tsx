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
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-info-light flex items-center justify-center text-3xl mx-auto mb-4">🔗</div>
          <h1 className="text-2xl font-bold text-ink">Tham gia gia đình</h1>
          <p className="text-sm text-muted mt-1">Nhập mã mời từ trưởng nhóm</p>
        </div>
        <div className="bg-surface rounded-2xl shadow-card border border-border p-6">
          <form onSubmit={handleJoin} className="flex flex-col gap-4">
            <Input label="Mã mời" placeholder="ABC123" value={code} onChange={e => setCode(e.target.value.toUpperCase())} error={error} autoFocus
              hint="Mã gồm 6 ký tự, không phân biệt hoa thường" />
            <Button type="submit" size="lg" loading={loading} className="w-full">Tham gia</Button>
          </form>
          <button onClick={() => navigate('/create-family')} className="mt-4 w-full text-sm text-muted hover:text-ink text-center">
            Tạo nhóm mới thay thế
          </button>
        </div>
      </div>
    </div>
  )
}
