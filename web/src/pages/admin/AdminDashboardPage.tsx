import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Avatar } from '../../components/Avatar'
import { PageLoader } from '../../components/Spinner'
import { BarChart } from '../../components/Charts'
import { CountUp } from '../../components/CountUp'
import { Icon } from '../../components/Icon'
import { toast } from '../../store/useToastStore'
import {
  adminService,
  type AdminOverview, type AdminSeriesPoint, type AdminUser, type AdminFamily,
} from '../../services/adminService'
import { useAuthStore } from '../../store/useAuthStore'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { PLANS } from '../../config/constants'

// Bug thật: PLAN_LABELS cũ tự định nghĩa riêng { free: 'Miễn phí', ... }, lệch hẳn với PLANS dùng
// ở mọi nơi khác trong app (PLANS.free.label = 'BASIC' — gói Basic TRẢ PHÍ 129.000đ/tháng, xem
// PLAN_META ở server/subscription.ts). Không có "gói miễn phí" thật nào trong app này — plan='free'
// chỉ là ID nội bộ lịch sử. Dùng chung PLANS để tên gói hiển thị nhất quán toàn app.
function planLabel(planId: string | null): string {
  return Object.values(PLANS).find(p => p.id === planId)?.label ?? (planId ?? '—')
}

function fmt(n: number) { return n.toLocaleString('vi-VN') }

function fmtBytes(bytes: number): string {
  if (!bytes) return '0 MB'
  const gb = bytes / 1024 ** 3
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  return `${(bytes / 1024 ** 2).toFixed(0)} MB`
}

/** "2026-07-08" → "8/7" cho nhãn trục biểu đồ */
function dayLabel(date: string): string {
  const [, m, d] = date.split('-')
  return `${parseInt(d)}/${parseInt(m)}`
}

interface StatTileProps { icon: string; label: string; value: ReactNode; sub?: string; tone?: string }

