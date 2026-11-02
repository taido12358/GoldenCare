import { useEffect, useState } from 'react'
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

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2.5 text-center">
      <p className="text-[22px] font-bold text-ink leading-none">{fmt(value)}</p>
      <p className="text-xs font-medium text-ink-soft mt-1">{label}</p>
    </div>
  )
}

export function AdminUserDetailDrawer({ user, onClose }: Props) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'overview' | 'visits'>('overview')

  useEffect(() => {
    if (!user) { setDetail(null); return }
    setLoading(true); setError(''); setDetail(null); setTab('overview')
    adminService.getUserDetail(user.id)
      .then(r => setDetail(r.data.data))
      .catch(() => setError('Không tải được chi tiết người dùng.'))
      .finally(() => setLoading(false))
  }, [user])

  if (!user) return null

  const tabCls = (active: boolean) =>
    `px-4 py-2 text-sm font-semibold rounded-full transition-colors ${active ? 'bg-primary text-white' : 'text-ink-soft hover:bg-warm-50'}`

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 z-40"
        onClick={onClose}
        aria-hidden
      />

      {/* Drawer */}
      <aside
        className="fixed right-0 top-0 h-full w-full max-w-[480px] bg-bg shadow-2xl z-50 flex flex-col overflow-hidden"
        aria-label="Chi tiết người dùng"
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border flex-shrink-0">
          <Avatar src={user.avatar_url} name={user.name} size="md" />
          <div className="flex-1 min-w-0">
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
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-warm-100 text-ink-soft flex-shrink-0"
          >
            <Icon name="x" size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-5 py-3 border-b border-border flex-shrink-0">
          <button className={tabCls(tab === 'overview')} onClick={() => setTab('overview')}>Tổng quan</button>
          <button className={tabCls(tab === 'visits')} onClick={() => setTab('visits')}>Lịch sử truy cập</button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {loading && (
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <div className="grid grid-cols-3 gap-2">
                {[0,1,2,3,4,5].map(i => <Skeleton key={i} className="h-16" />)}
              </div>
              <Skeleton className="h-32 w-full" />
            </div>
          )}

          {error && <p className="text-danger text-sm font-semibold">{error}</p>}

          {!loading && detail && tab === 'overview' && (
            <>
              {/* Thông tin liên hệ */}
              <section>
                <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">Liên hệ</h2>
                <div className="space-y-1 text-sm">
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
                      <span className="text-ink-soft">Hoạt động gần nhất: <strong className="text-ink">{detail.user.last_active_at}</strong></span>
                    </p>
                  )}
                </div>
              </section>

              {/* Số liệu nội dung */}
              <section>
                <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">Nội dung đã tạo</h2>
                <div className="grid grid-cols-3 gap-2">
                  <StatTile label="Kỷ niệm" value={detail.counts.memories ?? 0} />
                  <StatTile label="Ảnh" value={detail.counts.photos ?? 0} />
                  <StatTile label="Lời chúc" value={detail.counts.greetings ?? 0} />
                  <StatTile label="Sự kiện lịch" value={detail.counts.events ?? 0} />
                  <StatTile label="Ghi sức khoẻ" value={detail.counts.health_records ?? 0} />
                  <StatTile label="Cân nặng / BMI" value={detail.counts.bmi_records ?? 0} />
                </div>
              </section>

              {/* Gia đình tham gia */}
              <section>
                <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">
                  Gia đình tham gia ({detail.families.length})
                </h2>
                {detail.families.length === 0 ? (
                  <p className="text-sm text-ink-soft">Chưa ở trong gia đình nào.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.families.map(f => (
                      <div key={f.id} className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5 gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-ink truncate">{f.name}</p>
                          <p className="text-xs text-ink-soft">{FAMILY_ROLE_LABEL[f.role] ?? f.role} · Tham gia {f.joined_at}</p>
                        </div>
                        {f.plan && (
                          <Badge color={f.plan === 'family_plus' ? 'green' : f.plan === 'premium' ? 'blue' : f.plan === 'basic' || f.plan === 'free' ? 'yellow' : 'gray'}>
                            {planLabel(f.plan)}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {!loading && detail && tab === 'visits' && (
            <section>
              <h2 className="text-xs font-bold text-primary uppercase tracking-wide mb-2">
                30 ngày gần nhất ({detail.recent_visits.length} lượt)
              </h2>
              {detail.recent_visits.length === 0 ? (
                <p className="text-sm text-ink-soft">Không có lượt truy cập nào trong 30 ngày qua.</p>
              ) : (
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-xs min-w-[360px]">
                    <thead>
                      <tr className="text-left text-ink-faint border-b border-border">
                        <th className="pb-2 pr-3 font-semibold">Thời gian</th>
                        <th className="pb-2 pr-3 font-semibold">Nền tảng</th>
                        <th className="pb-2 pr-3 font-semibold">Loại</th>
                        <th className="pb-2 font-semibold">Trang</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.recent_visits.map((v, i) => (
                        <tr key={i} className="border-b border-border/40">
                          <td className="py-1.5 pr-3 text-ink-soft whitespace-nowrap">{v.at}</td>
                          <td className="py-1.5 pr-3">
                            <Badge color={v.platform === 'web' ? 'blue' : 'green'}>{v.platform}</Badge>
                          </td>
                          <td className="py-1.5 pr-3 text-ink-soft">{v.kind === 'visit' ? 'Mở app' : 'Thao tác'}</td>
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
