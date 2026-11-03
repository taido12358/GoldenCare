import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Logo } from '../../components/Logo'
import { authService } from '../../services/authService'
import { usePostLogin } from '../../hooks/usePostLogin'
import { APP_NAME } from '../../config/constants'
import axios from 'axios'

/**
 * Ông bà mở link/QR do con cháu tạo (…/pair#t=<token>) → vào thẳng ứng dụng, không cần email/mật khẩu.
 * - Token nằm ở URL fragment: không gửi lên server/nginx, không lọt vào Referer; đọc xong xoá khỏi thanh địa chỉ ngay.
 * - Phải CHẠM nút mới đổi link lấy phiên (link dùng 1 lần): chặn công cụ xem trước link / quét bảo mật
 *   của ứng dụng chat vô tình "ăn" mất link trước khi ông bà mở.
 * Đây là màn của ÔNG BÀ — ràng buộc (ii): chữ ≥ 24px, nút ≥ 64px, nền sáng, không trang trí.
 * (Khung "Ghép cặp ông bà" trong thiết kế là màn con cháu hiện mã QR = AddElderPage, làm ở cụm Cài đặt.)
 */
export default function PairPage() {
  const postLogin = usePostLogin()
  const tokenRef = useRef<string>('')
  const [hasToken, setHasToken] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const m = /(?:^#|&)t=([^&]+)/.exec(window.location.hash)
    // StrictMode (dev) chạy effect 2 lần: lần 2 hash đã bị xoá → giữ token đã đọc ở lần 1
    if (m) tokenRef.current = decodeURIComponent(m[1])
    setHasToken(!!tokenRef.current)
    // Xoá token khỏi thanh địa chỉ/lịch sử ngay lập tức
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const enter = async () => {
    if (loading || !tokenRef.current) return
    setLoading(true)
    setError('')
    try {
      const res = await authService.redeemPairing(tokenRef.current)
      tokenRef.current = ''
      await postLogin(res.data.data)
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      if (status === 401 || status === 403) {
        setError('Mã này đã dùng rồi hoặc đã hết hạn ạ. Bác nhờ con cháu tạo mã mới nhé.')
        tokenRef.current = ''
        setHasToken(false)
      } else {
        setError('Chưa có mạng hoặc máy chủ đang bận. Bác thử lại sau một lát nhé.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-bg p-5">
      <div className="w-full max-w-lg bg-surface rounded-4xl border border-border p-8 md:p-10 text-center space-y-6 animate-scale-in">
        <div className="flex justify-center animate-bounce-in" style={{ animationDelay: '100ms', opacity: 0 }}><Logo sizeClass="w-20 h-20" /></div>
        <h1 className="text-[32px] font-display font-extrabold text-ink leading-tight animate-slide-down" style={{ animationDelay: '150ms', opacity: 0 }}>Chào mừng bác đến với {APP_NAME}</h1>

        {hasToken ? (
          <>
            <p className="text-2xl text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '220ms', opacity: 0 }}>
              Con cháu đã chuẩn bị sẵn cho bác rồi ạ. Chạm nút bên dưới để vào.
            </p>
            {error && <p role="alert" className="text-2xl font-semibold text-danger bg-danger-light rounded-2xl px-4 py-3">{error}</p>}
            <Button onClick={enter} loading={loading} size="lg" className="w-full min-h-[72px] !text-2xl animate-slide-up hover:-translate-y-0.5 transition-all duration-200" style={{ animationDelay: '300ms', opacity: 0 }}>
              Vào {APP_NAME}
            </Button>
          </>
        ) : (
          <>
            <p className="text-2xl text-ink-soft leading-relaxed">
              {error || 'Đường dẫn này chưa đầy đủ. Bác nhờ con cháu gửi lại mã hoặc quét lại mã QR nhé.'}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
