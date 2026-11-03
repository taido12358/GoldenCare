import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'

// Thiết kế `03 · Xác thực & Onboarding` → "Xác minh Email": Đang xác minh / Đường dẫn đã hết hạn.
// Khi xác minh được, usePostLogin chuyển thẳng sang bước tiếp theo (hoàn thiện hồ sơ hoặc trang chủ).
export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const postLogin = usePostLogin()
  const [failed, setFailed] = useState(false)
  const ran = useRef(false) // token dùng 1 lần — chặn StrictMode gọi verify 2 lần

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    if (!token) { setFailed(true); return }
    authService.verifyEmailLink(token)
      .then(res => postLogin(res.data.data))
      .catch(() => setFailed(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <AuthSplitLayout>
      <div className="text-center flex flex-col items-center gap-3 animate-fade-in" aria-live="polite">
        {!failed ? (
          <>
            <span className="inline-flex h-14 w-20 items-center justify-center rounded-full bg-primary-light text-primary-dark animate-scale-in" style={{ opacity: 0 }}>
              <Icon name="clock" size={28} />
            </span>
            <h2 className="text-[22px] font-extrabold text-ink animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>Đang xác minh…</h2>
            <p className="text-sm text-ink-soft">Giữ nguyên trang này trong giây lát.</p>
          </>
        ) : (
          <>
            <span className="inline-flex h-14 w-20 items-center justify-center rounded-full bg-danger-light text-danger">
              <Icon name="warning" size={28} />
            </span>
            <h2 className="text-[22px] font-extrabold text-ink">Đường dẫn đã hết hạn</h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              Mã xác minh chỉ dùng được một lần và có hạn dùng. Gửi lại email mới để tiếp tục.
            </p>
            <Button variant="outline" size="lg" onClick={() => navigate('/login')} className="w-full mt-2">
              Gửi lại email
            </Button>
          </>
        )}
      </div>
    </AuthSplitLayout>
  )
}
