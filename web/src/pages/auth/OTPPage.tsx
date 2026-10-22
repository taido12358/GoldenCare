import { useState, useRef, useEffect, KeyboardEvent, ChangeEvent, CompositionEvent } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'
import { LIMITS } from '../../config/constants'
import { getFriendlyErrorMessage, getRetryAfterSeconds } from '../../utils/errorMessage'

const OTP_LENGTH = LIMITS.otpLengthDigits

export default function OTPPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const phone = (location.state as { phone?: string })?.phone ?? ''
  const postLogin = usePostLogin()

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [isResending, setIsResending] = useState(false)
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const composingRef = useRef(false)

  useEffect(() => {
    if (!phone) navigate('/login')
  }, [phone, navigate])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const processDigit = (idx: number, val: string) => {
    const d = val.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = d
    setDigits(next)
    if (d && idx < OTP_LENGTH - 1) refs.current[idx + 1]?.focus()
    if (next.every(x => x)) verifyOtp(next.join(''))
  }

  const handleChange = (idx: number, e: ChangeEvent<HTMLInputElement>) => {
    if ((e.nativeEvent as InputEvent).isComposing || composingRef.current) return
    processDigit(idx, e.target.value)
  }

  const handleCompositionEnd = (idx: number, e: CompositionEvent<HTMLInputElement>) => {
    composingRef.current = false
    processDigit(idx, e.currentTarget.value)
  }

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) refs.current[idx - 1]?.focus()
  }

  const verifyOtp = async (code: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await authService.verifyOtp(phone, code)
      await postLogin(res.data.data)
    } catch {
      setError('Mã OTP không đúng hoặc đã hết hạn')
      setDigits(Array(OTP_LENGTH).fill(''))
      refs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    // isResending chặn bấm trùng trong lúc request đang bay — trước đây cooldown được
    // set NGAY LẬP TỨC trước khi gọi API nên vô tình chặn được double-click, nhưng khi
    // request lỗi, cooldown vẫn chạy hết dù KHÔNG có mã nào được gửi thật (người dùng
    // phải chờ oan), và lỗi luôn hiện chuỗi cứng thay vì thông điệp 429 thật từ server.
    if (isResending || cooldown > 0) return
    setIsResending(true)
    setError('')
    try {
      const res = await authService.requestOtp(phone)
      setCooldown(res.data.data.expires_in_seconds || LIMITS.otpResendCooldownSec)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể gửi lại OTP. Vui lòng thử lại.'))
      // Bị chặn rate-limit (429): đặt cooldown = số giây thật server còn chặn, tái dùng đúng UI
      // đếm ngược sẵn có — trước đây nút "Gửi lại mã" bấm lại được ngay dù vẫn còn bị chặn.
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthSplitLayout
      eyebrow="Gần xong rồi"
      headline="Chỉ một bước nữa để cùng gia đình lưu giữ từng khoảnh khắc."
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-3xl bg-primary-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-primary/5 animate-pulse-subtle">
          📱
        </div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Xác nhận mã OTP</h1>
        <p className="text-sm font-semibold text-muted mt-2">Mã xác thực đã được gửi đến số</p>
        <p className="text-base font-bold text-ink mt-1 tracking-wider">{phone}</p>
      </div>

      <div className="bg-surface rounded-3xl shadow-card border border-border/70 p-8">
        <div className="flex gap-3.5 justify-center mb-6">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={el => { refs.current[i] = el }}
              type="text" inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={e => handleChange(i, e)}
              onKeyDown={e => handleKeyDown(i, e)}
              onCompositionStart={() => { composingRef.current = true }}
              onCompositionEnd={e => handleCompositionEnd(i, e)}
              className={`w-12 h-14 text-center text-2xl font-bold border rounded-2xl transition-[border-color,box-shadow] duration-200 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm
                ${d ? 'bg-primary-light border-primary text-primary' : 'border-border bg-surface/70'}
                ${error ? 'border-danger focus:ring-danger/10 focus:border-danger' : ''}`}
            />
          ))}
        </div>

        {error && <p className="text-sm font-semibold text-center text-danger mb-4 animate-shake">{error}</p>}
        {loading && <p className="text-sm font-medium text-center text-muted mb-4">Đang xác thực...</p>}

        <Button
          onClick={() => verifyOtp(digits.join(''))}
          loading={loading}
          disabled={digits.some(d => !d)}
          className="w-full"
        >
          Xác nhận tài khoản
        </Button>

        <div className="mt-6 text-center">
          {cooldown > 0 ? (
            <p className="text-sm font-semibold text-muted">
              Gửi lại mã sau <span className="text-ink font-bold">{cooldown} giây</span>
            </p>
          ) : (
            <button
              onClick={resend}
              disabled={isResending}
              className="text-sm font-bold text-primary hover:text-primary-dark transition-colors underline underline-offset-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isResending ? 'Đang gửi lại...' : 'Gửi lại mã OTP'}
            </button>
          )}
        </div>

        <button
          onClick={() => navigate('/login')}
          className="mt-4 w-full text-sm font-semibold text-ink-soft hover:text-ink transition-colors text-center block"
        >
          ← Thay đổi số điện thoại
        </button>
      </div>
    </AuthSplitLayout>
  )
}
