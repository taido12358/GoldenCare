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

/** "0912345678" → "0912 345 678" để dễ đọc. */
function formatPhone(p: string) {
  return p.replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
}

// Thiết kế `03 · Xác thực & Onboarding` → "OTP số điện thoại".
export default function OTPPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { phone?: string; expiresIn?: number } | null
  const phone = state?.phone ?? ''
  const postLogin = usePostLogin()

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isResending, setIsResending] = useState(false)
  const [expiresLeft, setExpiresLeft] = useCountdown(state?.expiresIn ?? 0)
  const [cooldown, setCooldown] = useCountdown(LIMITS.otpResendCooldownSec)

  useEffect(() => {
    if (!phone) navigate('/login')
  }, [phone, navigate])

  const verifyOtp = async (code: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await authService.verifyOtp(phone, code)
      await postLogin(res.data.data)
    } catch {
      setError('Mã không đúng hoặc đã hết hạn. Bạn kiểm tra lại tin nhắn nhé.')
      setDigits(Array(OTP_LENGTH).fill(''))
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    // isResending chặn bấm trùng trong lúc request đang bay; khi lỗi 429 đặt cooldown đúng số giây
    // server còn chặn (không bắt người dùng chờ oan khi chưa có mã nào được gửi).
    if (isResending || cooldown > 0) return
    setIsResending(true)
    setError('')
    try {
      const res = await authService.requestOtp(phone)
      setExpiresLeft(res.data.data.expires_in_seconds)
      setCooldown(LIMITS.otpResendCooldownSec)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể gửi lại mã. Vui lòng thử lại.'))
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthSplitLayout>
      <button onClick={() => navigate('/login')} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink mb-5">
        <Icon name="arrow-left" size={18} /> Đổi số điện thoại
      </button>
      <h2 className="text-[22px] font-extrabold text-ink leading-tight animate-slide-down">Nhập mã gồm 6 số</h2>
      <p className="mt-2 text-sm text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>
        Chúng tôi vừa nhắn mã tới <strong className="text-ink">{formatPhone(phone)}</strong>.
        {state?.expiresIn ? ` Mã có hiệu lực trong ${Math.round(state.expiresIn / 60)} phút.` : ''}
      </p>

      <div className="mt-6 space-y-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
        <OtpCells label="Mã OTP" value={digits} onChange={d => { setDigits(d); setError('') }} onComplete={verifyOtp} error={!!error} disabled={loading} autoFocus />
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        {expiresLeft > 0 && (
          <p className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Icon name="clock" size={16} /> Mã hết hạn sau {formatMmSs(expiresLeft)}
          </p>
        )}
        <Button onClick={() => verifyOtp(digits.join(''))} loading={loading} disabled={digits.some(d => !d)} size="lg" className="w-full">
          Xác nhận
        </Button>
        <Button variant="ghost" onClick={resend} disabled={isResending || cooldown > 0} className="w-full">
          {isResending ? 'Đang gửi lại…' : cooldown > 0 ? `Gửi lại mã sau ${formatMmSs(cooldown)}` : 'Gửi lại mã'}
        </Button>
        <p className="text-xs font-semibold text-ink-soft text-center">
          Không nhận được tin nhắn? Kiểm tra sóng hoặc thử đăng nhập bằng email.
        </p>
      </div>
    </AuthSplitLayout>
  )
}