function StatTile({ icon, label, value, sub, tone = 'bg-primary-light' }: StatTileProps) {
  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl ${tone} flex items-center justify-center text-2xl flex-shrink-0`}>{icon}</div>
      <div className="min-w-0">
        <p className="font-display text-2xl font-bold text-ink leading-tight">{value}</p>
        <p className="text-xs font-semibold text-muted mt-0.5 truncate">{label}</p>
        {sub && <p className="text-[11px] font-medium text-success mt-0.5">{sub}</p>}
      </div>
    </Card>
  )
}

export default function AdminDashboardPage() {
  const myId = useAuthStore(s => s.user?.id)
  // Chỉ full admin (is_admin) mới thấy nút khoá/cấp quyền — người chỉ có can_view_reports xem được
  // toàn bộ báo cáo/danh sách ở trang này nhưng không thao tác được (server cũng chặn riêng, đây
  // chỉ là UX không hiện nút vô dụng).
  const myIsFullAdmin = useAuthStore(s => s.user?.is_admin)
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [series, setSeries] = useState<AdminSeriesPoint[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [families, setFamilies] = useState<AdminFamily[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)   // id user đang thao tác
  const [error, setError] = useState('')

  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — gõ nhanh trước đây có
  // thể khiến kết quả của từ khoá CŨ hiện đè lên kết quả của từ khoá MỚI.
  const requestSeqRef = useRef(0)

  // Bug thật: trước đây lỗi mạng ở đây bị nuốt ở nơi gọi (.catch(() => {})) mà không xoá `users` cũ
  // — gõ từ khoá mới rồi request đó lỗi sẽ để nguyên danh sách của từ khoá TRƯỚC hiển thị, trông
  // như đang khớp với từ khoá mới vừa gõ.
  const loadUsers = useCallback(async (q: string) => {
    const seq = ++requestSeqRef.current
    try {
      const { data } = await adminService.getUsers(q)
      if (seq === requestSeqRef.current) setUsers(data.data.users)
    } catch {
      if (seq === requestSeqRef.current) setUsers([])
    }
  }, [])

  useEffect(() => {
    Promise.all([adminService.getOverview(), adminService.getTimeseries(14), adminService.getUsers(), adminService.getFamilies()])
      .then(([ov, ts, us, fa]) => {
        setOverview(ov.data.data)
        setSeries(ts.data.data.series)
        setUsers(us.data.data.users)
        setFamilies(fa.data.data.families)
      })
      .catch(() => setError('Không tải được dữ liệu quản trị.'))
      .finally(() => setLoading(false))
  }, [])

  // Tìm kiếm người dùng (debounce 400ms)
  const debouncedSearch = useDebouncedValue(search, 400)
  useEffect(() => {
    loadUsers(debouncedSearch)
  }, [debouncedSearch, loadUsers])

  const toggleUser = async (u: AdminUser, patch: { is_locked?: boolean; is_admin?: boolean; can_view_reports?: boolean }) => {
    const who = u.name ?? u.phone ?? u.email
    const action = patch.is_locked !== undefined
      ? (patch.is_locked ? `Khóa tài khoản "${who}"?` : `Mở khóa tài khoản "${who}"?`)
      : patch.is_admin !== undefined
      ? (patch.is_admin ? `Cấp quyền quản trị hệ thống cho "${who}"?` : `Thu quyền quản trị của "${who}"?`)
      : (patch.can_view_reports ? `Cấp quyền xem báo cáo cho "${who}"?` : `Thu quyền xem báo cáo của "${who}"?`)
    if (!confirm(action)) return
    setBusy(u.id)
    try {
      await adminService.updateUser(u.id, patch)
      await loadUsers(search)
    } catch {
      toast.error('Thao tác thất bại. Vui lòng thử lại.')
    } finally {
      setBusy(null)
    }
  }

  const visitBars = useMemo(
    () => series.map((p, i) => ({ label: dayLabel(p.date), value: p.web_visits + p.app_visits, highlight: i === series.length - 1 })),
    [series])
  const newUserBars = useMemo(
    () => series.map((p, i) => ({ label: dayLabel(p.date), value: p.new_users, highlight: i === series.length - 1 })),
    [series])
  const activeBars = useMemo(
    () => series.map((p, i) => ({ label: dayLabel(p.date), value: p.active_users, highlight: i === series.length - 1 })),
    [series])

  if (loading) return <PageLoader />

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        variant="hero"
        icon={<Icon name="shield" size={26} />}
        eyebrow="QUẢN TRỊ HỆ THỐNG"
        title="Bảng điều khiển"
        subtitle="Thống kê sử dụng và quản lý người dùng toàn hệ thống Golden Memories"
      />

      {error && <Card padding="md" className="text-danger font-semibold">{error}</Card>}

      {overview && (
        <>
          {/* Người dùng & truy cập */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile icon="👥" label="Tổng người dùng" value={<CountUp value={overview.users.total} />}
              sub={overview.users.new_7d > 0 ? `+${fmt(overview.users.new_7d)} trong 7 ngày` : undefined} />
            <StatTile icon="🟢" label="Hoạt động 7 ngày qua" value={<CountUp value={overview.users.active_7d} />} tone="bg-success-light" />
            <StatTile icon="🌐" label="Lượt vào web (7 ngày)" value={<CountUp value={overview.visits.web_7d} />}
              sub={`Hôm nay: ${fmt(overview.visits.web_today)}`} tone="bg-info-light" />
            <StatTile icon="📱" label="Người dùng app (7 ngày)" value={<CountUp value={overview.visits.app_users_7d} />} tone="bg-secondary-light" />
          </div>

          {/* Nội dung & gia đình */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile icon="🏡" label="Gia đình" value={<CountUp value={overview.families.total} />} />
            <StatTile icon="📸" label="Kỷ niệm / Ảnh" value={`${fmt(overview.content.memories)} / ${fmt(overview.content.photos)}`} tone="bg-secondary-light" />
            <StatTile icon="💌" label="Lời chúc đã gửi" value={<CountUp value={overview.content.greetings} />} tone="bg-danger-light" />
            <StatTile icon="💾" label="Dung lượng đã dùng" value={fmtBytes(overview.content.storage_bytes)} tone="bg-info-light" />
          </div>
        </>
      )}

      {/* Biểu đồ 14 ngày */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card padding="md">
          <p className="font-bold text-ink mb-3">🌐 Lượt truy cập (web + app)</p>
          <BarChart data={visitBars} color="bg-info" height={120} />
        </Card>
        <Card padding="md">
          <p className="font-bold text-ink mb-3">🟢 Người dùng hoạt động / ngày</p>
          <BarChart data={activeBars} color="bg-success" height={120} />
        </Card>
        <Card padding="md">
          <p className="font-bold text-ink mb-3">✨ Người dùng mới / ngày</p>
          <BarChart data={newUserBars} height={120} />
        </Card>
      </div>

      {/* Quản lý người dùng */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="font-bold text-ink text-lg">👥 Người dùng ({fmt(users.length)})</p>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="🔍 Tìm theo tên, SĐT, email..."
            className="w-full sm:w-72 px-4 py-2.5 rounded-2xl border border-border bg-surface text-sm font-medium focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary"
          />
        </div>

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-xs font-bold text-muted uppercase border-b border-border">
                <th className="py-2.5 pr-3">Người dùng</th>
                <th className="py-2.5 pr-3">Liên hệ</th>
                <th className="py-2.5 pr-3">Vai trò</th>
                <th className="py-2.5 pr-3">Gia đình</th>
                <th className="py-2.5 pr-3">Hoạt động gần nhất</th>
                <th className="py-2.5">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className={`border-b border-border/50 ${u.is_locked ? 'opacity-60' : ''}`}>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={u.avatar_url} name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-bold text-ink truncate flex items-center gap-1.5">
                          {u.name ?? '(Chưa đặt tên)'}
                          {!!u.is_admin && <Badge color="purple">🛡️ Admin</Badge>}
                          {!u.is_admin && !!u.can_view_reports && <Badge color="blue">📊 Xem báo cáo</Badge>}
                          {!!u.is_locked && <Badge color="red">Đã khóa</Badge>}
                        </p>
                        <p className="text-xs text-muted">Tham gia {u.created_at}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-ink-soft font-medium">
                    {u.phone && <p>{u.phone}</p>}
                    {u.email && <p className="truncate max-w-[180px]">{u.email}</p>}
                  </td>
                  <td className="py-3 pr-3">
                    <Badge color={u.role === 'elder' ? 'yellow' : 'blue'}>{u.role === 'elder' ? '👴 Ông bà' : '🧑 Con cháu'}</Badge>
                  </td>
                  <td className="py-3 pr-3 font-semibold text-ink-soft">{u.family_count}</td>
                  <td className="py-3 pr-3 text-xs font-medium text-muted">{u.last_active_at ?? '—'}</td>
                  <td className="py-3">
                    {u.id === myId ? (
                      <span className="text-xs font-semibold text-muted">Bạn</span>
                    ) : !myIsFullAdmin ? (
                      <span className="text-xs font-semibold text-muted">Chỉ xem</span>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          disabled={busy === u.id}
                          onClick={() => toggleUser(u, { is_locked: !u.is_locked })}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                            u.is_locked
                              ? 'bg-success-light text-success hover:bg-success/20'
                              : 'bg-danger-light text-danger hover:bg-danger/20'
                          }`}
                        >
                          {u.is_locked ? 'Mở khóa' : 'Khóa'}
                        </button>
                        <button
                          disabled={busy === u.id}
                          onClick={() => toggleUser(u, { is_admin: !u.is_admin })}
                          className="px-2.5 py-1 rounded-xl text-xs font-bold bg-warm-100 text-ink-soft hover:bg-primary-light hover:text-primary transition-colors disabled:opacity-50"
                        >
                          {u.is_admin ? 'Thu admin' : 'Cấp admin'}
                        </button>
                        {/* Admin đầy đủ (is_admin) đã có sẵn quyền xem báo cáo — nút này chỉ có ý
                            nghĩa với người CHƯA là admin đầy đủ (cấp riêng quyền chỉ-xem-báo-cáo). */}
                        {!u.is_admin && (
                          <button
                            disabled={busy === u.id}
                            onClick={() => toggleUser(u, { can_view_reports: !u.can_view_reports })}
                            className="px-2.5 py-1 rounded-xl text-xs font-bold bg-warm-100 text-ink-soft hover:bg-info-light hover:text-info transition-colors disabled:opacity-50"
                          >
                            {u.can_view_reports ? 'Thu xem báo cáo' : 'Cấp xem báo cáo'}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-muted font-medium">Không tìm thấy người dùng nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Gia đình */}
      <Card padding="md" className="space-y-4">
        <p className="font-bold text-ink text-lg">🏡 Gia đình ({fmt(families.length)})</p>
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs font-bold text-muted uppercase border-b border-border">
                <th className="py-2.5 pr-3">Tên gia đình</th>
                <th className="py-2.5 pr-3">Thành viên</th>
                <th className="py-2.5 pr-3">Gói</th>
                <th className="py-2.5 pr-3">Dung lượng</th>
                <th className="py-2.5">Ngày tạo</th>
              </tr>
            </thead>
            <tbody>
              {families.map(f => {
                // Đang trả phí = có expires_at trong tương lai (checkout thật luôn set +30 ngày) —
                // KHÔNG dùng plan!=='free' (xem ghi chú planLabel phía trên): 1 gia đình vừa trả
                // 129.000đ cho gói Basic vẫn có plan='free', trước đây hiện sai thành "Miễn phí"
                // màu xám giống hệt gia đình chưa từng trả đồng nào.
                const isPaying = !!f.expires_at && new Date(f.expires_at) > new Date()
                return (
                <tr key={f.id} className="border-b border-border/50">
                  <td className="py-3 pr-3 font-bold text-ink">{f.name}</td>
                  <td className="py-3 pr-3 font-semibold text-ink-soft">{f.member_count}</td>
                  <td className="py-3 pr-3">
                    <Badge color={isPaying ? 'yellow' : 'gray'}>
                      {isPaying ? '👑 ' : ''}{planLabel(f.plan)}
                    </Badge>
                  </td>
                  <td className="py-3 pr-3 text-xs font-semibold text-ink-soft">
                    {fmtBytes(Number(f.storage_used_bytes ?? 0))} / {fmtBytes(Number(f.storage_limit_bytes ?? 0))}
                  </td>
                  <td className="py-3 text-xs font-medium text-muted">{f.created_at}</td>
                </tr>
                )
              })}
              {families.length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-muted font-medium">Chưa có gia đình nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
