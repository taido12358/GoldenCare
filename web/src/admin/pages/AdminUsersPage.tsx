import { useCallback, useEffect, useRef, useState } from 'react'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { ConfirmModal } from '../../components/ConfirmModal'
import { toast } from '../../store/useToastStore'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { adminService, type AdminUser } from '../adminService'
import { fmt } from '../adminUtils'
import { useAdminAuth } from '../adminAuthStore'

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [target, setTarget] = useState<AdminUser | null>(null)
  // Tài khoản CHỈ XEM không có quyền khoá/mở khoá (server cũng từ chối) — ẩn nút, hiện nhãn.
  const canManage = useAdminAuth(s => s.role) === 'admin'

  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — gõ nhanh không để kết quả của từ khoá
  // CŨ hiện đè lên kết quả của từ khoá MỚI.
  const seqRef = useRef(0)
  const load = useCallback(async (q: string, p: number, size: number) => {
    const seq = ++seqRef.current
    setLoading(true)
    try {
      const { data } = await adminService.getUsers(q, size, (p - 1) * size)
      if (seq !== seqRef.current) return
      setUsers(data.data.users); setTotal(data.data.total); setError('')
      // Số người giảm (vd khoá/xoá) làm trang hiện tại vượt quá trang cuối → lùi về trang cuối.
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
  useEffect(() => { void load(debounced, page, pageSize) }, [debounced, page, pageSize, load])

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
      await load(debounced, page, pageSize)
    } catch {
      toast.error('Thao tác thất bại. Vui lòng thử lại.')
    } finally {
      setBusy(null)
      setTarget(null)
    }
  }

  const who = target ? (target.name ?? target.phone ?? target.email ?? 'người dùng này') : ''

  return (
    <div className="space-y-[26px] animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-[26px] leading-tight font-semibold text-primary tracking-tight">Người dùng ({fmt(total)})</h1>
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

      <Card padding="md">
        {error && <p className="text-danger font-semibold text-sm mb-4">{error}</p>}
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-xs font-semibold text-primary border-b border-border">
                <th className="py-3 pr-3">Người dùng</th>
                <th className="py-3 pr-3">Liên hệ</th>
                <th className="py-3 pr-3">Vai trò</th>
                <th className="py-3 pr-3">Gia đình</th>
                <th className="py-3 pr-3">Hoạt động gần nhất</th>
                <th className="py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className={`border-b border-border/60 ${u.is_locked ? 'opacity-60' : ''}`}>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={u.avatar_url} name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate flex items-center gap-1.5">
                          {u.name ?? '(Chưa đặt tên)'}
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
                  <td className="py-3 pr-3"><Badge color={u.role === 'elder' ? 'yellow' : u.role === 'parent' ? 'purple' : 'blue'}>{u.role === 'elder' ? 'Ông bà' : u.role === 'parent' ? 'Bố mẹ' : 'Con cháu'}</Badge></td>
                  <td className="py-3 pr-3 font-semibold text-ink-soft">{u.family_count}</td>
                  <td className="py-3 pr-3 text-xs font-medium text-ink-soft">{u.last_active_at ?? '—'}</td>
                  <td className="py-3">
                    {canManage ? (
                      <button
                        disabled={busy === u.id}
                        onClick={() => setTarget(u)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors disabled:opacity-50 ${
                          u.is_locked ? 'bg-success-light text-success hover:brightness-95' : 'bg-danger-light text-danger hover:brightness-95'
                        }`}
                      >
                        {u.is_locked ? 'Mở khoá' : 'Khoá'}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-ink-faint">Chỉ xem</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && users.length === 0 && !error && (
                <tr><td colSpan={6} className="py-10 text-center text-ink-soft font-medium">Không tìm thấy người dùng nào.</td></tr>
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
                {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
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
    </div>
  )
}
