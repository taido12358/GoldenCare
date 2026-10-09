import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { PageHeader } from '../../components/PageHeader'
import { Icon, IconName } from '../../components/Icon'
import { useThemeStore } from '../../store/useThemeStore'
import { PLANS } from '../../config/constants'
import { ConfirmModal } from '../../components/ConfirmModal'
import { PushToggle } from '../../components/PushToggle'
import { HealthSharingToggle } from '../../components/HealthSharingToggle'
import { AiSettingsCard } from '../../components/AiSettingsCard'
import { DigestToggle } from '../../components/DigestToggle'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

interface SettingItem { label: string; icon: IconName; to?: string; action?: () => void; danger?: boolean; badge?: string }

export default function SettingsPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const { preference, toggle: toggleTheme } = useThemeStore()

  // Không dùng window.confirm() — dialog gốc trình duyệt, không đồng bộ giao diện tuỳ chỉnh
  // "Ấm Gia Đình" (ADR-0005), và chặn hoàn toàn tương tác trang cho tới khi người dùng bấm
  // OK/Cancel (kể cả công cụ test tự động không xử lý dialog riêng). Đăng xuất ngay, giống hệt
  // nút "Đăng xuất" ở sidebar (components/Layout.tsx) vốn không có bước xác nhận — trước đây
  // 2 nút cùng chức năng ở 2 nơi hành xử khác nhau.
  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout(); clearFamily(); navigate('/login')
  }

  // Xoá tài khoản (PDPD / cửa hàng ứng dụng bắt buộc). Có bước xác nhận riêng vì không hoàn tác được.
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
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
  const deleteItem: SettingItem = { label: 'Xoá tài khoản', icon: 'x', action: () => { setDeleteError(''); setConfirmDelete(true) }, danger: true }

  // "Đăng xuất" tách khỏi "Xoá tài khoản" (section + section riêng, không còn `danger`/màu đỏ):
  // trước đây 2 nút cùng tông đỏ, nằm sát nhau trong 1 khối — dễ bấm nhầm, đặc biệt với người
  // già tay run. Đăng xuất là hành động có thể hoàn tác (đăng nhập lại được), không nên trông
  // "nguy hiểm" như xoá tài khoản (không thể hoàn tác).
  const logoutItem: SettingItem = { label: 'Đăng xuất', icon: 'logout', action: handleLogout }

  // Ông bà (role: elder) không bao giờ thấy thông báo thanh toán/dung lượng
  // (gói đăng ký, lịch sử giao dịch) hay quản lý thành viên — chỉ hồ sơ cá nhân.
  const isElder = user?.role === 'elder'

  const sections: { title: string; items: SettingItem[] }[] = isElder
    ? [
        {
          title: 'Tài khoản',
          items: [
            { label: 'Hồ sơ cá nhân', icon: 'user', to: '/settings/profile' },
          ],
        },
        {
          title: 'Ứng dụng',
          items: [logoutItem],
        },
        {
          title: 'Vùng nguy hiểm',
          items: [deleteItem],
        },
      ]
    : [
        {
          title: 'Tài khoản',
          items: [
            { label: 'Hồ sơ cá nhân', icon: 'user', to: '/settings/profile' },
            // Bug thật (cùng lớp lỗi đã sửa ở PlansPage.tsx/TransactionHistoryPage.tsx): plan ID
            // nội bộ 'free' ánh xạ tên hiển thị "BASIC" (gói TRẢ PHÍ 129.000đ/tháng), không phải
            // miễn phí — .toUpperCase() trực tiếp từng hiện badge "FREE" sai ngay ở menu Cài đặt.
            { label: 'Gói đăng ký', icon: 'wallet', to: '/subscription', badge: Object.values(PLANS).find(p => p.id === (currentFamily?.subscription_plan ?? 'free'))?.label ?? (currentFamily?.subscription_plan ?? 'free').toUpperCase() },
            { label: 'Lịch sử giao dịch', icon: 'history', to: '/subscription/history' },
          ],
        },
        {
          title: 'Gia đình',
          items: [
            { label: 'Dòng họ', icon: 'users', to: '/family-group' },
            { label: 'Người thân hôm nay thế nào', icon: 'heart-pulse', to: '/elder-care' },
          ],
        },
        {
          title: 'Ứng dụng',
          items: [
            { label: 'Giao diện tối', icon: 'moon', action: toggleTheme, badge: preference === 'dark' ? 'Bật' : 'Tắt' },
            { label: 'Chính sách bảo mật', icon: 'shield', to: '/privacy' },
            { label: 'Điều khoản sử dụng', icon: 'shield', to: '/terms' },
            { label: 'Hỗ trợ', icon: 'user', to: '/support' },
            logoutItem,
          ],
        },
        {
          title: 'Vùng nguy hiểm',
          items: [deleteItem],
        },
      ]

  return (
    <div className="page-container space-y-8 animate-fade-in">
      <PageHeader
        variant="hero"
        icon={<Icon name="settings" size={26} />}
        eyebrow="Tùy chỉnh"
        title="Cài đặt"
        subtitle="Quản lý tài khoản cá nhân, thông tin gia đình và cấu hình ứng dụng"
      />

      {/* Profile Card — bấm vào dẫn thẳng tới trang Hồ sơ cá nhân */}
      <Card
        padding="lg"
        hoverLift
        role="button"
        tabIndex={0}
        onClick={() => navigate('/settings/profile')}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') navigate('/settings/profile') }}
        className="bg-surface flex items-center gap-5 border border-border/60 cursor-pointer"
      >
        <Avatar src={user?.avatar_url} name={user?.name} size="lg" className="ring-4 ring-primary/10" />
        <div className="flex-1 min-w-0 space-y-1">
          <h3 className="text-xl font-extrabold text-ink leading-tight">{user?.name}</h3>
          {(user?.phone || user?.email) && (
            <p className="text-sm font-bold text-ink-soft">{user?.phone ? `📞 ${user.phone}` : `✉️ ${user?.email}`}</p>
          )}
          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
            user?.role === 'elder' ? 'bg-secondary-light text-secondary-dark border border-secondary/20' : 'bg-primary-light text-primary border border-primary-light/50'
          }`}>
            {user?.role === 'elder' ? '👵 Chế độ người lớn tuổi' : '🧑 Chế độ Con cháu'}
          </span>
        </div>
        <Icon name="chevron-right" size={18} className="text-ink-faint flex-shrink-0" />
      </Card>

      {/* Thông báo đẩy (con cháu) + chia sẻ sức khỏe (mọi người, cho chính mình) — ADR-0010 */}
      {!isElder && <PushToggle />}
      <HealthSharingToggle />
      {!isElder && <DigestToggle />}
      {!isElder && <AiSettingsCard />}

      {/* Sections List */}
      <div className="space-y-6">
        {sections.map(sec => (
          <div key={sec.title} className="space-y-2.5">
            <h2 className="text-xs font-bold text-muted uppercase tracking-wider ml-1">{sec.title}</h2>
            <Card padding="none" className="bg-surface overflow-hidden border border-border/60">
              {sec.items.map((item, i) => (
                <button 
                  key={item.label} 
                  onClick={item.action ?? (() => item.to && navigate(item.to))}
                  className={`w-full flex items-center gap-4 px-5 py-4 hover:bg-warm-50 transition-colors text-left cursor-pointer ${
                    i > 0 ? 'border-t border-warm-200' : ''
                  }`}
                >
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${item.danger ? 'bg-danger-light text-danger' : 'bg-primary-light text-primary'}`}>
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span className={`flex-1 text-sm font-bold ${item.danger ? 'text-danger' : 'text-ink-soft'}`}>
                    {item.label}
                  </span>
                  {item.badge && (
                    <Badge color={item.badge === 'Bật' ? 'green' : item.badge === 'Tắt' ? 'gray' : item.badge.toLowerCase() === 'free' ? 'blue' : 'yellow'}>
                      {item.badge}
                    </Badge>
                  )}
                  {!item.danger && item.to && (
                    <span className="text-muted text-lg font-bold select-none leading-none">›</span>
                  )}
                </button>
              ))}
            </Card>
          </div>
        ))}
      </div>

      <ConfirmModal
        open={confirmDelete}
        title="Xoá tài khoản?"
        message={
          'Thông tin cá nhân, dữ liệu sức khoẻ và phiên đăng nhập của bạn sẽ bị xoá vĩnh viễn, không thể khôi phục. ' +
          'Nếu bạn là thành viên duy nhất của một gia đình, gia đình đó và toàn bộ ảnh kỷ niệm cũng bị xoá.' +
          (deleteError ? ` ⚠️ ${deleteError}` : '')
        }
        confirmLabel="Xoá vĩnh viễn"
        danger
        loading={deleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDelete(false)}
      />

      <p className="text-xs text-center font-bold text-muted uppercase tracking-widest pt-4">Golden Memories v1.0.0</p>
    </div>
  )
}
