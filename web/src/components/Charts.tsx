/** Biểu đồ nhẹ bằng CSS/SVG thuần — không phụ thuộc thư viện. */
import { useEffect, useState } from 'react'
import { palette } from '../config/theme'

function fmt(n: number) { return n.toLocaleString('vi-VN') }

export interface Bar { label: string; value: number; highlight?: boolean }

interface BarChartProps {
  data: Bar[]
  goal?: number
  unit?: string
  /** class màu cột (vd 'bg-primary', 'bg-info') */
  color?: string
  height?: number
  /** Hiện số liệu ngay trên đầu mỗi cột (mặc định chỉ có tooltip khi rê chuột). */
  showValues?: boolean
  /** Bề rộng tối thiểu mỗi cột (px) — hẹp hơn thì biểu đồ cuộn ngang thay vì để nhãn chồng lên nhau. */
  minBarWidth?: number
}

export function BarChart({ data, goal, unit, color = 'bg-primary', height = 140, showValues = false, minBarWidth }: BarChartProps) {
  // Dùng state thay cho animate-scale-in để tránh animation-fill-mode: forwards
  // override inline transform: scaleY(scale) → tất cả bar cao 100%.
  const [live, setLive] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setLive(true)))
    return () => cancelAnimationFrame(id)
  }, [])

  const max = Math.max(goal ?? 0, ...data.map(d => d.value), 1)
  // 6px = gap-1.5 giữa các cột.
  const minWidth = minBarWidth ? data.length * minBarWidth + Math.max(data.length - 1, 0) * 6 : undefined
  // Cột cột và hàng nhãn dùng CHUNG một lưới n cột bằng nhau (minmax(0,1fr)): nhãn dài ("30/10") không được nới
  // rộng cột của nó như flex-1 trước đây — làm hàng nhãn lệch dần sang phải so với cột và tràn mép.
  const cols = { gridTemplateColumns: `repeat(${Math.max(data.length, 1)}, minmax(0, 1fr))` }
  // Nhiều cột (14 ngày) mà không cuộn ngang: hiện nhãn cách một, luôn giữ nhãn đang nổi bật (hôm nay).
  const sparse = !minWidth && data.length > 10
  const showLabel = (i: number, d: Bar): boolean => !sparse || !!d.highlight || (data.length - 1 - i) % 2 === 0
  return (
    // p-1 -m-1: overflow-x-auto cũng cắt theo trục dọc — chừa 4px để vòng ring-2 của cột nổi bật (+offset 1px)
    // không bị cắt ở mép, âm margin để bố cục bên ngoài không đổi.
    <div className={minWidth ? 'overflow-x-auto p-1 -m-1' : undefined}>
      <div style={minWidth ? { minWidth } : undefined}>
        {/* mt-5: chừa chỗ cho số liệu của cột cao nhất, không để bị cắt ở mép trên khung. */}
        <div className={`relative grid items-end gap-1.5 ${showValues ? 'mt-5' : ''}`} style={{ height, ...cols }}>
          {goal && goal > 0 && (
            <div className="absolute left-0 right-0 border-t-2 border-dashed border-secondary/60 z-10" style={{ bottom: `${Math.min((goal / max) * 100, 100)}%` }}>
              {/* text-xs (rem) thay vì text-[10px] (px cố định) — nhãn trục cần co giãn theo cỡ chữ
                  người dùng chọn (data-font-scale ở :root, xem index.css), px cố định thì không. */}
              <span className="absolute -top-[11px] right-0 px-1.5 rounded-md bg-surface/90 text-xs font-bold leading-5 text-secondary">Mục tiêu {fmt(goal)}</span>
            </div>
          )}
          {data.map((d, i) => {
            const h = max > 0 ? (d.value / max) * 100 : 0
            const scale = Math.max(h, d.value > 0 ? 3 : 0) / 100
            const reached = goal ? d.value >= goal : false
            return (
              <div
                key={i}
                className="relative min-w-0 h-full flex flex-col justify-end items-center animate-fade-in"
                style={{ animationDelay: `${i * 20}ms`, opacity: 0 }}
                title={`${d.label}: ${fmt(d.value)}${unit ? ` ${unit}` : ''}`}
              >
                {showValues && (
                  <span
                    className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-bold ${d.highlight ? 'text-primary' : 'text-ink-soft'}`}
                    style={{ bottom: `calc(${scale * 100}% + 2px)` }}
                  >
                    {fmt(d.value)}
                  </span>
                )}
                {/* Cột luôn cao 100% khung, chỉ scaleY theo tỉ lệ giá trị (transform-origin ở đáy).
                    Dùng CSS transition (live → scaleY(scale)) thay animate-scale-in với forwards:
                    forwards giữ transform:scale(1) sau animation, override mất scaleY(scale). */}
                <div
                  className={`w-full h-full rounded-t-md origin-bottom transition-transform duration-700 ease-out ${reached ? 'bg-success' : color} ${d.highlight ? 'ring-2 ring-offset-1 ring-primary' : 'opacity-90'}`}
                  style={{ transform: `scaleY(${live ? scale : 0})`, transitionDelay: `${i * 40}ms` }}
                />
              </div>
            )
          })}
        </div>
        <div className="grid gap-1.5 mt-1.5" style={cols}>
          {data.map((d, i) => (
            <div key={i} className={`min-w-0 text-center text-xs font-bold whitespace-nowrap ${d.highlight ? 'text-primary' : 'text-muted'}`}>
              {showLabel(i, d) ? d.label : ''}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export interface Point { label: string; value: number }

export function LineChart({ data, height = 120, stroke = palette.primary.DEFAULT }: { data: Point[]; height?: number; stroke?: string }) {
  if (data.length === 0) return null
  const vals = data.map(d => d.value)
  const min = Math.min(...vals), max = Math.max(...vals)
  const pad = (max - min) * 0.15 || 1
  const lo = min - pad, hi = max + pad
  const W = 320, H = height
  const x = (i: number) => data.length > 1 ? (i / (data.length - 1)) * W : W / 2
  const y = (v: number) => H - ((v - lo) / (hi - lo || 1)) * H
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ')
  const last = data[data.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" strokeDasharray="1200" strokeDashoffset="1200" style={{ animation: 'stroke-draw 0.8s ease forwards' }} />
      <circle cx={x(data.length - 1)} cy={y(last.value)} r={4} fill={stroke} vectorEffect="non-scaling-stroke" className="animate-scale-in" style={{ opacity: 0, animationDelay: '700ms' }} />
    </svg>
  )
}

/** Vòng tròn tiến độ tái sử dụng. */
export function Ring({ value, max, color, size = 80, children }: { value: number; max: number; color: string; size?: number; children?: React.ReactNode }) {
  const pct = max > 0 ? Math.min(value / max, 1) : 0
  const r = 34, c = 2 * Math.PI * r
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
        <circle cx="40" cy="40" r={r} stroke={palette.warm[200]} strokeWidth="7" fill="none" />
        <circle cx="40" cy="40" r={r} stroke={color} strokeWidth="7" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" className="transition-[stroke-dashoffset] duration-700 ease-out" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}
