import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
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
import AdminApp from './AdminApp'

// Entry của web QUẢN TRỊ — chỉ nạp AdminApp (không import gì từ App.tsx / pages người dùng).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
