import { useState, useRef, useEffect, KeyboardEvent } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { authService } from '../../services/authService'
import { useAuthStore } from '../../store/useAuthStore'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { LIMITS } from '../../config/constants'

const OTP_LENGTH = LIMITS.otpLengthDigits

export default function OTPPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const phone = (location.state as { phone?: string })?.phone ?? ''
  const { login } = useAuthStore()
  const { setCurrentFamily } = useFamilyStore()

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (!phone) navigate('/login')
  }, [phone, navigate])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const handleChange = (idx: number, val: string) => {
    const d = val.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = d
    setDigits(next)
    if (d && idx < OTP_LENGTH - 1) refs.current[idx + 1]?.focus()
    if (next.every(x => x)) verifyOtp(next.join(''))
  }

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) refs.current[idx - 1]?.focus()
  }

  const verifyOtp = async (code: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await authService.verifyOtp(phone, code)
      const { user, access_token, refresh_token, is_new_user } = res.data.data
      login(user, access_token, refresh_token)
      if (is_new_user) { navigate('/profile-setup'); return }
      // Load gia đình
      try {
        const famRes = await familyService.getMyFamilies()
        const fams = famRes.data.data.families
        if (fams.length > 0) {
          setCurrentFamily(fams[0])
          navigate(user.role === 'elder' ? '/elder-home' : '/home')
        } else {
          navigate('/create-family')
        }
      } catch {
        navigate('/create-family')
      }
    } catch {
      setError('Mã OTP không đúng hoặc đã hết hạn')
      setDigits(Array(OTP_LENGTH).fill(''))
      refs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    setCooldown(LIMITS.otpResendCooldownSec)
    try { await authService.requestOtp(phone) } catch { setError('Không thể gửi lại OTP') }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-wood p-4 relative overflow-hidden">
      {/* Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-md animate-fade-in relative z-10">
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-3xl bg-primary-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-primary/5 animate-pulse-subtle">
            📱
          </div>
          <h1 className="text-3xl font-extrabold text-ink tracking-tight">Xác nhận mã OTP</h1>
          <p className="text-sm font-semibold text-muted mt-2">Mã xác thực đã được gửi đến số</p>
          <p className="text-base font-bold text-ink mt-1 tracking-wider">{phone}</p>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 md:p-10">
          <div className="flex gap-3.5 justify-center mb-6">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={el => { refs.current[i] = el }}
                type="text" inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={e => handleChange(i, e.target.value)}
                onKeyDown={e => handleKeyDown(i, e)}
                className={`w-12 h-14 text-center text-2xl font-bold border rounded-2xl transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm
                  ${d ? 'bg-primary-light border-primary text-primary' : 'border-border bg-white/70'} 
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
              <button onClick={resend} className="text-sm font-bold text-primary hover:text-primary-dark transition-colors underline underline-offset-4">
                Gửi lại mã OTP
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
      </div>
    </div>
  )
}
