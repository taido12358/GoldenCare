import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { BarChart } from '../../components/Charts'
import { CountUp } from '../../components/CountUp'
import { Icon, IconName } from '../../components/Icon'
import { adminService, type AdminOverview, type AdminSeriesPoint } from '../adminService'
import { dayLabel, fmt, fmtBytes } from '../adminUtils'

interface StatTileProps { icon: IconName; label: string; value: ReactNode; sub?: string; delay?: number }

// Ô số liệu theo Figma: thẻ trắng bo 23px, tile icon 50×50 hồng đào bo 10px.
function StatTile({ icon, label, value, sub, delay = 0 }: StatTileProps) {
  return (
    <Card padding="none" className="p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-default animate-scale-in" style={{ animationDelay: `${delay}ms`, opacity: 0 }}>
      <div className="w-[50px] h-[50px] rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-200">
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

const PERIOD_OPTIONS = [
  { label: '7 ngày', value: 7 },
  { label: '14 ngày', value: 14 },
  { label: '30 ngày', value: 30 },
  { label: '60 ngày', value: 60 },
]

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [series, setSeries] = useState<AdminSeriesPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [seriesLoading, setSeriesLoading] = useState(false)
  const [error, setError] = useState('')
  const [days, setDays] = useState(30)

  useEffect(() => {
    Promise.all([adminService.getOverview(), adminService.getTimeseries(days)])
      .then(([ov, ts]) => { setOverview(ov.data.data); setSeries(ts.data.data.series) })
      .catch(() => setError('Không tải được dữ liệu tổng quan.'))
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (loading) return
    setSeriesLoading(true)
    adminService.getTimeseries(days)
      .then(ts => setSeries(ts.data.data.series))
      .catch(() => setError('Không tải được dữ liệu biểu đồ.'))
      .finally(() => setSeriesLoading(false))
  }, [days, loading])

  const bars = useMemo(() => {
    const mk = (pick: (p: AdminSeriesPoint) => number) =>
      series.map((p, i) => ({ label: dayLabel(p.date), value: pick(p), highlight: i === series.length - 1 }))
    return {
      visits: mk(p => p.web_visits + p.app_visits),
      active: mk(p => p.active_users),
      fresh: mk(p => p.new_users),
    }
  }, [series])

  const printDate = new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

  if (loading) return <PageLoader />

  return (
    <div className="space-y-[26px] animate-fade-in">
      {/* Hàng tiêu đề + nút xuất PDF */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-display font-extrabold text-primary tracking-tight animate-slide-down" style={{ opacity: 0 }}>Tổng quan hệ thống</h1>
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

      {overview && (
        <>
          {/* ── Người dùng ── */}
          <div className="admin-print-section space-y-[15px]">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              {/* Tính cả người dùng thật lẫn demo; phần demo luôn được ghi rõ ngay dưới con số */}
              <StatTile delay={40} icon="users" label="Tổng người dùng" value={<CountUp value={overview.users.total} />}
                sub={[
                  overview.demo && overview.demo.users > 0 ? `${fmt(overview.demo.real_users)} thật · ${fmt(overview.demo.users)} demo` : '',
                  overview.users.new_7d > 0 ? `+${fmt(overview.users.new_7d)} trong 7 ngày` : '',
                ].filter(Boolean).join(' · ') || undefined} />
              <StatTile delay={90} icon="lightning" label="Hoạt động 7 ngày qua" value={<CountUp value={overview.users.active_7d} />} />
              <StatTile delay={140} icon="globe" label="Lượt vào web (7 ngày)" value={<CountUp value={overview.visits.web_7d} />}
                sub={`Hôm nay: ${fmt(overview.visits.web_today)}`} />
              <StatTile delay={190} icon="device-mobile-camera" label="Người dùng app (7 ngày)" value={<CountUp value={overview.visits.app_users_7d} />} />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              <StatTile delay={240} icon="house-line" label="Gia đình" value={<CountUp value={overview.families.total} />} />
              <StatTile delay={290} icon="images" label="Kỷ niệm / Ảnh" value={`${fmt(overview.content.memories)} / ${fmt(overview.content.photos)}`} />
              <StatTile delay={340} icon="mail-heart" label="Lời chúc đã gửi" value={<CountUp value={overview.content.greetings} />} />
              <StatTile delay={390} icon="download" label="Dung lượng đã dùng" value={fmtBytes(overview.content.storage_bytes)} />
            </div>
          </div>

          {/* ── Nội dung người dùng ── */}
          <div className="admin-print-section">
            <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest mb-3">Nội dung người dùng</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              <StatTile delay={40} icon="note" label="Bài đăng kỷ niệm" value={<CountUp value={overview.content.memories} />} />
              <StatTile delay={90} icon="images" label="Ảnh đã lưu trữ" value={<CountUp value={overview.content.photos} />} />
              <StatTile delay={140} icon="microphone" label="Tệp âm thanh" value={<CountUp value={overview.content.audio} />} />
              <StatTile delay={190} icon="mail-heart" label="Lời chúc" value={<CountUp value={overview.content.greetings} />} />
            </div>
          </div>

          {/* ── Sức khỏe & Chăm sóc ── */}
          <div className="admin-print-section">
            <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest mb-3">Sức khỏe &amp; Chăm sóc</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              <StatTile delay={40} icon="heart" label="Hồ sơ sức khỏe" value={<CountUp value={overview.health.records} />} />
              <StatTile delay={90} icon="scale" label="Chỉ số BMI" value={<CountUp value={overview.health.bmi} />} />
              <StatTile delay={140} icon="pill" label="Danh mục thuốc" value={<CountUp value={overview.health.medications} />} />
              <StatTile delay={190} icon="check-circle" label="Nhật ký uống thuốc" value={<CountUp value={overview.health.medication_logs} />} />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px] mt-[15px]">
              <StatTile icon="calendar" label="Sự kiện lịch" value={<CountUp value={overview.content.events} />} />
            </div>
          </div>

          {/* ── Lưu lượng truy cập (18 ngày) ── */}
          <div className="admin-print-section">
            <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest mb-3">Lưu lượng truy cập — 18 ngày</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
              <StatTile icon="globe" label="Tổng lượt ghé thăm" value={<CountUp value={overview.visits.total_18d} />}
                sub={`~${Math.round(overview.visits.total_18d / 18)} lượt/ngày`} />
              <StatTile icon="user-circle" label="Truy cập chưa xác thực" value={`${overview.visits.anon_pct.toFixed(1)}%`} />
              <StatTile icon="chart-bar" label="Tỷ lệ thoát" value={`${overview.visits.bounce_rate.toFixed(1)}%`} />
            </div>
          </div>
        </>
      )}

      {/* Biểu đồ theo ngày với bộ chọn khoảng thời gian */}
      <div className="space-y-[15px]">
        {/* Tiêu đề + bộ chọn kỳ */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest">
            Biểu đồ theo ngày
          </p>
          <div className="flex items-center gap-1 bg-surface rounded-xl p-1 border border-border print:hidden">
            {PERIOD_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setDays(opt.value)}
                className={[
                  'px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-150',
                  days === opt.value
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-ink-soft hover:text-ink hover:bg-white',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {seriesLoading ? (
          <Card padding="md" className="flex items-center justify-center h-[200px]">
            <span className="text-sm text-ink-soft animate-pulse">Đang tải biểu đồ…</span>
          </Card>
        ) : (
          <>
            <Card padding="md" className="admin-print-card">
              <p className="text-base font-semibold text-ink mb-4">Lượt truy cập (web + app) — {days} ngày qua</p>
              <BarChart data={bars.visits} color="bg-primary" height={140} showValues minBarWidth={days > 30 ? 20 : 40} />
            </Card>
            <Card padding="md" className="admin-print-card">
              <p className="text-base font-semibold text-ink mb-4">Người dùng hoạt động / ngày — {days} ngày qua</p>
              <BarChart data={bars.active} color="bg-primary" height={140} showValues minBarWidth={days > 30 ? 20 : 40} />
            </Card>
            <Card padding="md" className="admin-print-card">
              <p className="text-base font-semibold text-ink mb-4">Người dùng mới / ngày — {days} ngày qua</p>
              <BarChart data={bars.fresh} color="bg-primary" height={140} showValues minBarWidth={days > 30 ? 20 : 40} />
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
