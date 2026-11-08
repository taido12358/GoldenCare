import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Icon } from '../../components/Icon'
import { PageLoader } from '../../components/Spinner'
import { CountUp } from '../../components/CountUp'
import { adminService, type AdminTransactionStats } from '../adminService'
import { fmt, planLabel } from '../adminUtils'

function fmtVnd(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)} tỷ`
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}tr`
  return `${fmt(n)}đ`
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'success') return <Badge color="green">Thành công</Badge>
  if (status === 'pending') return <Badge color="yellow">Chờ xử lý</Badge>
  return <Badge color="red">Thất bại</Badge>
}

const PLAN_OPTS = [
  { value: '', label: 'Tất cả gói' },
  { value: 'basic', label: 'BASIC' },
  { value: 'premium', label: 'PREMIUM' },
  { value: 'family_plus', label: 'FAMILY+' },
]

const STATUS_OPTS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'success', label: 'Thành công' },
  { value: 'pending', label: 'Chờ xử lý' },
  { value: 'failed', label: 'Thất bại' },
]

export default function AdminTransactionsPage() {
  const [data, setData] = useState<AdminTransactionStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [planFilter, setPlanFilter] = useState('')

  const load = (p: number, s: string, pl: string) => {
    setLoading(true)
    adminService.getTransactions(p, s, pl)
      .then(r => setData(r.data.data))
      .catch(() => setError('Không tải được dữ liệu giao dịch.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load(1, '', '') }, [])

  const applyFilter = () => { setPage(1); load(1, statusFilter, planFilter) }
  const changePage  = (p: number) => { setPage(p); load(p, statusFilter, planFilter) }

  const totalPages = data ? Math.ceil(data.pagination.total / data.pagination.limit) : 1

  const maxBar = data ? Math.max(...data.monthly_revenue.map(m => m.revenue), 1) : 1

  if (loading && !data) return <PageLoader />

  return (
    <div className="space-y-[26px] animate-fade-in">
      {/* Tiêu đề */}
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-[26px] leading-tight font-display font-extrabold text-primary tracking-tight animate-slide-down" style={{ opacity: 0 }}>
          Thanh toán &amp; Nâng cấp gói
        </h1>
      </div>

      {error && <Card padding="md" className="text-danger font-semibold">{error}</Card>}

      {data && (
        <>
          {/* Thống kê tổng quan */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
            <Card padding="none" className="p-5 flex items-center gap-4">
              <div className="w-[50px] h-[50px] rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                <Icon name="coins" size={26} />
              </div>
              <div>
                <p className="text-2xl font-semibold text-ink leading-tight">{fmtVnd(data.summary.total_revenue)}</p>
                <p className="text-xs font-medium text-ink-soft mt-0.5">Tổng doanh thu</p>
              </div>
            </Card>
            <Card padding="none" className="p-5 flex items-center gap-4">
              <div className="w-[50px] h-[50px] rounded-[10px] bg-success/10 text-success flex items-center justify-center flex-shrink-0">
                <Icon name="check-circle" size={26} />
              </div>
              <div>
                <p className="text-2xl font-semibold text-ink leading-tight"><CountUp value={data.summary.success} /></p>
                <p className="text-xs font-medium text-ink-soft mt-0.5">Giao dịch thành công</p>
              </div>
            </Card>
            <Card padding="none" className="p-5 flex items-center gap-4">
              <div className="w-[50px] h-[50px] rounded-[10px] bg-warning/10 text-warning flex items-center justify-center flex-shrink-0">
                <Icon name="clock" size={26} />
              </div>
              <div>
                <p className="text-2xl font-semibold text-ink leading-tight"><CountUp value={data.summary.pending} /></p>
                <p className="text-xs font-medium text-ink-soft mt-0.5">Đang chờ xử lý</p>
              </div>
            </Card>
            <Card padding="none" className="p-5 flex items-center gap-4">
              <div className="w-[50px] h-[50px] rounded-[10px] bg-danger/10 text-danger flex items-center justify-center flex-shrink-0">
                <Icon name="x-circle" size={26} />
              </div>
              <div>
                <p className="text-2xl font-semibold text-ink leading-tight"><CountUp value={data.summary.failed} /></p>
                <p className="text-xs font-medium text-ink-soft mt-0.5">Thất bại / huỷ</p>
              </div>
            </Card>
          </div>

          {/* Doanh thu theo gói + biểu đồ theo tháng */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[15px]">
            {/* Doanh thu theo gói */}
            <Card padding="md">
              <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest mb-4">Doanh thu theo gói</p>
              <div className="space-y-3">
                {data.revenue_by_plan.length === 0 && (
                  <p className="text-sm text-ink-soft text-center py-4">Chưa có doanh thu</p>
                )}
                {data.revenue_by_plan.map(r => (
                  <div key={r.plan} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-block w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                      <span className="text-sm font-medium text-ink truncate">{planLabel(r.plan)}</span>
                      <span className="text-xs text-ink-soft">({fmt(r.n)} đơn)</span>
                    </div>
                    <span className="text-sm font-semibold text-primary flex-shrink-0">{fmtVnd(r.revenue)}</span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Biểu đồ doanh thu 6 tháng */}
            <Card padding="md">
              <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest mb-4">Doanh thu 6 tháng qua</p>
              {data.monthly_revenue.length === 0 ? (
                <p className="text-sm text-ink-soft text-center py-4">Chưa có dữ liệu</p>
              ) : (
                <div className="flex items-end gap-2 h-[120px]">
                  {data.monthly_revenue.map(m => {
                    const pct = Math.max(4, Math.round((m.revenue / maxBar) * 100))
                    const [y, mo] = m.month.split('-')
                    return (
                      <div key={m.month} className="flex-1 flex flex-col items-center gap-1 group">
                        <span className="text-[10px] font-semibold text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                          {fmtVnd(m.revenue)}
                        </span>
                        <div
                          className="w-full bg-primary rounded-t-md transition-all duration-300"
                          style={{ height: `${pct}%` }}
                          title={`${m.month}: ${fmtVnd(m.revenue)}`}
                        />
                        <span className="text-[10px] text-ink-soft">{parseInt(mo)}/{y.slice(2)}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Bộ lọc */}
          <Card padding="md">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Trạng thái</label>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="text-sm border border-border rounded-lg px-3 py-2 bg-surface text-ink focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Gói</label>
                <select
                  value={planFilter}
                  onChange={e => setPlanFilter(e.target.value)}
                  className="text-sm border border-border rounded-lg px-3 py-2 bg-surface text-ink focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {PLAN_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <button
                onClick={applyFilter}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-all"
              >
                <Icon name="funnel" size={16} /> Lọc
              </button>
              {(statusFilter || planFilter) && (
                <button
                  onClick={() => { setStatusFilter(''); setPlanFilter(''); setPage(1); load(1, '', '') }}
                  className="text-sm text-ink-soft hover:text-ink transition-colors"
                >
                  Xoá bộ lọc
                </button>
              )}
            </div>
          </Card>

          {/* Bảng danh sách giao dịch */}
          <Card padding="md">
            <div className="flex items-center justify-between mb-4 gap-2">
              <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest">
                Danh sách giao dịch
              </p>
              <span className="text-xs text-ink-soft">{fmt(data.pagination.total)} giao dịch</span>
            </div>

            {loading && (
              <div className="text-center py-6 text-sm text-ink-soft animate-pulse">Đang tải…</div>
            )}

            {!loading && (
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-sm min-w-[700px]">
                  <thead>
                    <tr className="text-left text-xs font-semibold text-ink-soft uppercase tracking-wide border-b border-border">
                      <th className="pb-2 pr-3 pl-1">Gia đình</th>
                      <th className="pb-2 pr-3">Gói</th>
                      <th className="pb-2 pr-3">Số tiền</th>
                      <th className="pb-2 pr-3">Phương thức</th>
                      <th className="pb-2 pr-3">Trạng thái</th>
                      <th className="pb-2 pr-3">Ngày tạo</th>
                      <th className="pb-2 pl-1">Hoàn thành</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.transactions.length === 0 && (
                      <tr><td colSpan={7} className="py-8 text-center text-ink-soft text-sm">Không có giao dịch nào</td></tr>
                    )}
                    {data.transactions.map(tx => (
                      <tr key={tx.id} className="hover:bg-surface/50 transition-colors">
                        <td className="py-2.5 pr-3 pl-1 font-medium text-ink max-w-[160px] truncate">
                          {tx.family_name ?? <span className="text-ink-soft italic">—</span>}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-primary">{planLabel(tx.plan)}</span>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-ink whitespace-nowrap">
                          {fmt(tx.amount_vnd)}đ
                        </td>
                        <td className="py-2.5 pr-3 text-ink-soft">
                          {tx.payment_method ?? '—'}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={tx.status} />
                        </td>
                        <td className="py-2.5 pr-3 text-ink-soft whitespace-nowrap text-xs">
                          {tx.created_at}
                        </td>
                        <td className="py-2.5 pl-1 text-ink-soft whitespace-nowrap text-xs">
                          {tx.completed_at ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
                <button
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <Icon name="caret-left" size={16} /> Trước
                </button>
                <span className="text-xs text-ink-soft">Trang {page} / {totalPages}</span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Sau <Icon name="chevron-right" size={16} />
                </button>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
