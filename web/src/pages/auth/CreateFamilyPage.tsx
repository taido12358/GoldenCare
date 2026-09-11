import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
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
    <AuthSplitLayout
      eyebrow="Bắt đầu hành trình"
      headline="Xây tổ ấm số cho cả nhà cùng lưu giữ kỷ niệm."
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-3xl bg-secondary-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-secondary/5 animate-pulse-subtle">
          🏡
        </div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Tạo nhóm gia đình</h1>
        <p className="text-sm font-semibold text-muted mt-2">Bắt đầu hành trình lưu giữ những kỷ niệm quý giá</p>
      </div>

      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-8">
        <form onSubmit={handleCreate} className="flex flex-col gap-5">
          <Input
            label="Tên gia đình của bạn"
            placeholder="Gia đình Nguyễn"
            value={name}
            onChange={e => setName(e.target.value)}
            error={error}
            autoFocus
            hint="Ví dụ: Gia đình Nguyễn, Tổ ấm nhỏ họ Trần..."
          />
          <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
            Tạo gia đình mới
          </Button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border/80" /></div>
          <div className="relative flex justify-center"><span className="bg-surface px-4 text-xs font-bold text-muted uppercase tracking-wider">Hoặc</span></div>
        </div>

        <Button variant="outline" size="lg" className="w-full" onClick={() => navigate('/join-family')}>
          Tham gia bằng mã mời có sẵn
        </Button>
      </div>
    </AuthSplitLayout>
  )
}
