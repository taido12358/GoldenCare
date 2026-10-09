import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { pathAfterFamilySetup } from '../../utils/welcome'
import { Icon } from '../../components/Icon'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

export default function JoinFamilyPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setCurrentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const [code, setCode] = useState(() => (searchParams.get('code') ?? '').toUpperCase())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const fromQR = !!searchParams.get('code')

  const joinWithCode = async (joinCode: string) => {
    if (!joinCode.trim()) { setError('Vui lòng nhập mã mời'); return }
    setLoading(true)
    try {
      const res = await familyService.join(joinCode.trim().toUpperCase())
      setCurrentFamily({ ...res.data.data.family, my_role: res.data.data.member_role as 'admin' | 'member' | 'elder' })
      navigate(pathAfterFamilySetup(user))
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Mã mời không hợp lệ hoặc đã hết hạn'))
    } finally {
      setLoading(false)
    }
  }

  // Auto-submit khi code đến từ QR scan (URL param)
  useEffect(() => {
    const qrCode = searchParams.get('code')
    if (qrCode && qrCode.length === 6) {
      void joinWithCode(qrCode.toUpperCase())
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    await joinWithCode(code)
  }

  return (
    <AuthSplitLayout
      eyebrow="Bạn có thể dễ dàng"
      headline="Kết nối các thành viên trong gia đình ở bất kỳ đâu."
    >
      <div className="text-center mb-8">
        <div className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-5 shadow-lg ${fromQR ? 'bg-primary-light text-primary shadow-primary/10' : 'bg-info-light text-info shadow-info/5'} animate-pulse-subtle`}>
          <Icon name={fromQR ? 'qr-code' : 'link'} size={28} />
        </div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Tham gia gia đình</h1>
        <p className="text-sm font-semibold text-muted mt-2">
          {fromQR ? 'Đang xử lý mã QR của bạn…' : 'Nhập mã mời được gửi từ người thân của bạn'}
        </p>
      </div>

      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-8">
        {fromQR && loading ? (
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-sm font-semibold text-ink-soft">Đang tham gia gia đình…</p>
          </div>
        ) : (
          <form onSubmit={handleJoin} className="flex flex-col gap-5">
            <Input
              label="Mã mời gia đình"
              placeholder="ABC123"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              error={error}
              autoFocus={!fromQR}
              hint="Mã gồm 6 ký tự viết liền, không phân biệt hoa thường"
            />
            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              Tham gia ngay
            </Button>
          </form>
        )}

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
