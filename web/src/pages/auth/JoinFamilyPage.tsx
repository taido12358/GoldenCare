import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Icon } from '../../components/Icon'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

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
    } catch (err) {
      // Bug thật: trước đây luôn hiện "Mã mời không hợp lệ hoặc đã hết hạn" bất kể lý do thật —
      // server thật ra phân biệt rõ nhiều trường hợp (đã là thành viên rồi, gia đình đã đạt tối đa
      // thành viên theo gói, thử mã quá nhiều lần bị chặn tạm thời) nhưng đều bị ghi đè thành cùng
      // 1 thông điệp sai lệch, có trường hợp còn gây hiểu lầm ngược (vd bị chặn do thử quá nhiều
      // lần lại tưởng mã sai nên thử lại ngay, càng bị chặn lâu hơn).
      setError(getFriendlyErrorMessage(err, 'Mã mời không hợp lệ hoặc đã hết hạn'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout
      eyebrow="Bạn có thể dễ dàng"
      headline="Kết nối các thành viên trong gia đình ở bất kỳ đâu."
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-3xl bg-info-light flex items-center justify-center text-info mx-auto mb-5 shadow-lg shadow-info/5 animate-pulse-subtle">
          <Icon name="link" size={28} />
        </div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Tham gia gia đình</h1>
        <p className="text-sm font-semibold text-muted mt-2">Nhập mã mời được gửi từ người thân của bạn</p>
      </div>

      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-8">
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
    </AuthSplitLayout>
  )
}
