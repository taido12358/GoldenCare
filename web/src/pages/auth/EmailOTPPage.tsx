import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { OtpCells } from '../../components/OtpCells'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'
import { useCountdown, formatMmSs } from '../../hooks/useCountdown'
import { LIMITS } from '../../config/constants'
import { getFriendlyErrorMessage, getRetryAfterSeconds } from '../../utils/errorMessage'

const OTP_LENGTH = LIMITS.otpLengthDigits

// Thiết kế `03 · Xác thực & Onboarding` → "OTP Email".
export default function EmailOTPPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { email?: string; expiresIn?: number } | null
  const email = state?.email ?? ''
  const postLogin = usePostLogin()

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isResending, setIsResending] = useState(false)
  const [expiresLeft, setExpiresLeft] = useCountdown(state?.expiresIn ?? 0)
  // Thư vừa được gửi ở bước trước — đếm ngược ngay, tránh bấm "Gửi lại" dồn dập (thư trùng lặp gửi
  // liên tiếp làm Gmail xếp vào Spam).
  const [cooldown, setCooldown] = useCountdown(LIMITS.otpResendCooldownSec)

  useEffect(() => {
    if (!email) navigate('/login')
  }, [email, navigate])

  const verify = async (code: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await authService.verifyEmailOtp(email, code)
      await postLogin(res.data.data)
    } catch {
      setError('Mã không đúng hoặc đã hết hạn. Bạn kiểm tra lại email nhé.')
      setDigits(Array(OTP_LENGTH).fill(''))
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    // Xem ghi chú ở OTPPage.tsx — chặn bấm trùng, đặt cooldown thật khi bị 429.
    if (isResending || cooldown > 0) return
    setIsResending(true)
    setError('')
    try {
      const res = await authService.requestEmailOtp(email)
      setExpiresLeft(res.data.data.expires_in_seconds)
      setCooldown(LIMITS.otpResendCooldownSec)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể gửi lại email. Vui lòng thử lại.'))
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthSplitLayout>
      <button onClick={() => navigate('/login')} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink mb-5">
        <Icon name="arrow-left" size={18} /> Đổi email
      </button>
      <h2 className="text-[22px] font-extrabold text-ink leading-tight animate-slide-down">Kiểm tra hộp thư của bạn</h2>
      <p className="mt-2 text-sm text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>
        Chúng tôi vừa gửi mã 6 số tới <strong className="text-ink break-all">{email}</strong>. Bạn cũng có thể bấm thẳng đường dẫn trong email.
      </p>

      <div className="mt-6 space-y-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
        <OtpCells label="Mã đăng nhập" value={digits} onChange={d => { setDigits(d); setError('') }} onComplete={verify} error={!!error} disabled={loading} autoFocus />
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        {expiresLeft > 0 && (
          <p className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Icon name="clock" size={16} /> Mã hết hạn sau {formatMmSs(expiresLeft)}
          </p>
        )}
        <Button onClick={() => verify(digits.join(''))} loading={loading} disabled={digits.some(d => !d)} size="lg" className="w-full">
          Xác nhận
        </Button>
        <Button variant="ghost" onClick={resend} disabled={isResending || cooldown > 0} className="w-full">
          {isResending ? 'Đang gửi lại…' : cooldown > 0 ? `Gửi lại mã sau ${formatMmSs(cooldown)}` : 'Gửi lại mã'}
        </Button>
        <p className="flex items-start gap-2 rounded-2xl bg-info-light px-4 py-3 text-xs font-semibold text-info-dark">
          <Icon name="info" size={18} className="flex-shrink-0" />
          Không thấy email? Kiểm tra mục Quảng cáo hoặc Spam, rồi chuyển thư vào Hộp thư chính để lần sau nhận ngay.
        </p>
      </div>
    </AuthSplitLayout>
  )
}
