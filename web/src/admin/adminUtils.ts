import { PLANS } from '../config/constants'

// Tên gói hiển thị nhất quán toàn app — plan='free' là ID nội bộ lịch sử (gói BASIC trả phí), không phải "miễn phí".
export function planLabel(planId: string | null): string {
  return Object.values(PLANS).find(p => p.id === planId)?.label ?? (planId ?? '—')
}

export function fmt(n: number): string { return n.toLocaleString('vi-VN') }

export function fmtBytes(bytes: number): string {
  if (!bytes) return '0 MB'
  const gb = bytes / 1024 ** 3
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  return `${(bytes / 1024 ** 2).toFixed(0)} MB`
}

/** "2026-07-08" → "8/7" cho nhãn trục biểu đồ */
export function dayLabel(date: string): string {
  const [, m, d] = date.split('-')
  return `${parseInt(d)}/${parseInt(m)}`
}
