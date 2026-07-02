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
    <div className="min-h-screen flex items-center justify-center bg-wood p-4 relative overflow-hidden">
      {/* Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-md animate-fade-in relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-primary to-primary-mid flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-primary/20 animate-float-slow">
            🏡
          </div>
          <h1 className="font-display text-3xl font-bold text-ink tracking-tight">
            <span className="text-gradient-primary">{APP_NAME}</span>
          </h1>
          <p className="text-sm font-semibold text-muted mt-2 tracking-wide uppercase">{APP_TAGLINE}</p>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 md:p-10">
          <h2 className="text-2xl font-extrabold text-ink tracking-tight mb-2">Xin chào! 👋</h2>
          <p className="text-sm font-medium text-ink-soft mb-6">Nhập số điện thoại để kết nối cùng gia đình</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <Input
              label="Số điện thoại"
              type="tel"
              placeholder="0912 345 678"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              error={error}
              leftIcon={<span className="text-base font-semibold mr-1">🇻🇳</span>}
              autoFocus
            />
            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              Gửi mã xác thực OTP
            </Button>
          </form>

          <p className="text-xs text-center text-ink-faint font-medium mt-6 leading-relaxed">
            Bằng cách tiếp tục, bạn đồng ý với{' '}
            <a href="/privacy" className="text-primary hover:text-primary-dark font-semibold underline underline-offset-2">
              Chính sách bảo mật
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
