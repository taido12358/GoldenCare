import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { ToastHost } from '../components/Toast'
import { useAdminAuth, hasValidAdminSession } from './adminAuthStore'
import { AdminLayout } from './AdminLayout'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminOverviewPage from './pages/AdminOverviewPage'
import AdminUsersPage from './pages/AdminUsersPage'
import AdminFamiliesPage from './pages/AdminFamiliesPage'
import AdminGreetingsPage from './pages/AdminGreetingsPage'
import AdminPartnerRequestsPage from './pages/AdminPartnerRequestsPage'
import AdminTransactionsPage from './pages/AdminTransactionsPage'

/**
 * Bắt buộc có phiên admin còn hạn; hết hạn theo đồng hồ trình duyệt thì tự đăng xuất (server vẫn
 * là lớp chặn thật — mọi /v1/admin/* đều kiểm tra token aud="admin").
 */
function RequireAdminSession() {
  const expiresAt = useAdminAuth(s => s.expiresAt)
  const logout = useAdminAuth(s => s.logout)
  useEffect(() => {
    if (!expiresAt) return
    const ms = expiresAt - Date.now()
    if (ms <= 0) { logout(); return }
    const t = setTimeout(logout, Math.min(ms, 2 ** 31 - 1))
    return () => clearTimeout(t)
  }, [expiresAt, logout])
  if (!hasValidAdminSession()) return <Navigate to="/login" replace />
  return <Outlet />
}

export default function AdminApp() {
  return (
    <BrowserRouter>
      <ToastHost />
      <Routes>
        <Route path="/login" element={<AdminLoginPage />} />
        <Route element={<RequireAdminSession />}>
          <Route element={<AdminLayout />}>
            <Route path="/" element={<AdminOverviewPage />} />
            <Route path="/users" element={<AdminUsersPage />} />
            <Route path="/families" element={<AdminFamiliesPage />} />
            <Route path="/greetings" element={<AdminGreetingsPage />} />
            <Route path="/partners" element={<AdminPartnerRequestsPage />} />
            <Route path="/transactions" element={<AdminTransactionsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
