import { FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Logo } from '../../components/Logo'
import { adminService } from '../adminService'
import { hasValidAdminSession, useAdminAuth } from '../adminAuthStore'

/** Đăng nhập admin — bố cục màn Đăng ký của Figma: thẻ gradient cam bên trái, form bên phải, nút CTA đen. */
export default function AdminLoginPage() {
  const navigate = useNavigate()
  const login = useAdminAuth(s => s.login)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (hasValidAdminSession()) return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    try {
      const { data } = await adminService.login(email.trim(), password)
      login(data.data.access_token, data.data.admin.email, data.data.expires_in, data.data.admin.role)
      setPassword('')
      navigate('/', { replace: true })
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      const serverMsg = axios.isAxiosError(err) ? (err.response?.data as { error?: string } | undefined)?.error : undefined
      setError(
        status === 401 ? 'Email hoặc mật khẩu không đúng.'
          : status === 429 || status === 503 ? (serverMsg ?? 'Không thể đăng nhập lúc này. Vui lòng thử lại sau.')
          : 'Không kết nối được máy chủ. Vui lòng thử lại.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-surface p-4 gap-6">
      <div className="hidden md:flex md:w-[55%] rounded-[30px] bg-figma-auth relative overflow-hidden flex-shrink-0 animate-fade-in">
        <div className="relative z-10 flex flex-col justify-between p-10 lg:p-14 w-full">
          <div className="flex items-center gap-2.5 animate-slide-down" style={{ animationDelay: '100ms', opacity: 0 }}>
            <Logo sizeClass="w-10 h-10" rounded="rounded-xl" boxClass="bg-white/25 shadow-none" />
            <p className="font-semibold text-white text-lg tracking-tight">Golden Memories</p>
          </div>
          <div className="animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
            <p className="text-sm font-medium text-ink mb-3">Khu vực quản trị</p>
            <h1 className="text-3xl lg:text-[38px] leading-tight font-display font-extrabold text-ink tracking-[-0.04em]">
              Theo dõi và quản lý toàn hệ thống Golden Memories.
            </h1>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-2 md:p-10">
        <form onSubmit={submit} className="w-full max-w-[400px] space-y-6 animate-scale-in" style={{ animationDelay: '80ms', opacity: 0 }} noValidate>
          <div className="animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
            <h2 className="text-[34px] leading-tight font-display font-extrabold text-ink tracking-[-0.04em]">Đăng nhập quản trị</h2>
            <p className="text-sm text-ink-soft mt-3 leading-relaxed">
              Chỉ dành cho quản trị viên. Mọi lần đăng nhập đều được ghi lại.
            </p>
          </div>

          <div className="space-y-2 animate-slide-up" style={{ animationDelay: '140ms', opacity: 0 }}>
            <label htmlFor="admin-email" className="text-sm font-medium text-ink">Email</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full h-[54px] rounded-[16px] border border-border bg-surface px-4 text-sm font-medium text-ink focus:border-primary focus:ring-4 focus:ring-primary/10 transition-colors"
              required
            />
          </div>

          <div className="space-y-2 animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
            <label htmlFor="admin-password" className="text-sm font-medium text-ink">Mật khẩu</label>
            <div className="relative">
              <input
                id="admin-password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full h-[54px] rounded-[16px] border border-border bg-surface pl-4 pr-12 text-sm font-medium text-ink focus:border-primary focus:ring-4 focus:ring-primary/10 transition-colors"
                required
              />
              <button
                type="button"
                onClick={() => setShow(s => !s)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                <Icon name={show ? 'eye-slash' : 'eye'} size={20} />
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm font-semibold text-danger bg-danger-light rounded-[12px] px-4 py-3 animate-shake">{error}</p>
          )}

          <div className="animate-slide-up" style={{ animationDelay: '260ms', opacity: 0 }}>
          <Button type="submit" variant="dark" size="lg" className="w-full h-[54px] active:scale-[0.98] transition-transform" loading={loading} disabled={!email || !password}>
            Đăng nhập
          </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
