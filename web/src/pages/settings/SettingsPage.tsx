import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Icon, IconName } from '../../components/Icon'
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
            { label: 'Chính sách bảo mật', icon: 'shield', to: '/privacy' },
            { label: 'Điều khoản sử dụng', icon: 'file-text', to: '/terms' },
            { label: 'Hỗ trợ', icon: 'headset', to: '/support' },
            logoutItem,
          ],
        },
        {
          title: 'Vùng nguy hiểm',
          items: [deleteItem],
        },
      ]

  return (
    <div className="animate-fade-in">
      {/* Profile header banner */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="bg-gradient-to-br from-primary to-orange-600 px-6 pt-8 pb-16 relative"
      >
        <div className="max-w-3xl mx-auto flex items-end gap-5">
          <button onClick={() => navigate('/settings/profile')} className="relative flex-shrink-0 hover:opacity-90 transition-opacity">
            <Avatar src={user?.avatar_url} name={user?.name} size="xl" className="ring-4 ring-white/30" />
          </button>
          <div className="flex-1 min-w-0 pb-1">
            <h1 className="text-2xl font-extrabold text-white leading-tight truncate">{user?.name}</h1>
            {(user?.phone || user?.email) && (
              <p className="text-sm text-white/80 mt-0.5">{user?.phone ?? user?.email}</p>
            )}
            <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-extrabold bg-white/20 text-white">
              {user?.role === 'elder' ? 'Người lớn tuổi' : 'Con cháu'}
            </span>
          </div>
          <button onClick={() => navigate('/settings/profile')}
            className="flex-shrink-0 mb-2 flex items-center gap-1.5 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-full text-white text-xs font-bold transition-colors">
            <Icon name="edit" size={13} /> Chỉnh sửa
          </button>
        </div>
      </motion.div>

      {/* Content area — overlaps banner */}
      <div className="max-w-3xl mx-auto px-5 md:px-8 -mt-8 pb-8 space-y-5">
        {/* Toggles */}
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="space-y-4">
            {!isElder && <PushToggle />}
            <HealthSharingToggle />
          </div>
          <div className="space-y-4">
            {!isElder && <DigestToggle />}
            {!isElder && <AiSettingsCard />}
          </div>
        </motion.div>

        {/* Sections List */}
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.18 } } }}
        >
          {sections.map(sec => (
            <motion.div
              key={sec.title}
              variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] } } }}
              className="space-y-2.5"
            >
            <h2 className="text-xs font-extrabold text-ink-soft uppercase tracking-[0.12em] ml-1 pl-2 border-l-2 border-primary/60">{sec.title}</h2>
            <Card padding="none" className="bg-surface overflow-hidden border border-border/60">
              {sec.items.map((item, i) => (
                <motion.button
                  key={item.label}
                  onClick={item.action ?? (() => item.to && navigate(item.to))}
                  whileHover={item.to && !item.danger ? { x: 2, backgroundColor: 'var(--color-warm-50, #FFF5EC)' } : undefined}
                  transition={{ duration: 0.15 }}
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
                    <Badge color={
                      item.badge === 'Bật' ? 'green'
                      : item.badge === 'Tắt' ? 'gray'
                      : item.badge === 'Miễn phí' ? 'gray'
                      : item.badge === 'BASIC' ? 'blue'
                      : item.badge === 'PREMIUM' ? 'purple'
                      : 'yellow'
                    }>
                      {item.badge}
                    </Badge>
                  )}
                  {!item.danger && item.to && (
                    <motion.span
                      className="text-muted text-lg font-bold select-none leading-none"
                      whileHover={{ x: 3 }}
                      transition={{ duration: 0.15 }}
                    >›</motion.span>
                  )}
                </motion.button>
              ))}
            </Card>
            </motion.div>
          ))}
        </motion.div>

        <p className="text-xs text-center font-bold text-muted uppercase tracking-widest pt-2">Golden Memories v1.0.0</p>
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
    </div>
  )
}
