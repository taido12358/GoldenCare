import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { GoogleSignInButton } from '../../components/GoogleSignInButton'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { Icon } from '../../components/Icon'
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
      const res = await authService.requestOtp(cleaned)
      navigate('/otp', { state: { phone: cleaned, expiresIn: res.data.data.expires_in_seconds } })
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
      const res = await authService.requestEmailOtp(cleaned)
      navigate('/email-otp', { state: { email: cleaned, expiresIn: res.data.data.expires_in_seconds } })
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể gửi email. Vui lòng thử lại.'))
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleCredential = async (credential: string) => {
    if (cooldown > 0) return
    setGoogleError('')
    setGoogleLoading(true)
    try {
      const res = await authService.loginWithGoogle(credential)
      await postLogin(res.data.data)
    } catch (err) {
      setGoogleError(getFriendlyErrorMessage(err, 'Không thể đăng nhập bằng Google. Vui lòng thử lại.'))
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setGoogleLoading(false)
    }
  }

  // Đổi phương thức: SĐT và Email dùng 2 rate-limit riêng ở server, cooldown của bên này
  // không áp dụng cho bên kia.
  const switchMethod = (m: Method) => { setMethod(m); setError(''); setCooldown(0) }

  const tabClass = (on: boolean) =>
    `flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-full text-sm font-bold transition-colors ${on ? 'bg-surface text-primary-dark shadow-sm' : 'text-ink-soft hover:text-ink'}`

  // Thiết kế `03 · Xác thực & Onboarding` → "Đăng nhập" (Default + "Lỗi & giới hạn gửi lại").
  return (
    <AuthSplitLayout showSocial>
      <h2 className="text-[22px] font-extrabold text-ink leading-tight animate-slide-down">Đăng nhập hoặc tạo tài khoản</h2>
      <p className="mt-2 text-sm text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>
        {smsEnabled ? 'Nhập email hoặc số điện thoại, chúng tôi gửi mã gồm 6 số.' : 'Nhập email, chúng tôi gửi mã gồm 6 số.'} Không cần đặt mật khẩu.
      </p>

      {/* Tab Email / Số điện thoại — chỉ khi server bật đăng nhập SMS (production đang tắt). */}
      {smsEnabled && (
        <div role="tablist" className="mt-5 flex gap-1 p-1 rounded-full bg-primary-light">
          <button type="button" role="tab" aria-selected={method === 'email'} onClick={() => switchMethod('email')} className={tabClass(method === 'email')}>
            <Icon name="envelope" size={18} /> Email
          </button>
          <button type="button" role="tab" aria-selected={method === 'phone'} onClick={() => switchMethod('phone')} className={tabClass(method === 'phone')}>
            <Icon name="phone" size={18} /> Số điện thoại
          </button>
        </div>
      )}

      {method === 'phone' ? (
        <form onSubmit={handlePhoneSubmit} className="mt-5 flex flex-col gap-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
          <Input
            label="Số điện thoại của bạn"
            type="tel"
            placeholder="0912 345 678"
            value={phone}
            onChange={e => { setPhone(e.target.value); setError('') }}
            error={error || undefined}
            hint="Chúng tôi chỉ dùng số này để nhắn mã đăng nhập."
            autoFocus
            uiSize="lg"
          />
          <Button type="submit" size="lg" loading={loading} disabled={cooldown > 0} className="w-full">Gửi mã đăng nhập</Button>
        </form>
      ) : (
        <form onSubmit={handleEmailSubmit} className="mt-5 flex flex-col gap-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
          <Input
            label="Email của bạn"
            type="email"
            placeholder="ban@example.com"
            value={email}
            onChange={e => { setEmail(e.target.value); setError('') }}
            error={error || undefined}
            hint="Chúng tôi chỉ dùng email này để gửi mã đăng nhập. Chưa có tài khoản thì sẽ tự tạo."
            autoFocus
            uiSize="lg"
          />
          <Button type="submit" size="lg" loading={loading} disabled={cooldown > 0} className="w-full">Gửi mã đăng nhập</Button>
        </form>
      )}

      {cooldown > 0 && (
        <p role="alert" className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-danger bg-danger-light px-4 py-3 text-sm font-bold text-danger">
          <Icon name="warning" size={20} className="flex-shrink-0" /> Bạn thử lại sau {cooldown} giây nữa
        </p>
      )}

      {hasGoogleAuth && (
        <>
          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs font-bold text-ink-soft uppercase tracking-wider">hoặc</span>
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

      {/* Ông bà không tự đăng nhập bằng email — con cháu tạo tài khoản và đưa mã QR (trang /pair). */}
      <div className="mt-5 flex gap-3 rounded-2xl bg-primary-light px-4 py-4">
        <Icon name="qr-code" size={24} className="text-primary-dark flex-shrink-0" />
        <div>
          <p className="text-sm font-bold text-primary-dark">Ông bà đăng nhập ở đây?</p>
          <p className="mt-1 text-sm text-ink">Không cần nhớ mật khẩu — nhờ con cháu mở mục Gia đình và đưa mã QR để quét.</p>
        </div>
      </div>

      {cooldown <= 0 && (
        <p className="mt-5 text-xs font-semibold text-center text-ink-soft leading-relaxed">
          Tiếp tục nghĩa là bạn đồng ý với{' '}
          <Link to="/terms" className="underline underline-offset-2 hover:text-primary-dark">Điều khoản sử dụng</Link> và{' '}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-primary-dark">Chính sách bảo mật</Link>.
        </p>
      )}
    </AuthSplitLayout>
  )
}
