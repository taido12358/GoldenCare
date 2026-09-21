import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from 'react-error-boundary'
// Font tự host (thay Google Fonts — bỏ phụ thuộc bên thứ ba render-blocking, đồng bộ CSP). Font của
// thiết kế Figma là Montserrat Alternates; chỉ nạp subset latin + vietnamese và đúng các độ đậm dùng.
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
import './styles/index.css'
import App from './App'
import { ErrorFallback } from './components/ErrorFallback'
import { installGlobalErrorHandlers, reportError } from './utils/errorReporting'
import { captureInstallPrompt } from './utils/pwaInstall'

installGlobalErrorHandlers()
captureInstallPrompt()

// Service worker (public/sw.js): cài được như ứng dụng + trang "chưa có mạng". Chỉ ở production — dev server
// (HMR) không cần và service worker làm khó gỡ lỗi. Web ADMIN có entry riêng (admin/main.tsx) nên KHÔNG đăng ký.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* không hỗ trợ/bị chặn: bỏ qua */ }) })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={ErrorFallback} onError={(e) => reportError(e, 'react-render')}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
