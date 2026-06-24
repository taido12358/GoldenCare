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
    <div className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary-light flex items-center justify-center text-3xl mx-auto mb-4">📱</div>
          <h1 className="text-2xl font-bold text-ink">Xác nhận OTP</h1>
          <p className="text-sm text-muted mt-1">Mã đã gửi đến <span className="font-medium text-ink">{phone}</span></p>
        </div>

        <div className="bg-surface rounded-2xl shadow-card border border-border p-6">
          <div className="flex gap-2 justify-center mb-5">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={el => { refs.current[i] = el }}
                type="text" inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={e => handleChange(i, e.target.value)}
                onKeyDown={e => handleKeyDown(i, e)}
                className={`w-11 h-12 text-center text-xl font-bold border rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary ${d ? 'bg-primary-light border-primary text-primary' : 'border-border bg-white'} ${error ? 'border-danger' : ''}`}
              />
            ))}
          </div>

          {error && <p className="text-sm text-center text-danger mb-3">{error}</p>}

          {loading && <p className="text-sm text-center text-muted mb-3">Đang xác nhận...</p>}

          <Button onClick={() => verifyOtp(digits.join(''))} loading={loading} disabled={digits.some(d => !d)} className="w-full">
            Xác nhận
          </Button>

          <div className="mt-4 text-center">
            {cooldown > 0 ? (
              <p className="text-sm text-muted">Gửi lại sau {cooldown}s</p>
            ) : (
              <button onClick={resend} className="text-sm text-primary hover:underline">Gửi lại OTP</button>
            )}
          </div>

          <button onClick={() => navigate('/login')} className="mt-3 w-full text-sm text-muted hover:text-ink text-center">
            Đổi số điện thoại
          </button>
        </div>
      </div>
    </div>
  )
}
