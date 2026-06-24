import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'

export default function CreateFamilyPage() {
  const navigate = useNavigate()
  const { setCurrentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Vui lòng nhập tên gia đình'); return }
    setLoading(true)
    try {
      const res = await familyService.create(name.trim())
      const fam = res.data.data.family
      setCurrentFamily({ ...fam, my_role: 'admin' })
      navigate(user?.role === 'elder' ? '/elder-home' : '/home')
    } catch {
      setError('Không thể tạo nhóm gia đình')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-secondary-light flex items-center justify-center text-3xl mx-auto mb-4">🏡</div>
          <h1 className="text-2xl font-bold text-ink">Tạo nhóm gia đình</h1>
          <p className="text-sm text-muted mt-1">Bắt đầu hành trình lưu giữ kỷ niệm</p>
        </div>

        <div className="bg-surface rounded-2xl shadow-card border border-border p-6">
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <Input label="Tên gia đình" placeholder="Gia đình Nguyễn" value={name} onChange={e => setName(e.target.value)} error={error} autoFocus
              hint="Ví dụ: Gia đình Nguyễn, Nhà họ Trần..." />
            <Button type="submit" size="lg" loading={loading} className="w-full">Tạo gia đình</Button>
          </form>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center"><span className="bg-surface px-3 text-xs text-muted">hoặc</span></div>
          </div>

          <Button variant="outline" size="lg" className="w-full" onClick={() => navigate('/join-family')}>
            Tham gia nhóm bằng mã mời
          </Button>
        </div>
      </div>
    </div>
  )
}
