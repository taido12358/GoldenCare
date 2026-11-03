import { useEffect, useMemo, type ReactNode } from 'react'
import { useState } from 'react'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { BarChart } from '../../components/Charts'
import { CountUp } from '../../components/CountUp'
import { Icon, IconName } from '../../components/Icon'
import { adminService, type AdminGreetingStats } from '../adminService'
import { dayLabel, fmt } from '../adminUtils'

// ── Labels hiển thị ────────────────────────────────────────────────────────────
const TEMPLATE_LABELS: Record<string, string> = {
  lotus:     '🪷 Hoa sen',
  rose:      '🌹 Hoa hồng',
  butterfly: '🦋 Bướm',
  star:      '⭐ Ngôi sao',
}
const OCCASION_LABELS: Record<string, string> = {
  '20-10':      '🎗️ Ngày Phụ nữ VN (20/10)',
  birthday:     '🎂 Sinh nhật',
  'new-year':   '🎆 Năm mới',
  'mothers-day':'💐 Ngày của Mẹ',
  other:        '✨ Khác',
}

// ── StatTile: nhất quán với AdminOverviewPage ──────────────────────────────────
interface StatTileProps { icon: IconName; label: string; value: ReactNode; sub?: string }
function StatTile({ icon, label, value, sub }: StatTileProps) {
  return (
    <Card padding="none" className="p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-default">
      <div className="w-[50px] h-[50px] rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0 transition-transform duration-200 hover:scale-110">
        <Icon name={icon} size={26} />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-semibold text-ink leading-tight tracking-tight">{value}</p>
        <p className="text-xs font-medium text-ink-soft mt-0.5 truncate">{label}</p>
        {sub && <p className="text-[11px] font-medium text-primary mt-0.5">{sub}</p>}
      </div>
    </Card>
  )
}

