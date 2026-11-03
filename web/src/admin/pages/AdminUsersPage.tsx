import { useCallback, useEffect, useRef, useState } from 'react'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { ConfirmModal } from '../../components/ConfirmModal'
import { toast } from '../../store/useToastStore'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { adminService, type AdminUser, type AdminUserQuery } from '../adminService'
import { fmt } from '../adminUtils'
import { useAdminAuth } from '../adminAuthStore'
import { AdminUserDetailDrawer } from '../components/AdminUserDetailDrawer'

type SortKey = NonNullable<AdminUserQuery['sort']>
interface Filters {
  kind: NonNullable<AdminUserQuery['kind']>
  role: NonNullable<AdminUserQuery['role']>
  locked: NonNullable<AdminUserQuery['locked']>
  plan: NonNullable<AdminUserQuery['plan']>
  active: NonNullable<AdminUserQuery['active']>
}
const NO_FILTERS: Filters = { kind: '', role: '', locked: '', plan: '', active: '' }
const PAGE_SIZES = [7, 10, 20, 50, 100]
const DEFAULT_PAGE_SIZE = 7

const ROLE_LABEL: Record<string, string> = { elder: 'Người thân lớn tuổi', parent: 'Bố mẹ', grandchild: 'Con cháu' }

const selectCls = 'h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-ink focus:border-primary focus:outline-none'

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [demoTotal, setDemoTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [sort, setSort] = useState<SortKey>('created_at')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const [target, setTarget] = useState<AdminUser | null>(null)
  const [detailUser, setDetailUser] = useState<AdminUser | null>(null)
  // Tài khoản CHỈ XEM không có quyền khoá/mở khoá (server cũng từ chối) — ẩn nút, hiện nhãn.
  const canManage = useAdminAuth(s => s.role) === 'admin'

  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — gõ nhanh/đổi bộ lọc liên tục không để kết quả
  // CŨ hiện đè lên kết quả MỚI.
  const seqRef = useRef(0)
  const load = useCallback(async (q: AdminUserQuery, p: number, size: number) => {
    const seq = ++seqRef.current
    setLoading(true)
    try {
      const { data } = await adminService.getUsers({ ...q, limit: size, offset: (p - 1) * size })
      if (seq !== seqRef.current) return
      setUsers(data.data.users); setTotal(data.data.total); setDemoTotal(data.data.demo_total ?? 0); setError('')
      // Số người giảm (vd khoá/lọc) làm trang hiện tại vượt quá trang cuối → lùi về trang cuối.
      const last = Math.max(1, Math.ceil(data.data.total / size))
      if (p > last) setPage(last)
    } catch {
      if (seq !== seqRef.current) return
      setUsers([]); setTotal(0); setError('Không tải được danh sách người dùng.')
    } finally {
      if (seq === seqRef.current) setLoading(false)
    }
  }, [])

  const debounced = useDebouncedValue(search, 400)
  const query: AdminUserQuery = { search: debounced, ...filters, sort, order }
  const queryKey = JSON.stringify(query)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(JSON.parse(queryKey) as AdminUserQuery, page, pageSize) }, [queryKey, page, pageSize, load])

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => { setFilters(f => ({ ...f, [key]: value })); setPage(1) }
  const sortBy = (key: SortKey) => {
    if (sort === key) setOrder(o => (o === 'asc' ? 'desc' : 'asc'))
    else { setSort(key); setOrder(key === 'name' || key === 'role' ? 'asc' : 'desc') }
    setPage(1)
  }
  const hasFilters = Object.values(filters).some(Boolean) || search.trim() !== ''
  const reset = () => { setFilters(NO_FILTERS); setSearch(''); setSort('created_at'); setOrder('desc'); setPage(1) }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  // Dãy số trang gọn: đầu, cuối, và 2 trang quanh trang hiện tại; chỗ hở hiện "…"
  const pageItems = (() => {
    const set = new Set<number>([1, totalPages, page - 1, page, page + 1])
    const nums = [...set].filter(n => n >= 1 && n <= totalPages).sort((a, b) => a - b)
    const out: (number | 'gap')[] = []
    nums.forEach((n, i) => { if (i > 0 && n - nums[i - 1] > 1) out.push('gap'); out.push(n) })
    return out
  })()

  const confirmToggle = async () => {
    if (!target) return
    setBusy(target.id)
    try {
      await adminService.setLocked(target.id, !target.is_locked)
      toast.success(target.is_locked ? 'Đã mở khoá tài khoản.' : 'Đã khoá tài khoản.')
      setFlashId(target.id)
      setTimeout(() => setFlashId(null), 800)
      await load(JSON.parse(queryKey) as AdminUserQuery, page, pageSize)
    } catch {
      toast.error('Thao tác thất bại. Vui lòng thử lại.')
    } finally {
      setBusy(null)
      setTarget(null)
    }
  }

  const who = target ? (target.name ?? target.phone ?? target.email ?? 'người dùng này') : ''

  // Tiêu đề cột bấm được để sắp xếp (mũi tên chỉ cột/hướng đang dùng)
  const SortTh = ({ k, children, className = '' }: { k: SortKey; children: string; className?: string }) => (
    <th className={`py-3 pr-3 ${className}`} aria-sort={sort === k ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => sortBy(k)} className={`inline-flex items-center gap-1 font-semibold hover:underline ${sort === k ? 'text-ink' : 'text-primary'}`}>
        {children}<span aria-hidden>{sort === k ? (order === 'asc' ? '↑' : '↓') : '↕'}</span>
      </button>
    </th>
  )

  return (
    <div className="space-y-[26px] animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight font-display font-extrabold text-primary tracking-tight animate-slide-down">Người dùng ({fmt(total)})</h1>
          {demoTotal > 0 && (
            <p className="text-xs font-medium text-ink-soft mt-1">
              Có {fmt(demoTotal)} tài khoản <b>demo</b> (gắn nhãn, không tính vào số liệu tổng quan).
            </p>
          )}
        </div>
        <div className="relative w-full sm:w-80">
          <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-primary" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="Tìm theo tên, SĐT, email..."
            className="w-full h-[49px] rounded-[16px] border border-border bg-surface pl-11 pr-4 text-sm font-medium focus:border-primary focus:ring-4 focus:ring-primary/10 transition-colors"
          />
        </div>
      </div>

      {/* Bộ lọc + sắp xếp */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bộ lọc người dùng">
        <select className={selectCls} value={filters.kind} onChange={e => setFilter('kind', e.target.value as Filters['kind'])} aria-label="Loại tài khoản">
          <option value="">Tất cả tài khoản</option>
          <option value="real">Người dùng thật</option>
          <option value="demo">Tài khoản demo</option>
        </select>
        <select className={selectCls} value={filters.role} onChange={e => setFilter('role', e.target.value as Filters['role'])} aria-label="Vai trò">
          <option value="">Mọi vai trò</option>
          <option value="grandchild">Con cháu</option>
          <option value="parent">Bố mẹ</option>
          <option value="elder">Người thân lớn tuổi</option>
        </select>
        <select className={selectCls} value={filters.plan} onChange={e => setFilter('plan', e.target.value as Filters['plan'])} aria-label="Gói">
          <option value="">Mọi gói</option>
          <option value="free">Free</option>
          <option value="basic">Basic</option>
          <option value="premium">Premium</option>
          <option value="family_plus">Family+</option>
        </select>
        <select className={selectCls} value={filters.locked} onChange={e => setFilter('locked', e.target.value as Filters['locked'])} aria-label="Trạng thái khoá">
          <option value="">Khoá / không khoá</option>
          <option value="0">Đang hoạt động</option>
          <option value="1">Đã khoá</option>
        </select>
        <select className={selectCls} value={filters.active} onChange={e => setFilter('active', e.target.value as Filters['active'])} aria-label="Hoạt động">
          <option value="">Mọi thời điểm</option>
          <option value="7d">Hoạt động 7 ngày qua</option>
        </select>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <select
          className={selectCls}
          value={`${sort}:${order}`}
          onChange={e => { const [s, o] = e.target.value.split(':'); setSort(s as SortKey); setOrder(o as 'asc' | 'desc'); setPage(1) }}
          aria-label="Sắp xếp"
        >
          <option value="created_at:desc">Mới tham gia trước</option>
          <option value="created_at:asc">Tham gia lâu nhất trước</option>
          <option value="last_active:desc">Hoạt động gần nhất trước</option>
          <option value="last_active:asc">Lâu chưa hoạt động trước</option>
          <option value="name:asc">Tên A → Z</option>
          <option value="name:desc">Tên Z → A</option>
          <option value="family_count:desc">Nhiều gia đình nhất</option>
        </select>
        {hasFilters && (
          <button onClick={reset} className="h-9 px-3 rounded-lg text-xs font-semibold text-primary hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Xoá bộ lọc</button>
        )}
      </div>

      <Card padding="md">
        {error && <p className="text-danger font-semibold text-sm mb-4">{error}</p>}
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-xs font-semibold text-primary border-b border-border">
                <SortTh k="name">Người dùng</SortTh>
                <th className="py-3 pr-3">Liên hệ</th>
                <SortTh k="role">Vai trò</SortTh>
                <SortTh k="family_count">Gia đình</SortTh>
                <SortTh k="last_active">Hoạt động gần nhất</SortTh>
                <th className="py-3">Thao tác</th>
                <th className="py-3 pl-2" />
              </tr>
            </thead>
            <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
              {users.map((u, i) => (
                <tr
                  key={u.id}
                  className={`border-b border-border/60 animate-slide-up transition-colors duration-150 hover:bg-warm-50/60 ${u.is_locked ? 'opacity-60' : ''} ${flashId === u.id ? 'animate-row-flash' : ''}`}
                  style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}
                >
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={u.avatar_url} name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate flex items-center gap-1.5 flex-wrap">
                          {u.name ?? '(Chưa đặt tên)'}
                          {!!u.is_demo && <Badge color="purple">Demo</Badge>}
                          {!!u.is_locked && <Badge color="red">Đã khoá</Badge>}
                        </p>
                        <p className="text-xs text-ink-soft">Tham gia {u.created_at}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-ink-soft font-medium">
                    {u.phone && <p>{u.phone}</p>}
                    {u.email && <p className="truncate max-w-[200px]">{u.email}</p>}
                  </td>
                  <td className="py-3 pr-3"><Badge color={u.role === 'elder' ? 'yellow' : u.role === 'parent' ? 'purple' : 'blue'}>{ROLE_LABEL[u.role ?? ''] ?? 'Con cháu'}</Badge></td>
                  <td className="py-3 pr-3 font-semibold text-ink-soft">{u.family_count}</td>
                  <td className="py-3 pr-3 text-xs font-medium text-ink-soft">{u.last_active_at ?? '—'}</td>
                  <td className="py-3">
                    {canManage ? (
                      <button
                        disabled={busy === u.id}
                        onClick={() => setTarget(u)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 disabled:opacity-50 active:scale-95 hover:scale-105 ${
                          u.is_locked ? 'bg-success-light text-success hover:shadow-sm' : 'bg-danger-light text-danger hover:shadow-sm'
                        } ${busy === u.id ? 'animate-pulse-subtle' : ''}`}
                      >
                        {busy === u.id ? '...' : u.is_locked ? 'Mở khoá' : 'Khoá'}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-ink-faint">Chỉ xem</span>
                    )}
                  </td>
                  <td className="py-3 pl-2">
                    <button
                      onClick={() => setDetailUser(u)}
                      title="Xem chi tiết hoạt động"
                      className="w-8 h-8 flex items-center justify-center rounded-full text-ink-soft hover:bg-warm-100 hover:text-primary transition-colors"
                    >
                      <Icon name="eye" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && users.length === 0 && !error && (
                <tr><td colSpan={7} className="py-10 text-center text-ink-soft font-medium">Không tìm thấy người dùng nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang */}
        <div className="mt-4 pt-4 border-t border-border/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-medium text-ink-soft">
            <span aria-live="polite">{total === 0 ? 'Không có người dùng' : `Hiển thị ${fmt(from)}–${fmt(to)} / ${fmt(total)}`}</span>
            <label className="flex items-center gap-1.5">
              Mỗi trang
              <select
                value={pageSize}
                onChange={e => { setPageSize(Number(e.target.value)); setPage(1) }}
                className="h-8 rounded-lg border border-border bg-surface px-2 text-xs font-semibold text-ink"
                aria-label="Số người dùng mỗi trang"
              >
                {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          {totalPages > 1 && (
            <nav className="flex items-center gap-1" aria-label="Phân trang người dùng">
              <button
                disabled={page <= 1 || loading}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-ink-soft hover:bg-warm-50 disabled:opacity-40"
              >
                ‹ Trước
              </button>
              {pageItems.map((it, i) => it === 'gap' ? (
                <span key={`g${i}`} className="px-1 text-ink-faint" aria-hidden>…</span>
              ) : (
                <button
                  key={it}
                  onClick={() => setPage(it)}
                  disabled={loading}
                  aria-current={it === page ? 'page' : undefined}
                  className={`h-9 min-w-9 px-2.5 rounded-lg text-xs font-bold transition-colors ${it === page ? 'bg-primary text-white' : 'text-ink-soft hover:bg-warm-50'}`}
                >
                  {it}
                </button>
              ))}
              <button
                disabled={page >= totalPages || loading}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-ink-soft hover:bg-warm-50 disabled:opacity-40"
              >
                Sau ›
              </button>
            </nav>
          )}
        </div>
      </Card>

      <ConfirmModal
        open={!!target}
        title={target?.is_locked ? 'Mở khoá tài khoản' : 'Khoá tài khoản'}
        message={target?.is_locked ? `Mở khoá tài khoản "${who}"?` : `Khoá tài khoản "${who}"? Người này sẽ bị đăng xuất và không đăng nhập lại được.`}
        confirmLabel={target?.is_locked ? 'Mở khoá' : 'Khoá'}
        danger={!target?.is_locked}
        loading={!!busy}
        onConfirm={confirmToggle}
        onCancel={() => setTarget(null)}
      />

      <AdminUserDetailDrawer user={detailUser} onClose={() => setDetailUser(null)} />
    </div>
  )
}
