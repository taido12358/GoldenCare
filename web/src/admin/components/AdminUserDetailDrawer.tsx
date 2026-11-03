import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Icon } from '../../components/Icon'
import { Skeleton } from '../../components/Skeleton'
import { adminService, type AdminUser, type AdminUserDetail } from '../adminService'
import { fmt, planLabel } from '../adminUtils'

const ROLE_LABEL: Record<string, string> = {
  elder: 'Người thân lớn tuổi',
  parent: 'Bố mẹ',
  grandchild: 'Con cháu',
}

const FAMILY_ROLE_LABEL: Record<string, string> = {
  admin: 'Quản trị viên',
  elder: 'Người thân lớn tuổi',
  parent: 'Bố mẹ',
  grandchild: 'Con cháu',
  member: 'Thành viên',
}

const PATH_LABEL: Record<string, string> = {
  '/home': 'Trang chủ',
  '/elder-home': 'Trang chủ ông bà',
  '/photos': 'Ảnh & kỷ niệm',
  '/calendar': 'Lịch',
  '/greetings': 'Lời chúc',
  '/greetings/family': 'Tin nhắn gia đình',
  '/health': 'Sức khoẻ',
  '/family-tree': 'Cây gia phả',
  '/settings': 'Cài đặt',
  '/assistant': 'Hỏi trợ lý',
  '/story': 'Kể chuyện',
}

function pathLabel(path: string | null): string {
  if (!path) return 'Không rõ'
  return PATH_LABEL[path] ?? path
}

interface Props {
  user: AdminUser | null
  onClose: () => void
}

// Tile số liệu với animation theo index (stagger)
function StatTile({ label, value, index }: { label: string; value: number; index: number }) {
  return (
    <div
      className="rounded-xl border border-border bg-surface px-3 py-2.5 text-center animate-scale-in group hover:border-primary/40 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5"
      style={{ animationDelay: `${80 + index * 55}ms`, opacity: 0 }}
    >
      <p
        className="text-[22px] font-bold text-ink leading-none animate-number-pop group-hover:text-primary transition-colors duration-200"
        style={{ animationDelay: `${120 + index * 55}ms`, opacity: 0 }}
      >
        {fmt(value)}
      </p>
      <p className="text-xs font-medium text-ink-soft mt-1">{label}</p>
    </div>
  )
}

