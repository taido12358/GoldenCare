import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'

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

  const sections: { title: string; items: SettingItem[] }[] = [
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
    <div className="page-container space-y-6">
      <h1 className="text-2xl font-bold text-ink">Cài đặt</h1>

      {/* Profile card */}
      <Card className="flex items-center gap-4">
        <Avatar src={user?.avatar_url} name={user?.name} size="lg" />
        <div>
          <p className="font-semibold text-ink">{user?.name}</p>
          <p className="text-sm text-muted">{user?.phone}</p>
          <p className="text-xs text-muted mt-0.5">{user?.role === 'elder' ? '👴 Ông bà' : '👨‍💼 Con cháu'}</p>
        </div>
      </Card>

      {sections.map(sec => (
        <div key={sec.title}>
          <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2 px-1">{sec.title}</p>
          <Card padding="none">
            {sec.items.map((item, i) => (
              <button key={item.label} onClick={item.action ?? (() => item.to && navigate(item.to))}
                className={`w-full flex items-center gap-3 px-4 py-3.5 hover:bg-bg transition-colors text-left ${i > 0 ? 'border-t border-border' : ''} ${i === 0 ? 'rounded-t-2xl' : ''} ${i === sec.items.length - 1 ? 'rounded-b-2xl' : ''}`}>
                <span className="text-xl">{item.icon}</span>
                <span className={`flex-1 text-sm font-medium ${item.danger ? 'text-danger' : 'text-ink'}`}>{item.label}</span>
                {item.badge && <Badge color="blue">{item.badge}</Badge>}
                {!item.danger && <span className="text-muted text-xs">›</span>}
              </button>
            ))}
          </Card>
        </div>
      ))}

      <p className="text-xs text-center text-muted">Golden Memories v1.0.0</p>
    </div>
  )
}
