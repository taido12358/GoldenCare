import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { GoogleSignInButton } from '../../components/GoogleSignInButton'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'
import { getFriendlyErrorMessage, getRetryAfterSeconds } from '../../utils/errorMessage'

const hasGoogleAuth = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Method = 'phone' | 'email'

export default function LoginPage() {
  const navigate = useNavigate()
  const postLogin = usePostLogin()
  // Mặc định Email: đăng nhập SĐT (SMS OTP) chỉ hiện khi server bật (GET /auth/config) — bản production
  // chưa nối nhà cung cấp SMS, mã OTP sẽ không đến được người dùng.
  const [method, setMethod] = useState<Method>('email')
  const [smsEnabled, setSmsEnabled] = useState(false)
  useEffect(() => {
    let alive = true
    authService.getConfig()
      .then(res => { if (alive && res.data.data.sms_login_enabled) { setSmsEnabled(true); setMethod('phone') } })
      .catch(() => { /* lỗi mạng: giữ chế độ Email */ })
    return () => { alive = false }
  }, [])
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [googleError, setGoogleError] = useState('')
  const [error, setError] = useState('')
  // Đếm ngược khi bị chặn rate-limit (429) — trước đây chỉ hiện 1 dòng lỗi tĩnh, nút "Gửi mã"
  // vẫn bấm được ngay nên người dùng bấm lại liên tục vô ích trong lúc còn bị chặn (QA phản hồi).
  const [cooldown, setCooldown] = useState(0)
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cooldown > 0) return
    const cleaned = phone.replace(/\D/g, '')
    if (cleaned.length < 9 || cleaned.length > 11) { setError('Số điện thoại không hợp lệ'); return }
    setError('')
    setLoading(true)
    try {
      await authService.requestOtp(cleaned)
      navigate('/otp', { state: { phone: cleaned } })
    } catch (err) {
      // Đọc thông điệp thật từ server (vd 429 rate-limit) thay vì chuỗi cứng — trước đây
      // luôn hiện "Không thể gửi OTP..." kể cả khi lỗi là do gửi quá nhiều lần.
      setError(getFriendlyErrorMessage(err, 'Không thể gửi OTP. Vui lòng thử lại.'))
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setLoading(false)
    }
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cooldown > 0) return
    const cleaned = email.trim().toLowerCase()
    if (!EMAIL_RE.test(cleaned)) { setError('Email không hợp lệ'); return }
    setError('')
    setLoading(true)
    try {
      await authService.requestEmailOtp(cleaned)
      navigate('/email-otp', { state: { email: cleaned } })
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể gửi email. Vui lòng thử lại.'))
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleCredential = async (credential: string) => {
    setGoogleError('')
    setGoogleLoading(true)
    try {
      const res = await authService.loginWithGoogle(credential)
      await postLogin(res.data.data)
    } catch {
      setGoogleError('Không thể đăng nhập bằng Google. Vui lòng thử lại.')
    } finally {
      setGoogleLoading(false)
    }
  }

  // Đổi phương thức: SĐT và Email dùng 2 rate-limit riêng ở server, cooldown của bên này
  // không áp dụng cho bên kia.
  const switchMethod = (m: Method) => { setMethod(m); setError(''); setCooldown(0) }

  return (
    <AuthSplitLayout
      eyebrow="Bạn có thể dễ dàng"
      headline="Thiết lập các sự kiện thân mật của gia đình và lưu giữ kỷ niệm."
    >
      <h2 className="text-2xl font-extrabold text-ink tracking-tight mb-2">Xin chào! 👋</h2>
      <p className="text-sm font-medium text-ink-soft mb-6">
        {method === 'phone' ? 'Nhập số điện thoại để kết nối cùng gia đình' : 'Nhập email để nhận mã đăng nhập'}
      </p>

      {/* Toggle SĐT / Email — py-3.5 để vùng chạm đạt tối thiểu ~48px, dễ bấm hơn cho người lớn tuổi
          (đề xuất từ Gemini UI/UX review, xem logs/ai-agent). */}
      {smsEnabled && (
        <div className="flex gap-1 p-1 bg-warm-50 rounded-2xl mb-6 border border-border/60">
          <button
            type="button"
            onClick={() => switchMethod('phone')}
            className={`flex-1 py-3.5 rounded-xl text-sm font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] ${method === 'phone' ? 'bg-surface text-primary shadow-sm' : 'text-ink-faint hover:text-ink-soft'}`}
          >
            📱 Số điện thoại
          </button>
          <button
            type="button"
            onClick={() => switchMethod('email')}
            className={`flex-1 py-3.5 rounded-xl text-sm font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] ${method === 'email' ? 'bg-surface text-primary shadow-sm' : 'text-ink-faint hover:text-ink-soft'}`}
          >
            ✉️ Email
          </button>
        </div>
      )}

      {method === 'phone' ? (
        <form onSubmit={handlePhoneSubmit} className="flex flex-col gap-5">
          <Input
            label="Số điện thoại"
            type="tel"
            placeholder="0912 345 678"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            error={error}
            leftIcon={<span className="text-base font-semibold mr-1">🇻🇳</span>}
            autoFocus
            uiSize="lg"
          />
          <Button type="submit" size="lg" loading={loading} disabled={cooldown > 0} className="w-full mt-2">
            {cooldown > 0 ? `Thử lại sau ${cooldown} giây` : 'Gửi mã xác thực OTP'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleEmailSubmit} className="flex flex-col gap-5">
          <Input
            label="Email"
            type="email"
            placeholder="ban@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            error={error}
            leftIcon={<span className="text-base mr-1">✉️</span>}
            autoFocus
            uiSize="lg"
          />
          <p className="text-xs text-ink-soft -mt-2">Chưa có tài khoản? Nhập email — tài khoản sẽ được tạo tự động, không cần mật khẩu.</p>
          <Button type="submit" size="lg" loading={loading} disabled={cooldown > 0} className="w-full mt-2">
            {cooldown > 0 ? `Thử lại sau ${cooldown} giây` : 'Gửi mã qua email'}
          </Button>
        </form>
      )}

      {hasGoogleAuth && (
        <>
          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs font-bold text-ink-faint uppercase tracking-wider">hoặc</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <div className="relative">
            {googleLoading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface/70 rounded-full">
                <span className="text-xs font-bold text-ink-soft">Đang đăng nhập...</span>
              </div>
            )}
            <GoogleSignInButton onCredential={handleGoogleCredential} />
          </div>
          {googleError && <p className="text-xs font-medium text-danger text-center mt-3">{googleError}</p>}
        </>
      )}

      {/* text-sm thay vì text-xs — chữ 12px quá nhỏ để đọc rõ với người lớn tuổi (Gemini UI/UX review). */}
      <p className="text-sm text-center text-ink-faint font-medium mt-6 leading-relaxed">
        Bằng cách tiếp tục, bạn đồng ý với{' '}
        <a href="/privacy" className="text-primary hover:text-primary-dark font-semibold underline underline-offset-2">
          Chính sách bảo mật
        </a>{' '}và{' '}
        <a href="/terms" className="text-primary hover:text-primary-dark font-semibold underline underline-offset-2">
          Điều khoản sử dụng
        </a>
      </p>
    </AuthSplitLayout>
  )
}
