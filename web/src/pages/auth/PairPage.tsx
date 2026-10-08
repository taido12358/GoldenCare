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
 * Giao diện theo Rule/05: chữ lớn, 1 nút to, lời lẽ ấm áp, không trang trí.
 */
export default function PairPage() {
  const postLogin = usePostLogin()
  const tokenRef = useRef<string>('')
  const [hasToken, setHasToken] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const m = /(?:^#|&)t=([^&]+)/.exec(window.location.hash)
    tokenRef.current = m ? decodeURIComponent(m[1]) : ''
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
        setError('Mã này đã dùng rồi hoặc đã hết hạn ạ. Ông bà nhờ con cháu tạo mã mới nhé.')
        tokenRef.current = ''
        setHasToken(false)
      } else {
        setError('Chưa có mạng hoặc máy chủ đang bận. Ông bà thử lại sau một lát nhé.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-bg p-5">
      <div className="w-full max-w-md bg-surface rounded-3xl border border-border shadow-card p-8 text-center space-y-6">
        <div className="flex justify-center"><Logo sizeClass="w-20 h-20" /></div>
        <h1 className="text-3xl font-bold text-ink leading-snug">Chào mừng ông bà đến với {APP_NAME}</h1>

        {hasToken ? (
          <>
            <p className="text-xl text-ink-soft leading-relaxed">
              Con cháu đã chuẩn bị sẵn cho ông bà rồi ạ. Chạm nút bên dưới để vào.
            </p>
            {error && <p role="alert" className="text-lg font-semibold text-danger bg-danger-light rounded-2xl px-4 py-3">{error}</p>}
            <Button onClick={enter} loading={loading} size="lg" className="w-full min-h-[64px] text-xl">
              Vào {APP_NAME}
            </Button>
          </>
        ) : (
          <>
            <p className="text-xl text-ink-soft leading-relaxed">
              {error || 'Đường dẫn này chưa đầy đủ. Ông bà nhờ con cháu gửi lại mã hoặc quét lại mã QR nhé.'}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
