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

installGlobalErrorHandlers()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={ErrorFallback} onError={(e) => reportError(e, 'react-render')}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
