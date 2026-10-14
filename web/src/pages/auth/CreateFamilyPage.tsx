import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { SetupStepper } from '../../components/SetupStepper'
import { Icon } from '../../components/Icon'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { pathAfterFamilySetup } from '../../utils/welcome'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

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
      navigate(pathAfterFamilySetup(user))
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể tạo nhóm gia đình, vui lòng thử lại.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout
      eyebrow="Bắt đầu hành trình"
      headline="Xây tổ ấm số cho cả nhà cùng lưu giữ kỷ niệm."
    >
      <SetupStepper currentStep={3} />

      <h1 className="text-2xl font-extrabold text-ink tracking-tight mb-1">Không gian gia đình của bạn</h1>
      <p className="text-sm font-medium text-ink-soft mb-6">Nơi cả nhà cùng lưu ảnh, nhắc ngày giỗ và gửi yêu thương</p>

      {/* Context box */}
      <div className="flex items-start gap-3 bg-secondary-light border border-secondary/30 rounded-2xl px-4 py-3 mb-6">
        <Icon name="lock" size={16} className="text-secondary flex-shrink-0 mt-0.5" />
        <p className="text-xs font-medium text-secondary-dark leading-relaxed">
          <strong>Riêng tư hoàn toàn</strong> — chỉ những người được mời mới thấy ảnh, ngày giỗ và sức khoẻ người thân.
        </p>
      </div>

      {/* Lựa chọn 1 — tạo mới (ưu tiên) */}
      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-6 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-primary-light flex items-center justify-center flex-shrink-0">
            <Icon name="home" size={20} className="text-primary" />
          </div>
          <div>
            <p className="text-sm font-bold text-ink">Tôi tạo gia đình mới</p>
            <p className="text-xs font-medium text-muted">Bạn sẽ là Quản trị viên — có thể mời con cháu và thêm ông bà bằng mã riêng</p>
          </div>
        </div>
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Input
            label="Tên gia đình"
            placeholder="Gia đình Nguyễn"
            value={name}
            onChange={e => setName(e.target.value)}
            error={error}
            autoFocus
            hint="Ví dụ: Gia đình Nguyễn, Tổ ấm nhỏ họ Trần..."
          />
          <Button type="submit" size="lg" loading={loading} className="w-full">
            Tạo và bắt đầu →
          </Button>
        </form>
      </div>

      {/* Lựa chọn 2 — tham gia (thứ yếu) */}
      <button
        type="button"
        onClick={() => navigate('/join-family')}
        className="w-full flex items-center gap-3 bg-surface rounded-2xl border border-border/70 px-5 py-4 hover:border-primary/50 hover:bg-primary-light/20 transition-colors group text-left"
      >
        <div className="w-10 h-10 rounded-2xl bg-warm-100 flex items-center justify-center flex-shrink-0 group-hover:bg-primary-light transition-colors">
          <Icon name="link" size={18} className="text-ink-soft group-hover:text-primary transition-colors" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-ink">Tôi có mã mời sẵn</p>
          <p className="text-xs font-medium text-muted">Người thân đã tạo và gửi mã mời cho tôi</p>
        </div>
        <Icon name="arrow-right" size={16} className="text-ink-faint group-hover:text-primary transition-colors" />
      </button>
    </AuthSplitLayout>
  )
}
