import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { PageHeader } from '../../components/PageHeader'

interface SettingItem { label: string; icon: string; to?: string; action?: () => void; danger?: boolean; badge?: string }

export default function SettingsPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()

  const handleLogout = async () => {
    if (!confirm('Đăng xuất?')) return
    try { await authService.logout() } catch { /* ignore */ }
    logout(); clearFamily(); navigate('/login')
  }

  // Ông bà (role: elder) không bao giờ thấy thông báo thanh toán/dung lượng
  // (gói đăng ký, lịch sử giao dịch) hay quản lý thành viên — chỉ hồ sơ cá nhân.
  const isElder = user?.role === 'elder'

  const sections: { title: string; items: SettingItem[] }[] = isElder
    ? [
        {
          title: 'Tài khoản',
          items: [
            { label: 'Hồ sơ cá nhân', icon: '👤', to: '/settings/profile' },
          ],
        },
        {
          title: 'Ứng dụng',
          items: [
            { label: 'Đăng xuất', icon: '🚪', action: handleLogout, danger: true },
          ],
        },
      ]
    : [
        {
          title: 'Tài khoản',
          items: [
            { label: 'Hồ sơ cá nhân', icon: '👤', to: '/settings/profile' },
            { label: 'Gói đăng ký', icon: '💎', to: '/subscription', badge: (currentFamily?.subscription_plan ?? 'free').toUpperCase() },
            { label: 'Lịch sử giao dịch', icon: '🧾', to: '/subscription/history' },
          ],
        },
        {
          title: 'Gia đình',
          items: [
            { label: 'Thành viên', icon: '👨‍👩‍👧', to: '/settings/members' },
          ],
        },
        {
          title: 'Ứng dụng',
          items: [
            { label: 'Chính sách bảo mật', icon: '🔒', to: '/privacy' },
            { label: 'Đăng xuất', icon: '🚪', action: handleLogout, danger: true },
          ],
        },
      ]

  return (
    <div className="page-container space-y-8 animate-fade-in">
      <PageHeader
        variant="hero"
        icon="⚙️"
        eyebrow="Tùy chỉnh"
        title="Cài đặt"
        subtitle="Quản lý tài khoản cá nhân, thông tin gia đình và cấu hình ứng dụng"
      />

      {/* Profile Card */}
      <Card padding="lg" className="bg-wood-soft flex items-center gap-5 border border-border/60 hover-lift">
        <Avatar src={user?.avatar_url} name={user?.name} size="lg" className="ring-4 ring-primary/10" />
        <div className="space-y-1">
          <h3 className="text-xl font-extrabold text-ink leading-tight">{user?.name}</h3>
          {(user?.phone || user?.email) && (
            <p className="text-sm font-bold text-ink-soft">{user?.phone ? `📞 ${user.phone}` : `✉️ ${user?.email}`}</p>
          )}
          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
            user?.role === 'elder' ? 'bg-secondary-light text-secondary-dark border border-secondary/20' : 'bg-primary-light text-primary border border-primary-light/50'
          }`}>
            {user?.role === 'elder' ? '👵 Chế độ Ông bà' : '🧑 Chế độ Con cháu'}
          </span>
        </div>
      </Card>

      {/* Sections List */}
      <div className="space-y-6">
        {sections.map(sec => (
          <div key={sec.title} className="space-y-2.5">
            <h2 className="text-xs font-bold text-muted uppercase tracking-wider ml-1">{sec.title}</h2>
            <Card padding="none" className="bg-wood-soft overflow-hidden border border-border/60">
              {sec.items.map((item, i) => (
                <button 
                  key={item.label} 
                  onClick={item.action ?? (() => item.to && navigate(item.to))}
                  className={`w-full flex items-center gap-4 px-5 py-4 hover:bg-warm-50 transition-all text-left cursor-pointer ${
                    i > 0 ? 'border-t border-warm-200' : ''
                  }`}
                >
                  <span className="text-2xl filter drop-shadow-sm">{item.icon}</span>
                  <span className={`flex-1 text-sm font-bold ${item.danger ? 'text-danger' : 'text-ink-soft'}`}>
                    {item.label}
                  </span>
                  {item.badge && (
                    <Badge color={item.badge.toLowerCase() === 'free' ? 'blue' : 'yellow'}>
                      {item.badge}
                    </Badge>
                  )}
                  {!item.danger && (
                    <span className="text-muted text-lg font-bold select-none leading-none">›</span>
                  )}
                </button>
              ))}
            </Card>
          </div>
        ))}
      </div>

      <p className="text-xs text-center font-bold text-muted uppercase tracking-widest pt-4">Golden Memories v1.0.0</p>
    </div>
  )
}
