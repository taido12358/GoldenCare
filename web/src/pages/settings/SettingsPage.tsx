import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useThemeStore } from '../../store/useThemeStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useHeaderStore } from '../../store/useHeaderStore'
import { authService } from '../../services/authService'
import { subscriptionService, type Subscription } from '../../services/subscriptionService'
import { Avatar } from '../../components/Avatar'
import { Icon, IconName } from '../../components/Icon'
import { Skeleton } from '../../components/Skeleton'
import { FONT_SIZES, PLANS } from '../../config/constants'
import { ConfirmModal } from '../../components/ConfirmModal'
import { PushToggle } from '../../components/PushToggle'
import { HealthSharingToggle } from '../../components/HealthSharingToggle'
import { AiSettingsCard } from '../../components/AiSettingsCard'
import { DigestToggle } from '../../components/DigestToggle'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

type FontSize = keyof typeof FONT_SIZES

const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6'
const HEADER_MODE_TEXT: Record<string, string> = {
  default: 'Ảnh mặc định',
  memories: 'Tự đổi theo ảnh của gia đình',
  custom: 'Ảnh riêng bạn chọn',
}

function formatBytes(b: number) { return b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(0)} MB` : `${(b / 1024 ** 3).toFixed(1)} GB` }

/** Thiết kế `10 · Cài đặt & Gói dịch vụ` → "Cài đặt — Con cháu". Ông bà không có Cài đặt (ràng buộc i) — chặn cả khi render. */
export default function SettingsPage() {
  const navigate = useNavigate()
  const { user, setUser, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const openPicker = useHeaderStore(s => s.openPicker)
  const [sub, setSub] = useState<Subscription | null>(null)
  const [subState, setSubState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [savingFont, setSavingFont] = useState<FontSize | null>(null)

  // Xoá tài khoản (PDPD / cửa hàng ứng dụng bắt buộc). Có bước xác nhận riêng vì không hoàn tác được.
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const fid = currentFamily?.id
  const loadSub = () => {
    if (!fid) { setSubState('ok'); return }
    setSubState('loading')
    subscriptionService.getCurrentSubscription(fid).then(r => { setSub(r.data.data); setSubState('ok') }).catch(() => setSubState('error'))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadSub, [fid])

  if (user?.role === 'elder') return <Navigate to="/elder-home" replace />

  // Không dùng window.confirm() — đăng xuất ngay, giống nút "Đăng xuất" ở menu tài khoản (components/Layout.tsx).
  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout(); clearFamily(); navigate('/login')
  }

  const handleDeleteAccount = async () => {
    setDeleting(true); setDeleteError('')
    try {
      await authService.deleteAccount()
      logout(); clearFamily(); navigate('/login')
    } catch (err) {
      // 409: là quản trị viên duy nhất của gia đình còn người khác — server trả thông điệp cụ thể.
      setDeleteError(getFriendlyErrorMessage(err, 'Không thể xoá tài khoản. Vui lòng thử lại.'))
    } finally {
      setDeleting(false)
    }
  }

  // Cỡ chữ lưu ngay bằng updateProfile (thiết kế: "4 mức, lưu ngay").
  const pickFont = async (k: FontSize) => {
    if (!user || savingFont || user.font_size === k) return
    setSavingFont(k)
    try {
      const res = await authService.updateProfile({ name: user.name ?? '', role: user.role ?? 'grandchild', font_size: k })
      setUser(res.data.data.user)
      toast.success(`Đã đổi cỡ chữ: ${FONT_SIZES[k].label}`)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa đổi được cỡ chữ. Vui lòng thử lại.'))
    } finally {
      setSavingFont(null)
    }
  }

  const planId = (sub?.plan ?? currentFamily?.subscription_plan ?? 'free') as keyof typeof PLANS
  const planLabel = PLANS[planId]?.label ?? String(planId).toUpperCase()
  const font = (user?.font_size ?? 'normal') as FontSize

  const shortcuts: { label: string; icon: IconName; to: string }[] = [
    { label: 'Gói dịch vụ', icon: 'wallet', to: '/subscription' },
    { label: 'Lịch sử giao dịch', icon: 'history', to: '/subscription/history' },
    { label: 'Dòng họ', icon: 'users', to: '/family-group?tab=group' },
    { label: 'Người thân hôm nay thế nào', icon: 'heart-pulse', to: '/elder-care' },
    { label: 'Chính sách bảo mật', icon: 'shield', to: '/privacy' },
    { label: 'Điều khoản sử dụng', icon: 'file-text', to: '/terms' },
    { label: 'Hỗ trợ', icon: 'headset', to: '/support' },
  ]

  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <div className="flex items-center gap-3 animate-slide-down">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light text-primary-dark flex-shrink-0"><Icon name="settings" size={24} /></span>
        <div className="min-w-0">
          <h1 className="font-display text-[26px] md:text-[30px] font-extrabold text-ink leading-tight">Cài đặt</h1>
          <p className="text-sm text-ink-soft">Tài khoản, thông báo, giao diện và gói dịch vụ của gia đình</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
        {/* Cột trái */}
        <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
          <section className={`${card} space-y-4`} aria-labelledby="st-font">
            <div>
              <h2 id="st-font" className="font-display text-lg font-extrabold text-ink">Cỡ chữ</h2>
              <p className="text-sm text-ink-soft">Áp dụng ngay cho mọi trang trên tài khoản của bạn.</p>
            </div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Cỡ chữ">
              {(Object.keys(FONT_SIZES) as FontSize[]).map((k, ki) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={font === k}
                  disabled={!!savingFont}
                  onClick={() => void pickFont(k)}
                  style={{ animationDelay: `${200 + ki * 50}ms`, opacity: 0 }}
                  className={`min-h-[72px] rounded-2.5xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all duration-200 disabled:opacity-60 animate-scale-in hover:-translate-y-0.5 ${font === k ? 'border-primary bg-primary-light text-primary-dark' : 'border-border bg-surface text-ink hover:bg-warm-50'}`}
                >
                  <span className="font-display font-extrabold leading-none" style={{ fontSize: FONT_SIZES[k].base }}>Aa</span>
                  <span className="text-xs font-bold">{FONT_SIZES[k].label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Thông báo & chia sẻ — đúng thứ tự thiết kế: đẩy · giao diện tối · sức khoẻ · bản tin tuần · AI */}
          <section className={`${card} !py-2`} aria-labelledby="st-notify">
            <h2 id="st-notify" className="font-display text-lg font-extrabold text-ink pt-3">Thông báo & chia sẻ</h2>
            <div className="divide-y divide-border">
              <PushToggle />
              <DarkModeToggle />
              <HealthSharingToggle />
              <DigestToggle />
              <AiSettingsCard />
            </div>
          </section>

          <section className={`${card} flex flex-col sm:flex-row sm:items-center gap-4`} aria-labelledby="st-cover">
            <span className="w-11 h-11 rounded-2xl bg-primary-light text-primary-dark flex items-center justify-center flex-shrink-0"><Icon name="image" size={22} /></span>
            <div className="flex-1 min-w-0">
              <h2 id="st-cover" className="font-sans text-base font-extrabold text-ink">Ảnh bìa</h2>
              <p className="text-sm text-ink-soft">Đang dùng: {HEADER_MODE_TEXT[user?.header_mode ?? 'default']}</p>
            </div>
            <button type="button" onClick={openPicker} className="self-start sm:self-auto min-h-[44px] px-4 rounded-full border border-border text-sm font-extrabold text-primary-dark hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Đổi ảnh bìa</button>
          </section>
        </div>

        {/* Cột phải */}
        <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '140ms', opacity: 0 }}>
          <Link to="/settings/profile" className={`${card} flex items-center gap-4 hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}>
            <Avatar src={user?.avatar_url} name={user?.name} size="lg" />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-xl font-extrabold text-ink truncate">{user?.name}</span>
              {(user?.phone || user?.email) && (
                <span className="flex items-center gap-1.5 text-sm text-ink-soft truncate">
                  <Icon name={user?.phone ? 'phone' : 'envelope'} size={16} className="flex-shrink-0" /> {user?.phone ?? user?.email}
                </span>
              )}
              <span className="text-[13px] font-extrabold text-primary-dark">Hồ sơ cá nhân</span>
            </span>
            <Icon name="chevron-right" size={20} className="text-ink-soft flex-shrink-0" />
          </Link>

          <section className={`${card} space-y-3`} aria-labelledby="st-plan">
            <div className="flex items-center justify-between gap-3">
              <h2 id="st-plan" className="font-display text-lg font-extrabold text-ink">Gói dịch vụ</h2>
              <span className="px-3 py-1 rounded-full bg-primary-light text-primary-dark text-xs font-extrabold">{planLabel}</span>
            </div>
            {subState === 'loading' ? (
              <Skeleton className="h-10 w-full !rounded-2xl" />
            ) : subState === 'error' ? (
              <p className="text-sm text-ink-soft flex items-center gap-2">Chưa tải được dung lượng. <button type="button" onClick={loadSub} className="font-extrabold text-primary-dark underline">Thử lại</button></p>
            ) : sub ? (
              <div className="space-y-1.5">
                <div className="h-2.5 rounded-full bg-warm-100 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(sub.storage_percent))} aria-label="Dung lượng đã dùng">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, sub.storage_percent)}%` }} />
                </div>
                <p className="text-xs font-semibold text-ink-soft">Đã dùng {formatBytes(sub.storage_used_bytes)} / {formatBytes(sub.storage_limit_bytes)}</p>
              </div>
            ) : null}
            <p className="text-xs text-ink-soft">Hết dung lượng hay hạ gói chỉ khoá tải mới, ảnh cũ giữ nguyên.</p>
            <Link to="/subscription" className="inline-flex items-center gap-1 text-[13px] font-extrabold text-primary-dark hover:underline">Xem các gói <Icon name="chevron-right" size={16} /></Link>
          </section>

          <nav aria-label="Lối tắt" className={`${card} !p-2`}>
            <ul className="divide-y divide-border">
              {shortcuts.map((s, i) => (
                <li key={s.to} className="animate-slide-right" style={{ animationDelay: `${200 + i * 40}ms`, opacity: 0 }}>
                  <Link to={s.to} className="flex items-center gap-3 px-3 py-3 rounded-2xl hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 hover:pl-5">
                    <span className="w-9 h-9 rounded-xl bg-primary-light text-primary-dark flex items-center justify-center flex-shrink-0"><Icon name={s.icon} size={18} /></span>
                    <span className="flex-1 text-sm font-bold text-ink">{s.label}</span>
                    <Icon name="chevron-right" size={18} className="text-ink-soft" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <button type="button" onClick={() => void handleLogout()} className={`${card} w-full flex items-center gap-3 !py-4 text-left hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}>
            <span className="w-9 h-9 rounded-xl bg-warm-100 text-ink-soft flex items-center justify-center flex-shrink-0"><Icon name="logout" size={18} /></span>
            <span className="flex-1 text-sm font-bold text-ink">Đăng xuất</span>
          </button>

          {/* Vùng nguy hiểm — tách khỏi Đăng xuất để không bấm nhầm. */}
          <section className="rounded-4xl border-2 border-danger/30 bg-surface p-5 md:p-6 space-y-2" aria-labelledby="st-danger">
            <h2 id="st-danger" className="font-sans text-base font-extrabold text-danger">Vùng nguy hiểm</h2>
            <p className="text-sm text-ink-soft">Xoá tài khoản là vĩnh viễn, không khôi phục được.</p>
            <button type="button" onClick={() => { setDeleteError(''); setConfirmDelete(true) }} className="min-h-[44px] px-4 rounded-full bg-danger-light text-danger text-sm font-extrabold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Xoá tài khoản</button>
          </section>

          <p className="text-xs text-center font-bold text-ink-soft">Golden Memories v1.0.0</p>
        </div>
      </div>

      <ConfirmModal
        open={confirmDelete}
        title="Xoá tài khoản?"
        message={
          'Thông tin cá nhân, dữ liệu sức khoẻ và phiên đăng nhập của bạn sẽ bị xoá vĩnh viễn, không thể khôi phục. ' +
          'Nếu bạn là thành viên duy nhất của một gia đình, gia đình đó và toàn bộ ảnh kỷ niệm cũng bị xoá.' +
          (deleteError ? ` Lỗi: ${deleteError}` : '')
        }
        confirmLabel="Xoá vĩnh viễn"
        danger
        loading={deleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}

// Công tắc "Giao diện tối" — ngay dưới "Thông báo đẩy" theo thiết kế (Cài đặt — Con cháu). Trang này không render
// cho ông bà; App.tsx cũng ép sáng cho ông bà bất kể giá trị đã lưu (ràng buộc vii).
function DarkModeToggle() {
  const userId = useAuthStore(s => s.user?.id)
  const on = useThemeStore(s => (userId ? s.darkByUser[userId] === true : false))
  const setDark = useThemeStore(s => s.setDark)
  if (!userId) return null

  return (
    <div className="py-4 flex items-center gap-3">
      <span className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="moon" size={22} /></span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-bold text-ink leading-tight">Giao diện tối</h3>
        <p className="text-sm font-medium text-ink-soft mt-0.5">Nền tối cho mắt đỡ mỏi buổi đêm. Trang của ông bà luôn giữ nền sáng.</p>
      </div>
      <button
        onClick={() => setDark(userId, !on)}
        role="switch"
        aria-checked={on}
        aria-label={on ? 'Tắt giao diện tối' : 'Bật giao diện tối'}
        className={`relative flex-shrink-0 w-[50px] h-[26px] rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${on ? 'bg-primary' : 'bg-border'}`}
      >
        <span
          className="absolute left-[0px] top-[0.5px] w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200"
          style={{ transform: `translateX(${on ? 25 : 0}px)` }}
        />
      </button>
    </div>
  )
}
