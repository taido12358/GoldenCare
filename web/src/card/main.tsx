import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from 'react-error-boundary'
// Font tự host (khớp CSP `font-src 'self'`) — cùng bộ với web chính.
import '@fontsource/montserrat-alternates/latin-400.css'
import '@fontsource/montserrat-alternates/latin-500.css'
import '@fontsource/montserrat-alternates/latin-600.css'
import '@fontsource/montserrat-alternates/latin-700.css'
import '@fontsource/montserrat-alternates/latin-800.css'
import '@fontsource/montserrat-alternates/vietnamese-400.css'
import '@fontsource/montserrat-alternates/vietnamese-500.css'
import '@fontsource/montserrat-alternates/vietnamese-600.css'
import '@fontsource/montserrat-alternates/vietnamese-700.css'
import '@fontsource/montserrat-alternates/vietnamese-800.css'
import '../styles/index.css'
// Thiệp QR giữ nguyên giao diện cũ (hợp đồng: "đẹp, GIỮ NGUYÊN") — ghim lại màu/font/bo góc trước redesign.
import './legacy-tokens.css'
import CardApp from './CardApp'
import { CardErrorFallback } from './CardErrorFallback'

// Trang thiệp là entry riêng (card.html), phục vụ ở guiyeuthuong.goldenmemories.vn: KHÔNG đăng ký service worker
// và không nạp code web chính, để người nhận thiệp (thường mở bằng 4G) tải ít nhất có thể.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={CardErrorFallback}>
      <CardApp />
    </ErrorBoundary>
  </StrictMode>,
)