// ── Thanh phần trăm breakdown ──────────────────────────────────────────────────
function BreakdownRow({ label, n, total, delay = 0 }: { label: string; n: number; total: number; delay?: number }) {
  const pct = total > 0 ? Math.round((n / total) * 1000) / 10 : 0
  return (
    <div className="space-y-1 animate-slide-up" style={{ animationDelay: `${delay}ms`, opacity: 0 }}>
      <div className="flex justify-between items-center text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-ink-soft font-semibold">{fmt(n)} <span className="text-muted font-normal">({pct}%)</span></span>
      </div>
      <div className="h-2 rounded-full bg-warm-100 overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all duration-700 delay-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ── Page chính ─────────────────────────────────────────────────────────────────
export default function AdminGreetingsPage() {
  const [stats, setStats] = useState<AdminGreetingStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    adminService.getGreetingStats()
      .then(r => setStats(r.data.data))
      .catch(() => setError('Không tải được dữ liệu thống kê thiệp.'))
      .finally(() => setLoading(false))
  }, [])

  const bars = useMemo(() => {
    if (!stats) return { created: [], views: [] }
    const mk = (pick: (p: AdminGreetingStats['series'][0]) => number) =>
      stats.series.map((p, i) => ({ label: dayLabel(p.date), value: pick(p), highlight: i === stats.series.length - 1 }))
    return {
      created: mk(p => p.created),
      views:   mk(p => p.views),
    }
  }, [stats])

  const printDate = new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

  if (loading) return <PageLoader />

  return (
    <div className="space-y-[26px] animate-fade-in">
      {/* Tiêu đề */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-display font-extrabold text-primary tracking-tight">Thiệp lời chúc</h1>
          <p className="text-sm text-ink-soft mt-1">guiyeuthuong.goldenmemories.vn</p>
          <p className="hidden print:block text-xs text-ink-soft mt-1">Xuất ngày {printDate} · goldenmemories.vn</p>
        </div>
        <button
          onClick={() => window.print()}
          className="print:hidden flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 active:scale-95 transition-all flex-shrink-0"
        >
          <Icon name="download" size={17} />
          Xuất PDF
        </button>
      </div>

      {error && <Card padding="md" className="text-danger font-semibold">{error}</Card>}

      {stats && (
        <>
          {/* ── Tổng quan thiệp ── */}
          <div className="admin-print-section space-y-[15px]">
            <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest animate-fade-in">Tổng quan</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              {([
                { icon: 'mail-heart' as const, label: 'Tổng thiệp đã tạo',   value: <CountUp value={stats.total} /> },
                { icon: 'calendar'  as const, label: 'Tạo hôm nay',          value: <CountUp value={stats.today} /> },
                { icon: 'chart-bar' as const, label: 'Tạo trong 7 ngày',     value: <CountUp value={stats.last_7d} /> },
                { icon: 'clock'     as const, label: 'Tạo trong 30 ngày',    value: <CountUp value={stats.last_30d} /> },
              ] as const).map((t, i) => (
                <div key={t.label} className="animate-scale-in" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>
                  <StatTile icon={t.icon} label={t.label} value={t.value} />
                </div>
              ))}
            </div>
          </div>

          {/* ── Thống kê lượt xem / nhận ── */}
          <div className="admin-print-section space-y-[15px]">
            <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest animate-fade-in" style={{ animationDelay: '200ms', opacity: 0 }}>Lượt xem &amp; Nhận thiệp</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              {([
                { icon: 'eye'          as const, label: 'Tổng lượt xem',       value: <CountUp value={stats.total_views} />,   sub: 'Lượt người nhận mở thiệp' },
                { icon: 'check-circle' as const, label: 'Thiệp đã được xem',   value: <CountUp value={stats.cards_viewed} />,  sub: stats.total > 0 ? `${Math.round((stats.cards_viewed / stats.total) * 100)}% tổng thiệp` : undefined },
                { icon: 'chart-bar'    as const, label: 'Trung bình lượt xem', value: `${stats.avg_views.toFixed(1)}x`,        sub: 'mỗi thiệp' },
                { icon: 'user-circle'  as const, label: 'Thiệp ẩn danh',       value: <CountUp value={stats.anon_cards} />,    sub: stats.total > 0 ? `${Math.round((stats.anon_cards / stats.total) * 100)}% gửi chưa đăng nhập` : undefined },
              ] as const).map((t, i) => (
                <div key={t.label} className="animate-scale-in" style={{ animationDelay: `${240 + i * 60}ms`, opacity: 0 }}>
                  <StatTile icon={t.icon} label={t.label} value={t.value} sub={t.sub} />
                </div>
              ))}
            </div>
          </div>

          {/* ── Phân tích mẫu & dịp ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[15px] admin-print-section">
            {/* Mẫu thiệp */}
            <Card padding="md">
              <p className="text-base font-semibold text-ink mb-4">Phân bố mẫu thiệp</p>
              <div className="space-y-3">
                {stats.templates.length === 0
                  ? <p className="text-sm text-ink-soft">Chưa có dữ liệu</p>
                  : stats.templates.map((t, ti) => (
                      <BreakdownRow
                        key={t.template}
                        label={TEMPLATE_LABELS[t.template] ?? t.template}
                        n={t.n}
                        total={stats.total}
                        delay={ti * 40}
                      />
                    ))
                }
              </div>
            </Card>

            {/* Dịp */}
            <Card padding="md">
              <p className="text-base font-semibold text-ink mb-4">Phân bố dịp gửi</p>
              <div className="space-y-3">
                {stats.occasions.length === 0
                  ? <p className="text-sm text-ink-soft">Chưa có dữ liệu</p>
                  : stats.occasions.map((o, oi) => (
                      <BreakdownRow
                        key={o.occasion}
                        label={OCCASION_LABELS[o.occasion] ?? o.occasion}
                        n={o.n}
                        total={stats.total}
                        delay={oi * 40}
                      />
                    ))
                }
              </div>
            </Card>
          </div>

          {/* ── Top người gửi ── */}
          {stats.top_senders.length > 0 && (
            <div className="admin-print-section">
              <Card padding="md">
                <p className="text-base font-semibold text-ink mb-4">Top 10 người gửi nhiều nhất</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs font-bold text-ink-soft uppercase tracking-wider border-b border-border">
                        <th className="pb-2 pr-3">#</th>
                        <th className="pb-2 pr-3">Tên người gửi</th>
                        <th className="pb-2 pr-3 text-right">Thiệp đã tạo</th>
                        <th className="pb-2 text-right">Lượt xem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {stats.top_senders.map((s, i) => (
                        <tr key={s.sender_id} className="hover:bg-warm-50 transition-all duration-200 animate-slide-right" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                          <td className="py-2.5 pr-3 text-muted font-bold">{i + 1}</td>
                          <td className="py-2.5 pr-3">
                            <span className="font-semibold text-ink">{s.sender_name}</span>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold text-ink">{fmt(s.n)}</td>
                          <td className="py-2.5 text-right text-ink-soft">{fmt(Number(s.total_views))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ── Biểu đồ 14 ngày ── */}
          <div className="space-y-[15px]">
            <Card padding="md" className="admin-print-card">
              <p className="text-base font-semibold text-ink mb-4">Thiệp được tạo / ngày (14 ngày)</p>
              <BarChart data={bars.created} color="bg-primary" height={140} showValues minBarWidth={40} />
            </Card>
            <Card padding="md" className="admin-print-card">
              <p className="text-base font-semibold text-ink mb-4">Lượt xem tích lũy / ngày (14 ngày)</p>
              <BarChart data={bars.views} color="bg-secondary" height={140} showValues minBarWidth={40} />
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
