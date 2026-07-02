import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'
import { APP_NAME } from '../../config/constants'

export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const postLogin = usePostLogin()
  const [error, setError] = useState('')
  const ran = useRef(false) // token dùng 1 lần — chặn StrictMode gọi verify 2 lần

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    if (!token) { setError('Liên kết không hợp lệ.'); return }
    authService.verifyEmailLink(token)
      .then(res => postLogin(res.data.data))
      .catch(() => setError('Liên kết đã hết hạn hoặc đã được dùng. Vui lòng đăng nhập lại.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-wood p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float-slow -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-float-slow -z-10" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-md animate-fade-in relative z-10">
        <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-lg border border-white/20 p-8 md:p-10 text-center">
          {!error ? (
            <>
              <div className="w-20 h-20 rounded-3xl bg-primary-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg shadow-primary/5 animate-pulse-subtle">
                ✉️
              </div>
              <h1 className="text-2xl font-extrabold text-ink tracking-tight">Đang đăng nhập vào {APP_NAME}…</h1>
              <p className="text-sm font-medium text-ink-soft mt-2">Vui lòng chờ trong giây lát.</p>
            </>
          ) : (
            <>
              <div className="w-20 h-20 rounded-3xl bg-danger-light flex items-center justify-center text-4xl mx-auto mb-5 shadow-lg">
                ⚠️
              </div>
              <h1 className="text-2xl font-extrabold text-ink tracking-tight">Không thể đăng nhập</h1>
              <p className="text-sm font-medium text-ink-soft mt-2 mb-6">{error}</p>
              <Button onClick={() => navigate('/login')} size="lg" className="w-full">
                Về trang đăng nhập
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
