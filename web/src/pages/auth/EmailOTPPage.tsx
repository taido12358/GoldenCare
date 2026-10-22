import { useState, useRef, useEffect, KeyboardEvent, ChangeEvent, CompositionEvent } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'
import { LIMITS } from '../../config/constants'
import { getFriendlyErrorMessage, getRetryAfterSeconds } from '../../utils/errorMessage'

const OTP_LENGTH = LIMITS.otpLengthDigits

export default function EmailOTPPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const email = (location.state as { email?: string })?.email ?? ''
  const postLogin = usePostLogin()

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Thư vừa được gửi ở bước trước — đếm ngược ngay, tránh bấm "Gửi lại" dồn dập (thư trùng lặp
  // gửi liên tiếp làm Gmail xếp vào Spam).
  const [cooldown, setCooldown] = useState<number>(LIMITS.otpResendCooldownSec)
  const [isResending, setIsResending] = useState(false)
  const refs = useRef<(HTMLInputElement | null)[]>([])
  // VIE IME guard: onChange fires during composition (trước compositionEnd) nên không được
  // auto-submit lúc đó — dùng ref (không phải state) để tránh re-render thừa.
  const composingRef = useRef(false)

  useEffect(() => {
    if (!email) navigate('/login')
  }, [email, navigate])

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
    if (next.every(x => x)) verify(next.join(''))
  }

  const handleChange = (idx: number, e: ChangeEvent<HTMLInputElement>) => {
    // isComposing: true khi VIE/CJK IME đang soạn — bỏ qua, xử lý trong onCompositionEnd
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

  const verify = async (code: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await authService.verifyEmailOtp(email, code)
      await postLogin(res.data.data)
    } catch {
      setError('Mã không đúng hoặc đã hết hạn')
      setDigits(Array(OTP_LENGTH).fill(''))
      refs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    // isResending chặn bấm trùng — xem ghi chú tương tự ở OTPPage.tsx (bản SĐT).
    if (isResending || cooldown > 0) return
    setIsResending(true)
    setError('')
    try {
      await authService.requestEmailOtp(email)
      setCooldown(LIMITS.otpResendCooldownSec)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể gửi lại email. Vui lòng thử lại.'))
      // Xem ghi chú tương tự ở OTPPage.tsx (bản SĐT) — đặt cooldown thật khi bị 429.
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) setCooldown(retryAfter)
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthSplitLayout
      eyebrow="Kiểm tra hộp thư"
      headline="Mã xác thực đang chờ bạn trong email."
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-3xl bg-primary-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-primary/5 animate-pulse-subtle">
          ✉️
        </div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Kiểm tra email của bạn</h1>
        <p className="text-sm font-semibold text-muted mt-2">Mã xác thực đã được gửi đến</p>
        <p className="text-base font-bold text-ink mt-1 tracking-wider break-all">{email}</p>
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
              autoFocus={i === 0}
            />
          ))}
        </div>

        {error && <p className="text-sm font-semibold text-center text-danger mb-4 animate-shake">{error}</p>}
        {loading && <p className="text-sm font-medium text-center text-muted mb-4">Đang xác thực...</p>}

        <Button
          onClick={() => verify(digits.join(''))}
          loading={loading}
          disabled={digits.some(d => !d)}
          className="w-full"
        >
          Xác nhận đăng nhập
        </Button>

        <p className="text-xs text-center text-ink-faint font-medium mt-5 leading-relaxed">
          💡 Hoặc bấm thẳng vào <b>liên kết đăng nhập</b> trong email — không cần nhập mã.
        </p>

        <div className="mt-5 text-center">
          {cooldown > 0 ? (
            <p className="text-sm font-semibold text-muted">
              Gửi lại sau <span className="text-ink font-bold">{cooldown} giây</span>
            </p>
          ) : (
            <button
              onClick={resend}
              disabled={isResending}
              className="text-sm font-bold text-primary hover:text-primary-dark transition-colors underline underline-offset-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isResending ? 'Đang gửi lại...' : 'Gửi lại email'}
            </button>
          )}
        </div>

        <button
          onClick={() => navigate('/login')}
          className="mt-4 w-full text-sm font-semibold text-ink-soft hover:text-ink transition-colors text-center block"
        >
          ← Thay đổi email
        </button>
      </div>
    </AuthSplitLayout>
  )
}