export function AdminUserDetailDrawer({ user, onClose }: Props) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'overview' | 'visits'>('overview')
  // Để animate tab switch
  const [tabKey, setTabKey] = useState(0)

  // Đóng bằng Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Khoá scroll body khi drawer mở
  useEffect(() => {
    document.body.style.overflow = user ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [user])

  useEffect(() => {
    if (!user) { setDetail(null); return }
    setLoading(true); setError(''); setDetail(null); setTab('overview'); setTabKey(k => k + 1)
    adminService.getUserDetail(user.id)
      .then(r => setDetail(r.data.data))
      .catch(() => setError('Không tải được chi tiết người dùng.'))
      .finally(() => setLoading(false))
  }, [user])

  const switchTab = (t: 'overview' | 'visits') => {
    if (t === tab) return
    setTab(t)
    setTabKey(k => k + 1)
  }

  if (!user) return null

  const tabBtnCls = (active: boolean) =>
    `px-4 py-1.5 text-sm font-semibold rounded-full transition-all duration-200 ${
      active
        ? 'bg-primary text-white shadow-sm scale-[1.03]'
        : 'text-ink-soft hover:bg-warm-100 hover:text-ink'
    }`

  return (
    <>
      {/* Backdrop với fade-in */}
      <div
        className="fixed inset-0 bg-black/35 z-40 animate-backdrop-in backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />

      {/* Drawer panel — slide in từ phải với spring easing */}
      <aside
        className="fixed right-0 top-0 h-full w-full max-w-[480px] bg-bg shadow-2xl z-50 flex flex-col overflow-hidden animate-drawer-in"
        aria-label="Chi tiết người dùng"
      >
        {/* Header — fade in sau drawer */}
        <div
          className="flex items-center gap-3 px-5 py-4 border-b border-border flex-shrink-0 animate-fade-in"
          style={{ animationDelay: '120ms', opacity: 0 }}
        >
          <div className="animate-scale-in" style={{ animationDelay: '150ms', opacity: 0 }}>
            <Avatar src={user.avatar_url} name={user.name} size="md" />
          </div>
          <div className="flex-1 min-w-0 animate-slide-up" style={{ animationDelay: '160ms', opacity: 0 }}>
            <p className="font-bold text-ink truncate flex items-center gap-1.5 flex-wrap">
              {user.name ?? '(Chưa đặt tên)'}
              {!!user.is_demo && <Badge color="purple">Demo</Badge>}
              {!!user.is_locked && <Badge color="red">Đã khoá</Badge>}
            </p>
            <p className="text-xs text-ink-soft mt-0.5">
              {ROLE_LABEL[user.role ?? ''] ?? 'Con cháu'} · Tham gia {user.created_at}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-warm-100 text-ink-soft flex-shrink-0 transition-all duration-150 hover:scale-110 hover:rotate-90 active:scale-95"
          >
            <Icon name="x" size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex gap-1 px-5 py-3 border-b border-border flex-shrink-0 animate-slide-up"
          style={{ animationDelay: '180ms', opacity: 0 }}
        >
          <button className={tabBtnCls(tab === 'overview')} onClick={() => switchTab('overview')}>Tổng quan</button>
          <button className={tabBtnCls(tab === 'visits')} onClick={() => switchTab('visits')}>Lịch sử truy cập</button>
        </div>

        {/* Body — scroll */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

          {loading && (
            <div className="space-y-3 animate-fade-in">
              <Skeleton className="h-8 w-full" />
              <div className="grid grid-cols-3 gap-2">
                {[0,1,2,3,4,5].map(i => <Skeleton key={i} className="h-16" />)}
              </div>
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}

          {error && (
            <p className="text-danger text-sm font-semibold animate-slide-up">{error}</p>
          )}

          {/* Tab content — re-animates on tab switch via key */}
          {!loading && detail && tab === 'overview' && (
            <div key={`overview-${tabKey}`} className="space-y-5">

              {/* Liên hệ */}
              <section
                className="animate-slide-up"
                style={{ animationDelay: '0ms', opacity: 0 }}
              >
                <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">Liên hệ</h2>
                <div className="space-y-1.5 text-sm">
                  {detail.user.phone && (
                    <p className="flex items-center gap-2">
                      <Icon name="phone" size={15} className="text-ink-soft" />
                      <span className="font-medium text-ink">{detail.user.phone}</span>
                    </p>
                  )}
                  {detail.user.email && (
                    <p className="flex items-center gap-2">
                      <Icon name="envelope" size={15} className="text-ink-soft" />
                      <span className="font-medium text-ink truncate">{detail.user.email}</span>
                    </p>
                  )}
                  {detail.user.last_active_at && (
                    <p className="flex items-center gap-2">
                      <Icon name="clock" size={15} className="text-ink-soft" />
                      <span className="text-ink-soft">
                        Hoạt động gần nhất: <strong className="text-ink">{detail.user.last_active_at}</strong>
                      </span>
                    </p>
                  )}
                </div>
              </section>

              {/* Số liệu — stagger từng tile */}
              <section
                className="animate-slide-up"
                style={{ animationDelay: '40ms', opacity: 0 }}
              >
                <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">Nội dung đã tạo</h2>
                <div className="grid grid-cols-3 gap-2">
                  <StatTile label="Kỷ niệm"     value={detail.counts.memories      ?? 0} index={0} />
                  <StatTile label="Ảnh"          value={detail.counts.photos        ?? 0} index={1} />
                  <StatTile label="Lời chúc"     value={detail.counts.greetings     ?? 0} index={2} />
                  <StatTile label="Sự kiện lịch" value={detail.counts.events        ?? 0} index={3} />
                  <StatTile label="Ghi sức khoẻ" value={detail.counts.health_records ?? 0} index={4} />
                  <StatTile label="Cân nặng/BMI" value={detail.counts.bmi_records   ?? 0} index={5} />
                </div>
              </section>

              {/* Gia đình */}
              <section
                className="animate-slide-up"
                style={{ animationDelay: '80ms', opacity: 0 }}
              >
                <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">
                  Gia đình tham gia ({detail.families.length})
                </h2>
                {detail.families.length === 0 ? (
                  <p className="text-sm text-ink-soft">Chưa ở trong gia đình nào.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.families.map((f, i) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5 gap-2 animate-slide-right hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
                        style={{ animationDelay: `${100 + i * 50}ms`, opacity: 0 }}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-ink truncate">{f.name}</p>
                          <p className="text-xs text-ink-soft">
                            {FAMILY_ROLE_LABEL[f.role] ?? f.role} · Tham gia {f.joined_at}
                          </p>
                        </div>
                        {f.plan && (
                          <Badge color={
                            f.plan === 'family_plus' ? 'green' :
                            f.plan === 'premium'     ? 'blue'  :
                            f.plan === 'basic' || f.plan === 'free' ? 'yellow' : 'gray'
                          }>
                            {planLabel(f.plan)}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Tab lịch sử truy cập */}
          {!loading && detail && tab === 'visits' && (
            <section key={`visits-${tabKey}`}>
              <h2
                className="text-xs font-bold text-primary uppercase tracking-wide mb-2 animate-fade-in"
                style={{ animationDelay: '0ms', opacity: 0 }}
              >
                30 ngày gần nhất ({detail.recent_visits.length} lượt)
              </h2>
              {detail.recent_visits.length === 0 ? (
                <p className="text-sm text-ink-soft animate-fade-in">
                  Không có lượt truy cập nào trong 30 ngày qua.
                </p>
              ) : (
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-xs min-w-[360px]">
                    <thead>
                      <tr
                        className="text-left text-ink-faint border-b border-border animate-fade-in"
                        style={{ animationDelay: '20ms', opacity: 0 }}
                      >
                        <th className="pb-2 pr-3 font-semibold">Thời gian</th>
                        <th className="pb-2 pr-3 font-semibold">Nền tảng</th>
                        <th className="pb-2 pr-3 font-semibold">Loại</th>
                        <th className="pb-2 font-semibold">Trang</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.recent_visits.map((v, i) => (
                        <tr
                          key={i}
                          className="border-b border-border/40 animate-fade-in hover:bg-warm-50 transition-colors duration-150"
                          // Stagger tối đa 600ms (tránh chờ quá lâu với 100 dòng)
                          style={{ animationDelay: `${Math.min(30 + i * 18, 600)}ms`, opacity: 0 }}
                        >
                          <td className="py-1.5 pr-3 text-ink-soft whitespace-nowrap">{v.at}</td>
                          <td className="py-1.5 pr-3">
                            <Badge color={v.platform === 'web' ? 'blue' : 'green'}>{v.platform}</Badge>
                          </td>
                          <td className="py-1.5 pr-3 text-ink-soft">
                            {v.kind === 'visit' ? 'Mở app' : 'Thao tác'}
                          </td>
                          <td className="py-1.5 text-ink font-medium">{pathLabel(v.path)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    </>
  )
}
