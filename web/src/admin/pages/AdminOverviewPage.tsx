import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { BarChart } from '../../components/Charts'
import { CountUp } from '../../components/CountUp'
import { Icon, IconName } from '../../components/Icon'
import { adminService, type AdminOverview, type AdminSeriesPoint } from '../adminService'
import { dayLabel, fmt, fmtBytes } from '../adminUtils'

interface StatTileProps { icon: IconName; label: string; value: ReactNode; sub?: string }

// Ô số liệu theo Figma: thẻ trắng bo 23px, tile icon 50×50 hồng đào bo 10px.
function StatTile({ icon, label, value, sub }: StatTileProps) {
  return (
    <Card padding="none" className="p-5 flex items-center gap-4">
      <div className="w-[50px] h-[50px] rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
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

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [series, setSeries] = useState<AdminSeriesPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([adminService.getOverview(), adminService.getTimeseries(14)])
      .then(([ov, ts]) => { setOverview(ov.data.data); setSeries(ts.data.data.series) })
      .catch(() => setError('Không tải được dữ liệu tổng quan.'))
      .finally(() => setLoading(false))
  }, [])

  const bars = useMemo(() => {
    const mk = (pick: (p: AdminSeriesPoint) => number) =>
      series.map((p, i) => ({ label: dayLabel(p.date), value: pick(p), highlight: i === series.length - 1 }))
    return {
      visits: mk(p => p.web_visits + p.app_visits),
      active: mk(p => p.active_users),
      fresh: mk(p => p.new_users),
    }
  }, [series])

  if (loading) return <PageLoader />

  return (
    <div className="space-y-[26px] animate-fade-in">
      <h1 className="text-[26px] leading-tight font-semibold text-primary tracking-tight">Tổng quan hệ thống</h1>
      {error && <Card padding="md" className="text-danger font-semibold">{error}</Card>}

      {overview && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
            {/* Tính cả người dùng thật lẫn demo; phần demo luôn được ghi rõ ngay dưới con số */}
            <StatTile icon="users" label="Tổng người dùng" value={<CountUp value={overview.users.total} />}
              sub={[
                overview.demo && overview.demo.users > 0 ? `${fmt(overview.demo.real_users)} thật · ${fmt(overview.demo.users)} demo` : '',
                overview.users.new_7d > 0 ? `+${fmt(overview.users.new_7d)} trong 7 ngày` : '',
              ].filter(Boolean).join(' · ') || undefined} />
            <StatTile icon="lightning" label="Hoạt động 7 ngày qua" value={<CountUp value={overview.users.active_7d} />} />
            <StatTile icon="globe" label="Lượt vào web (7 ngày)" value={<CountUp value={overview.visits.web_7d} />}
              sub={`Hôm nay: ${fmt(overview.visits.web_today)}`} />
            <StatTile icon="device-mobile-camera" label="Người dùng app (7 ngày)" value={<CountUp value={overview.visits.app_users_7d} />} />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-[15px]">
            <StatTile icon="house-line" label="Gia đình" value={<CountUp value={overview.families.total} />} />
            <StatTile icon="images" label="Kỷ niệm / Ảnh" value={`${fmt(overview.content.memories)} / ${fmt(overview.content.photos)}`} />
            <StatTile icon="mail-heart" label="Lời chúc đã gửi" value={<CountUp value={overview.content.greetings} />} />
            <StatTile icon="download" label="Dung lượng đã dùng" value={fmtBytes(overview.content.storage_bytes)} />
          </div>
        </>
      )}

      {/* Mỗi biểu đồ 14 cột kèm số liệu + nhãn ngày: xếp 3 thẻ ngang thì mỗi cột chỉ ~14px, nhãn chồng
          lên nhau và bị thẻ cắt mất — nên xếp dọc cho đủ chỗ; màn hẹp thì biểu đồ tự cuộn ngang. */}
      <div className="space-y-[15px]">
        <Card padding="md">
          <p className="text-base font-semibold text-ink mb-4">Lượt truy cập (web + app)</p>
          <BarChart data={bars.visits} color="bg-primary" height={140} showValues minBarWidth={40} />
        </Card>
        <Card padding="md">
          <p className="text-base font-semibold text-ink mb-4">Người dùng hoạt động / ngày</p>
          <BarChart data={bars.active} color="bg-primary" height={140} showValues minBarWidth={40} />
        </Card>
        <Card padding="md">
          <p className="text-base font-semibold text-ink mb-4">Người dùng mới / ngày</p>
          <BarChart data={bars.fresh} color="bg-primary" height={140} showValues minBarWidth={40} />
        </Card>
      </div>
    </div>
  )
}
