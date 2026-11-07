import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useSearchParams } from 'react-router-dom'
import { useAuthStore } from './store/useAuthStore'
import { useFamilyStore } from './store/useFamilyStore'
import { useThemeStore } from './store/useThemeStore'
import { Layout } from './components/Layout'
import { PageTransition } from './components/PageTransition'
import { PageLoader } from './components/Spinner'
import { ToastHost } from './components/Toast'
import { OfflineBanner } from './components/OfflineBanner'
import { GlobalSearchModal } from './components/GlobalSearchModal'
import { trackWebVisit } from './services/trackService'
import { authService } from './services/authService'

// Lazy-load pages for code splitting
const LoginPage = lazy(() => import('./pages/auth/LoginPage'))
const OTPPage = lazy(() => import('./pages/auth/OTPPage'))
const EmailOTPPage = lazy(() => import('./pages/auth/EmailOTPPage'))
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'))
const ProfileSetupPage = lazy(() => import('./pages/auth/ProfileSetupPage'))
const CreateFamilyPage = lazy(() => import('./pages/auth/CreateFamilyPage'))
const JoinFamilyPage = lazy(() => import('./pages/auth/JoinFamilyPage'))
const GrandchildHomePage = lazy(() => import('./pages/home/GrandchildHomePage'))
const ElderHomePage = lazy(() => import('./pages/home/ElderHomePage'))
const TimelinePage = lazy(() => import('./pages/timeline/TimelinePage'))
const PhotosPage = lazy(() => import('./pages/photos/PhotosPage'))
const YearInReviewPage = lazy(() => import('./pages/timeline/YearInReviewPage'))
// CreateMemoryPage removed — chức năng gộp vào AddEventPage (tab=memory)
const MemoryDetailPage = lazy(() => import('./pages/timeline/MemoryDetailPage'))
const CalendarPage = lazy(() => import('./pages/calendar/CalendarPage'))
const AddEventPage = lazy(() => import('./pages/calendar/AddEventPage'))
const UpcomingEventsPage = lazy(() => import('./pages/calendar/UpcomingEventsPage'))
const EventDetailPage = lazy(() => import('./pages/calendar/EventDetailPage'))
const SearchEventsPage = lazy(() => import('./pages/calendar/SearchEventsPage'))
const GreetingsPage = lazy(() => import('./pages/greetings/GreetingsPage'))
const SendGreetingPage = lazy(() => import('./pages/greetings/SendGreetingPage'))
const ChatPage = lazy(() => import('./pages/greetings/ChatPage'))
const HealthDashboardPage = lazy(() => import('./pages/health/HealthDashboardPage'))
const StepsPage = lazy(() => import('./pages/health/StepsPage'))
const WaterTrackerPage = lazy(() => import('./pages/health/WaterTrackerPage'))
const MedicationPage = lazy(() => import('./pages/health/MedicationPage'))
const BMIPage = lazy(() => import('./pages/health/BMIPage'))
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'))
const ProfilePage = lazy(() => import('./pages/settings/ProfilePage'))
const AddElderPage = lazy(() => import('./pages/settings/AddElderPage'))
const ElderCarePage = lazy(() => import('./pages/family/ElderCarePage'))
const DigestPage = lazy(() => import('./pages/digest/DigestPage'))
const FamilyGroupPage = lazy(() => import('./pages/family/FamilyGroupPage'))
const FamilyTreePage = lazy(() => import('./pages/family/FamilyTreePage'))
const PersonProfilePage = lazy(() => import('./pages/family/PersonProfilePage'))
const BuildTreePage = lazy(() => import('./pages/family/BuildTreePage'))
const TreePreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/dev/TreePreviewPage')) : null
const MapPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/dev/MapPreviewPage')) : null
const MemberProfilePage = lazy(() => import('./pages/family/MemberProfilePage'))
const GroupEldersTodayPage = lazy(() => import('./pages/family/GroupEldersTodayPage'))
const CreateFamilyBranchPage = lazy(() => import('./pages/family/CreateFamilyBranchPage'))
const GroupStatsPage = lazy(() => import('./pages/family/GroupStatsPage'))
const StoryPage = lazy(() => import('./pages/timeline/StoryPage'))
const AssistantPage = lazy(() => import('./pages/assistant/AssistantPage'))
const PairPage = lazy(() => import('./pages/auth/PairPage'))
const PublicPrivacyPage = lazy(() => import('./pages/public/PublicPrivacyPage'))
const PublicTermsPage = lazy(() => import('./pages/public/PublicTermsPage'))
const PublicSupportPage = lazy(() => import('./pages/public/PublicSupportPage'))
const HowItWorksPage = lazy(() => import('./pages/public/HowItWorksPage'))
const AboutPage = lazy(() => import('./pages/public/AboutPage'))
const PricingPage = lazy(() => import('./pages/public/PricingPage'))
const PartnerPage = lazy(() => import('./pages/PartnerPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const PlansPage = lazy(() => import('./pages/subscription/PlansPage'))
const PaymentPage = lazy(() => import('./pages/subscription/PaymentPage'))
const PaymentResultPage = lazy(() => import('./pages/subscription/PaymentResultPage'))
const TransactionHistoryPage = lazy(() => import('./pages/subscription/TransactionHistoryPage'))
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'))
const LandingPage = lazy(() => import('./pages/LandingPage'))
const GettingStartedPage = lazy(() => import('./pages/onboarding/GettingStartedPage'))
const WelcomePage = lazy(() => import('./pages/onboarding/WelcomePage'))

function RequireAuth() {
  const { isAuthenticated } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/" replace />
  return <Outlet />
}

function RequireFamily() {
  const { currentFamily } = useFamilyStore()
  if (!currentFamily) return <Navigate to="/create-family" replace />
  return <Outlet />
}

// Chặn Ông bà (role='elder') khỏi trang chủ Con cháu và toàn bộ luồng thanh toán/dung lượng — đúng
// nguyên tắc bất biến của dự án ("Ông bà không bao giờ thấy thông báo thanh toán/dung lượng").
// Trước đây chỉ có PlansPage/PaymentPage/TransactionHistoryPage tự kiểm tra role RIÊNG LẺ bên trong
// từng trang (và có nơi còn fetch dữ liệu trước khi kiểm tra) — gom vào 1 route guard dùng chung để
// không bỏ sót trang nào, kể cả bookmark/gõ thẳng URL. Backend cũng tự chặn ở tầng API (không chỉ
// dựa vào guard này) — xem `requireFamilyRole`/checkout ở server.
function RequireNotElder() {
  const { user } = useAuthStore()
  if (user?.role === 'elder') return <Navigate to="/elder-home" replace />
  return <Outlet />
}

// "/memories" không còn là mục menu: danh sách chung nay là trang Ảnh. Riêng "/memories?person=<id>" (lọc kỷ niệm theo
// người trên cây gia đình) và "/memories?uploader=<userId>" (kỷ niệm do một thành viên đăng — từ Hồ sơ thành viên)
// vẫn dùng bản danh sách cũ để không mất tính năng đó.
function MemoriesIndex() {
  const [params] = useSearchParams()
  if (params.get('person') || params.get('uploader')) return <TimelinePage />
  return <Navigate to="/photos" replace />
}

// "/memories/create" đã gộp vào /calendar/add (tab=memory) — chuyển hướng kèm toàn bộ query params.
function MemoriesCreateRedirect() {
  const [params] = useSearchParams()
  const q = new URLSearchParams({ tab: 'memory' })
  for (const [k, v] of params) if (k !== 'tab') q.set(k, v)
  return <Navigate to={`/calendar/add?${q}`} replace />
}

// Tải trước mã của các tab chính ngay khi app vào được (lúc trình duyệt rảnh) — đổi tab sau đó không còn
// phải chờ tải file trang qua mạng. Cùng đường dẫn `import()` với các `lazy()` ở trên nên dùng chung 1 chunk.
const PRELOADERS: Array<() => Promise<unknown>> = [
  () => import('./pages/calendar/CalendarPage'),
  () => import('./pages/photos/PhotosPage'),
  () => import('./pages/greetings/GreetingsPage'),
  () => import('./pages/greetings/ChatPage'),
  () => import('./pages/family/FamilyGroupPage'),
  () => import('./pages/health/HealthDashboardPage'),
  () => import('./pages/calendar/AddEventPage'),
  () => import('./pages/family/FamilyTreePage'),
  () => import('./pages/settings/SettingsPage'),
]

function usePreloadMainPages() {
  useEffect(() => {
    // Máy yếu/tiết kiệm dữ liệu thì thôi, không tải ngầm.
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (conn?.saveData) return
    let cancelled = false
    const run = async () => {
      for (const load of PRELOADERS) {
        if (cancelled) return
        try { await load() } catch { /* mạng lỗi: lúc bấm vào trang sẽ tự tải lại */ }
      }
    }
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (handle: number) => void
    }
    const useIdle = typeof w.requestIdleCallback === 'function'
    const handle = useIdle ? w.requestIdleCallback!(() => { void run() }, { timeout: 3000 }) : window.setTimeout(() => { void run() }, 1200)
    return () => {
      cancelled = true
      if (useIdle) w.cancelIdleCallback?.(handle)
      else window.clearTimeout(handle)
    }
  }, [])
}

function AppLayout() {
  usePreloadMainPages()
  return (
    <Layout>
      <PageTransition>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </PageTransition>
    </Layout>
  )
}

// `/` phải phục vụ cả khách chưa đăng nhập (trang giới thiệu công khai — trước đây không tồn tại,
// khách bị đá thẳng sang /login vì "/" nằm trong cây route yêu cầu RequireAuth) lẫn người đã đăng
// nhập (về thẳng trang chủ đúng vai trò). Đặt NGOÀI RequireAuth để LandingPage tải được không cần
// token; tự điều hướng tiếp nếu đã đăng nhập, giữ đúng luồng cũ (chưa có gia đình → /create-family).
function RootRoute() {
  const { isAuthenticated, user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  if (!isAuthenticated) return <LandingPage />
  if (!currentFamily) return <Navigate to="/create-family" replace />
  return <Navigate to={user?.role === 'elder' ? '/elder-home' : '/home'} replace />
}

export default function App() {
  const fontScale = useAuthStore(s => s.user?.font_size)
  const userId = useAuthStore(s => s.user?.id)
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const darkPref = useThemeStore(s => (userId ? s.darkByUser[userId] === true : false))

  // Ghi 1 lượt truy cập web mỗi phiên trình duyệt (thống kê cho trang quản trị riêng) + làm mới
  // thông tin user để các cờ mới cập nhật vào phiên đã đăng nhập sẵn.
  useEffect(() => {
    trackWebVisit(window.location.pathname)
    if (useAuthStore.getState().isAuthenticated) {
      authService.getMe()
        .then(r => useAuthStore.getState().setUser(r.data.data.user))
        .catch(() => { /* token hỏng thì interceptor tự xử lý */ })
    }
  }, [])

  // Giao diện tối (Phụ lục 4): bật theo lựa chọn ở Cài đặt của con cháu/phụ huynh. Ông bà luôn nền sáng
  // (ràng buộc vii) — gỡ `.dark` bất kể giá trị đã lưu. Chưa đăng nhập (trang công khai) cũng giữ sáng.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkPref && !isElder)
  }, [darkPref, isElder])

  // Đã sửa: "Cỡ chữ hiển thị" (font_size) lưu được lên server nhưng chưa nơi nào áp dụng. Fix:
  // đọc fontScale từ authStore (persist qua localStorage) và gán data-font-scale lên <html>.
  useEffect(() => {
    if (fontScale === 'large' || fontScale === 'x-large') {
      document.documentElement.setAttribute('data-font-scale', fontScale)
    } else {
      document.documentElement.removeAttribute('data-font-scale')
    }
  }, [fontScale])

  return (
    <BrowserRouter>
      <OfflineBanner />
      <ToastHost />
      <GlobalSearchModal />
      <Suspense fallback={<div className="flex items-center justify-center h-screen"><PageLoader /></div>}>
        <Routes>
          {/* Trang giới thiệu công khai / cổng vào theo trạng thái đăng nhập */}
          <Route path="/" element={<RootRoute />} />
          {/* Trang giới thiệu luôn xem được kể cả khi đã đăng nhập (logo trong ứng dụng dẫn về đây) */}
          <Route path="/landing" element={<LandingPage />} />

          {/* Auth */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/otp" element={<OTPPage />} />
          <Route path="/email-otp" element={<EmailOTPPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/pair" element={<PairPage />} />
          <Route path="/profile-setup" element={<ProfileSetupPage />} />
          <Route path="/create-family" element={<CreateFamilyPage />} />
          <Route path="/join-family" element={<JoinFamilyPage />} />
          <Route path="/subscription/result" element={<PaymentResultPage />} />
          <Route path="/privacy" element={<PublicPrivacyPage />} />
          <Route path="/terms" element={<PublicTermsPage />} />
          <Route path="/support" element={<PublicSupportPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/hop-tac" element={<PartnerPage />} />

          {/* Protected */}
          <Route element={<RequireAuth />}>
            <Route element={<RequireFamily />}>
              <Route path="/welcome" element={<WelcomePage />} />
              <Route element={<AppLayout />}>
                <Route element={<RequireNotElder />}>
                  <Route path="/home" element={<GrandchildHomePage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/elder-care" element={<ElderCarePage />} />
                  <Route path="/digest" element={<DigestPage />} />
                  <Route path="/getting-started" element={<GettingStartedPage />} />
                </Route>
                <Route path="/elder-home" element={<ElderHomePage />} />
                {/* /profile — dùng cho ông bà ("Đổi ảnh đại diện" trên ElderHomePage); không có thông tin billing nên không cần RequireNotElder */}
                <Route path="/profile" element={<ProfilePage />} />

                {/* Timeline */}
                <Route path="/photos" element={<PhotosPage />} />
                <Route path="/memories" element={<MemoriesIndex />} />
                <Route path="/memories/year-review" element={<YearInReviewPage />} />
                <Route path="/memories/create" element={<MemoriesCreateRedirect />} />
                <Route path="/story" element={<StoryPage />} />
                <Route path="/assistant" element={<AssistantPage />} />
                <Route path="/memories/:id" element={<MemoryDetailPage />} />

                {/* Calendar — chỉ Con cháu: ông bà không có Tab Lịch (ràng buộc i) */}
                <Route element={<RequireNotElder />}>
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/calendar/add" element={<AddEventPage />} />
                  <Route path="/calendar/upcoming" element={<UpcomingEventsPage />} />
                  <Route path="/calendar/search" element={<SearchEventsPage />} />
                  <Route path="/calendar/event/:id" element={<EventDetailPage />} />
                </Route>

                {/* Greetings */}
                <Route path="/greetings" element={<GreetingsPage />} />
                <Route path="/greetings/send" element={<SendGreetingPage />} />
                <Route path="/greetings/family" element={<ChatPage />} />
                <Route path="/greetings/:userId" element={<ChatPage />} />

                {/* Health */}
                <Route path="/health" element={<HealthDashboardPage />} />
                <Route path="/health/steps" element={<StepsPage />} />
                <Route path="/health/water" element={<WaterTrackerPage />} />
                <Route path="/health/medications" element={<MedicationPage />} />
                <Route path="/health/bmi" element={<BMIPage />} />

                {/* Settings — chỉ Con cháu: ông bà không có Tab Cài đặt (ràng buộc i) */}
                <Route element={<RequireNotElder />}>
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/settings/profile" element={<ProfilePage />} />
                </Route>

                {/* Dòng họ (ADR-0014: gộp Dòng họ + Thành viên, đưa ra ngoài /settings) */}
                <Route path="/family-group" element={<FamilyGroupPage />} />
                <Route path="/family-group/members/:userId" element={<MemberProfilePage />} />
                <Route element={<RequireNotElder />}>
                  <Route path="/family-group/add-elder" element={<AddElderPage />} />
                </Route>
                <Route path="/family-group/create-branch" element={<CreateFamilyBranchPage />} />
                <Route path="/family-group/elders-today" element={<GroupEldersTodayPage />} />
                <Route path="/family-group/stats" element={<GroupStatsPage />} />
                <Route path="/family-tree" element={<FamilyTreePage />} />
                <Route path="/family-tree/people/:pid" element={<PersonProfilePage />} />
                <Route path="/family-tree/build" element={<BuildTreePage />} />

                {/* Subscription — chỉ Con cháu (RequireNotElder) */}
                <Route element={<RequireNotElder />}>
                  <Route path="/subscription" element={<PlansPage />} />
                  <Route path="/subscription/payment" element={<PaymentPage />} />
                  <Route path="/subscription/history" element={<TransactionHistoryPage />} />
                </Route>
              </Route>
            </Route>
          </Route>

          {TreePreviewPage && <Route path="/dev/tree-preview" element={<TreePreviewPage />} />}
          {MapPreviewPage && <Route path="/dev/map-preview" element={<MapPreviewPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
