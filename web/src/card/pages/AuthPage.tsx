import { FormEvent, useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../legacy/Button'
import { Input } from '../legacy/Input'
import { getFriendlyErrorMessage, getRetryAfterSeconds } from '../../utils/errorMessage'
import { cardApi, session } from '../api'
import { CardShell } from '../CardShell'
import { GoogleButton } from '../GoogleButton'
import { useSession } from '../session'

const OTP_LENGTH = 6
const RESEND_SECONDS = 60

export default function AuthPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, refresh } = useSession()
  const from = (location.state as { from?: string } | null)?.from || '/tao-thiep'

  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])


  if (user) return <Navigate to={from} replace />

  const done = async (tokens: { access_token: string; refresh_token?: string }) => {
    session.save(tokens.access_token, tokens.refresh_token)
    await refresh()
    navigate(from, { replace: true })
  }

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault()
    const value = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(value)) { setError('Email chưa hợp lệ.'); return }
    setBusy(true); setError('')
    try {
      await cardApi.requestEmailOtp(value)
      setStep('otp'); setCooldown(RESEND_SECONDS)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không gửi được mã. Vui lòng thử lại.'))
      const wait = getRetryAfterSeconds(err)
      if (wait) setCooldown(wait)
    } finally { setBusy(false) }
  }

  const verify = async (code: string) => {
    if (code.length !== OTP_LENGTH || busy) return
    setBusy(true); setError('')
    try {
      await done(await cardApi.verifyEmailOtp(email.trim(), code))
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Mã chưa đúng hoặc đã hết hạn.'))
      setOtp('')
      setBusy(false)
    }
  }

  const onGoogle = async (credential: string) => {
    setBusy(true); setError('')
    try {
      await done(await cardApi.googleLogin(credential))
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Đăng nhập Google chưa thành công.'))
      setBusy(false)
    }
  }

  return (
    <CardShell>
      <div className="mt-4 rounded-3xl border border-border bg-white p-6 shadow-[0_18px_40px_-20px_rgba(226,92,49,.35)] animate-scale-in" style={{ opacity: 0 }}>
        <h1 className="text-xl font-extrabold text-ink">{step === 'email' ? 'Đăng nhập để tạo thiệp' : 'Nhập mã xác nhận'}</h1>
        {step === 'email' ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              { icon: '✉️', text: 'Chỉ cần email' },
              { icon: '⚡', text: 'Tạo nhanh 30s' },
              { icon: '🎁', text: 'Miễn phí dùng thử' },
              { icon: '🔓', text: 'Không cần đăng nhập khi nhận thiệp' },
            ].map(item => (
              <div key={item.text} className="flex items-start gap-2 rounded-xl bg-warm-50 px-3 py-2.5">
                <span className="text-base leading-none mt-0.5">{item.icon}</span>
                <span className="text-xs font-semibold text-ink-soft leading-snug">{item.text}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
            <>Mã gồm 6 số đã được gửi tới <strong className="text-ink">{email.trim()}</strong>. Kiểm tra cả mục Spam nếu chưa thấy.</>
          </p>
        )}

        {step === 'email' ? (
          <form onSubmit={sendCode} className="mt-5 flex flex-col gap-3">
            <Input
              type="email" inputMode="email" autoComplete="email" placeholder="ten@email.com" uiSize="lg"
              value={email} onChange={e => setEmail(e.target.value)} error={error || undefined} autoFocus
            />
            <Button type="submit" size="lg" loading={busy} className="w-full">Gửi mã xác nhận</Button>
            <div className="my-1 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
              <span className="h-px flex-1 bg-border" />hoặc<span className="h-px flex-1 bg-border" />
            </div>
            <GoogleButton onCredential={onGoogle} />
          </form>
        ) : (
          <div className="mt-5 flex flex-col gap-3">
            <Input
              type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={OTP_LENGTH}
              placeholder="••••••" uiSize="lg" autoFocus className="text-center text-2xl tracking-[.5em]"
              value={otp} error={error || undefined}
              onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH); setOtp(v); if (v.length === OTP_LENGTH) void verify(v) }}
            />
            <Button size="lg" loading={busy} disabled={otp.length !== OTP_LENGTH} onClick={() => verify(otp)} className="w-full">Xác nhận</Button>
            <div className="flex items-center justify-between text-xs font-semibold">
              <button type="button" className="text-ink-soft hover:text-primary" onClick={() => { setStep('email'); setOtp(''); setError('') }}>← Đổi email</button>
              <button type="button" disabled={cooldown > 0 || busy} onClick={() => sendCode()} className="text-primary disabled:text-ink-faint">
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
              </button>
            </div>
          </div>
        )}
      </div>
    </CardShell>
  )
}
