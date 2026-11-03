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

  // Thiết kế `03 · Xác thực & Onboarding` → "Tạo gia đình" (Bước 2/3).
  return (
    <AuthSplitLayout>
      <SetupStepper currentStep={2} />
      <h2 className="text-[22px] font-extrabold text-ink leading-tight animate-slide-down">Đặt tên cho gia đình</h2>
      <p className="mt-2 text-sm text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>Tên này hiện ở đầu trang chủ và trong lời mời bạn gửi cho người thân.</p>

      <form onSubmit={handleCreate} className="mt-6 flex flex-col gap-5 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
        <Input
          label="Tên gia đình"
          placeholder="Gia đình họ Nguyễn"
          value={name}
          onChange={e => { setName(e.target.value); setError('') }}
          error={error}
          autoFocus
          hint="Ví dụ: Nhà ông bà Tâm, Gia đình họ Trần."
        />

        <div className="rounded-3xl bg-primary-light px-5 py-5 space-y-3 animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
          <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary-dark">Sau khi tạo, bạn nhận được</p>
          <ul className="space-y-2.5 text-sm text-ink">
            <li className="flex items-center gap-3 animate-slide-right" style={{ animationDelay: '250ms', opacity: 0 }}><Icon name="copy" size={20} className="text-primary-dark flex-shrink-0" /> Mã mời 6 ký tự để con cháu tự tham gia</li>
            <li className="flex items-center gap-3 animate-slide-right" style={{ animationDelay: '310ms', opacity: 0 }}><Icon name="qr-code" size={20} className="text-primary-dark flex-shrink-0" /> Mã QR ghép cặp riêng cho ông bà</li>
            <li className="flex items-center gap-3 animate-slide-right" style={{ animationDelay: '370ms', opacity: 0 }}><Icon name="shield" size={20} className="text-primary-dark flex-shrink-0" /> Quyền quản trị: mời, đổi vai trò, gỡ thành viên</li>
          </ul>
        </div>

        <Button type="submit" size="lg" loading={loading} className="w-full">Tạo gia đình</Button>
        <Button type="button" variant="ghost" onClick={() => navigate('/join-family')} className="w-full">
          Tôi đã có mã mời — tham gia gia đình có sẵn
        </Button>
      </form>
    </AuthSplitLayout>
  )
}
