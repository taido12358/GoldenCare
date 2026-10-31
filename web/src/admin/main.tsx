import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-500.css'
import '@fontsource/nunito/latin-600.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/vietnamese-400.css'
import '@fontsource/nunito/vietnamese-500.css'
import '@fontsource/nunito/vietnamese-600.css'
import '@fontsource/nunito/vietnamese-700.css'
import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/baloo-2/vietnamese-700.css'
import '../styles/index.css'
import AdminApp from './AdminApp'

// Entry của web QUẢN TRỊ — chỉ nạp AdminApp (không import gì từ App.tsx / pages người dùng).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
