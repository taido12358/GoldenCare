import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { PageLoader } from '../components/Spinner'
import { RequireSession, SessionProvider } from './session'
import './card.css'

const HomePage = lazy(() => import('./pages/HomePage'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const CreatePage = lazy(() => import('./pages/CreatePage'))
const QrPage = lazy(() => import('./pages/QrPage'))
const MyCardsPage = lazy(() => import('./pages/MyCardsPage'))
const ViewPage = lazy(() => import('./pages/ViewPage'))

/** Liên kết kiểu cũ `/#view/<id>` (trang chuc.html trước đây) → `/v/<id>`. */
function LegacyHash() {
  const navigate = useNavigate()
  const { hash } = useLocation()
  useEffect(() => {
    if (hash.startsWith('#view/')) navigate(`/v/${hash.slice(6)}`, { replace: true })
  }, [hash, navigate])
  return null
}

export default function CardApp() {
  useEffect(() => { document.title = 'Gửi thiệp yêu thương · Golden Memories' }, [])
  return (
    <BrowserRouter>
      <SessionProvider>
        <LegacyHash />
        <Suspense fallback={<div className="flex h-screen items-center justify-center"><PageLoader /></div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/dang-nhap" element={<AuthPage />} />
            <Route path="/tao-thiep" element={<RequireSession><CreatePage /></RequireSession>} />
            <Route path="/thiep/:id/qr" element={<RequireSession><QrPage /></RequireSession>} />
            <Route path="/thiep-cua-toi" element={<RequireSession><MyCardsPage /></RequireSession>} />
            <Route path="/v/:id" element={<ViewPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </SessionProvider>
    </BrowserRouter>
  )
}
