/** Tiện ích ngày tháng (server) — làm việc với chuỗi `YYYY-MM-DD` theo giờ VN. */

/** Hôm nay (giờ VN +7) dạng `YYYY-MM-DD`. */
export function todayISO(): string {
  const now = new Date()
  // Quy về mốc 00:00 +07:00
  const vn = new Date(now.getTime() + 7 * 3600 * 1000)
  return vn.toISOString().slice(0, 10)
}

/**
 * Mốc 00:00 giờ VN của ngày `dateISO`, quy đổi ra chuỗi DATETIME UTC (`YYYY-MM-DD HH:MM:SS`) để so
 * sánh trực tiếp với cột `created_at` (MySQL TIMESTAMP lưu UTC nội bộ). Dùng thay cho CURDATE()/NOW()
 * trong SQL — MySQL (Docker, không set TZ) chạy CURDATE() theo giờ UTC của server DB chứ không phải
 * giờ VN, nên ranh giới "hôm nay" bị lệch 1 ngày trong khoảng 00:00–07:00 giờ VN mỗi ngày.
 */
export function vnMidnightUTC(dateISO: string): string {
  const t = Date.parse(`${dateISO.slice(0, 10)}T00:00:00+07:00`)
  return new Date(t).toISOString().slice(0, 19).replace('T', ' ')
}

/** Tạo chuỗi ISO từ y/m/d. */
export function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Tách `YYYY-MM-DD` → {year, month, day}. */
export function parseISO(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return { year: y, month: m, day: d }
}

/** Số ngày giữa hai mốc ISO (b - a), tính theo UTC nên không lệch DST. */
export function daysBetween(aISO: string, bISO: string): number {
  const a = Date.parse(aISO.slice(0, 10) + 'T00:00:00Z')
  const b = Date.parse(bISO.slice(0, 10) + 'T00:00:00Z')
  return Math.round((b - a) / 86400000)
}

/** Cộng n ngày vào mốc ISO. */
export function addDaysISO(iso: string, n: number): string {
  const t = Date.parse(iso.slice(0, 10) + 'T00:00:00Z') + n * 86400000
  return new Date(t).toISOString().slice(0, 10)
}

/** Thứ trong tuần của mốc ISO (0 = Chủ nhật … 6 = Thứ Bảy). */
export function weekdayOf(iso: string): number {
  return new Date(iso.slice(0, 10) + 'T00:00:00Z').getUTCDay()
}

/** Ngày Dương lịch của "thứ <weekday> tuần thứ <nth>" trong tháng (year, month). */
export function nthWeekdayOfMonth(year: number, month: number, weekday: number, nth: number): string | null {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  let day = 1 + ((weekday - firstDow + 7) % 7) + (nth - 1) * 7
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day > daysInMonth) return null
  return toISO(year, month, day)
}
