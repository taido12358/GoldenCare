import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { authService } from '../../services/authService'
import { APP_NAME, APP_TAGLINE } from '../../config/constants'

export default function LoginPage() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = phone.replace(/\D/g, '')
    if (cleaned.length < 9 || cleaned.length > 11) { setError('Số điện thoại không hợp lệ'); return }
    setError('')
    setLoading(true)
    try {
      await authService.requestOtp(cleaned)
      navigate('/otp', { state: { phone: cleaned } })
    } catch {
      setError('Không thể gửi OTP. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center text-3xl mx-auto mb-4 shadow-md">🌿</div>
          <h1 className="text-2xl font-bold text-ink">{APP_NAME}</h1>
          <p className="text-sm text-muted mt-1">{APP_TAGLINE}</p>
        </div>

        <div className="bg-surface rounded-2xl shadow-card border border-border p-6">
          <h2 className="text-lg font-semibold text-ink mb-1">Đăng nhập</h2>
          <p className="text-sm text-muted mb-5">Nhập số điện thoại để nhận mã OTP</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="Số điện thoại"
              type="tel"
              placeholder="0912 345 678"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              error={error}
              leftIcon={<span className="text-sm">🇻🇳</span>}
              autoFocus
            />
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Gửi mã OTP
            </Button>
          </form>

          <p className="text-xs text-center text-muted mt-4">
            Bằng cách tiếp tục, bạn đồng ý với{' '}
            <a href="/privacy" className="text-primary hover:underline">Chính sách bảo mật</a>
          </p>
        </div>
      </div>
    </div>
  )
}
