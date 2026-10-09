/**
 * Ngày lễ truyền thống Việt Nam — tự động thêm, không cần người dùng nhập (Commad.md #2).
 * Sinh ra "sự kiện ảo" (virtual) cho từng năm, hợp nhất vào danh sách sự kiện khi đọc.
 * Không lưu DB → luôn đúng cho mọi năm (lịch âm đổi sang dương mỗi năm khác nhau).
 */
import { lunarToSolarISO } from './lunarCalendar'
import { toISO } from './dateUtils'

export interface VirtualHoliday {
  key: string // định danh ổn định trong năm, vd 'tet'
  title: string
  /** Âm lịch cố định */
  lunar?: { month: number; day: number }
  /** Dương lịch cố định */
  solar?: { month: number; day: number }
  /** Chủ nhật thứ n của một tháng (vd Ngày của Mẹ = Chủ nhật thứ 2 của tháng 5) */
  nthSunday?: { month: number; n: number }
}

const LUNAR_HOLIDAYS: VirtualHoliday[] = [
  { key: 'tet', title: 'Tết Nguyên Đán', lunar: { month: 1, day: 1 } },
  { key: 'ram-thang-gieng', title: 'Rằm tháng Giêng', lunar: { month: 1, day: 15 } },
  { key: 'gio-to', title: 'Giỗ Tổ Hùng Vương', lunar: { month: 3, day: 10 } },
  { key: 'vu-lan', title: 'Lễ Vu Lan', lunar: { month: 7, day: 15 } },
  { key: 'trung-thu', title: 'Tết Trung Thu', lunar: { month: 8, day: 15 } },
  { key: 'doan-ngo', title: 'Tết Đoan Ngọ', lunar: { month: 5, day: 5 } },
  { key: 'ong-tao', title: 'Ông Công Ông Táo', lunar: { month: 12, day: 23 } },
]

const SOLAR_HOLIDAYS: VirtualHoliday[] = [
  { key: 'tet-duong', title: 'Tết Dương lịch', solar: { month: 1, day: 1 } },
  { key: 'gp-mien-nam', title: 'Ngày Giải phóng miền Nam', solar: { month: 4, day: 30 } },
  { key: 'quoc-te-lao-dong', title: 'Quốc tế Lao động', solar: { month: 5, day: 1 } },
  { key: 'quoc-khanh', title: 'Quốc khánh', solar: { month: 9, day: 2 } },
  { key: 'noel', title: 'Lễ Giáng sinh (Noel)', solar: { month: 12, day: 25 } },
  // Những ngày gia đình hay chúc nhau (Phụ nữ, Nhà giáo, Thiếu nhi…)
  { key: 'valentine', title: 'Lễ tình nhân', solar: { month: 2, day: 14 } },
  { key: 'quoc-te-phu-nu', title: 'Quốc tế Phụ nữ', solar: { month: 3, day: 8 } },
  { key: 'quoc-te-thieu-nhi', title: 'Quốc tế Thiếu nhi', solar: { month: 6, day: 1 } },
  { key: 'thuong-binh-liet-si', title: 'Ngày Thương binh Liệt sĩ', solar: { month: 7, day: 27 } },
  { key: 'phu-nu-viet-nam', title: 'Ngày Phụ nữ Việt Nam', solar: { month: 10, day: 20 } },
  { key: 'nha-giao-viet-nam', title: 'Ngày Nhà giáo Việt Nam', solar: { month: 11, day: 20 } },
  { key: 'quan-doi-nhan-dan', title: 'Ngày Quân đội nhân dân Việt Nam', solar: { month: 12, day: 22 } },
  { key: 'ngay-cua-me', title: 'Ngày của Mẹ', nthSunday: { month: 5, n: 2 } },
  { key: 'ngay-cua-cha', title: 'Ngày của Cha', nthSunday: { month: 6, n: 3 } },
]

/** Ngày (ISO) của Chủ nhật thứ n trong tháng — dùng cho Ngày của Mẹ / Cha. */
function nthSundayISO(year: number, month: number, n: number): string {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay() // 0 = Chủ nhật
  const firstSunday = 1 + ((7 - firstDow) % 7)
  return toISO(year, month, firstSunday + (n - 1) * 7)
}

export interface HolidayOccurrence {
  id: string // 'holiday:<year>:<key>' — ổn định, dùng cho client
  title: string
  event_type: 'holiday'
  solar_date: string // YYYY-MM-DD trong năm đó
  lunar_month: number | null
  lunar_day: number | null
  is_holiday: true
}

/** Sinh toàn bộ ngày lễ cho một năm Dương lịch. */
export function holidaysForYear(year: number): HolidayOccurrence[] {
  const out: HolidayOccurrence[] = []

  for (const h of SOLAR_HOLIDAYS) {
    out.push({
      id: `holiday:${year}:${h.key}`,
      title: h.title,
      event_type: 'holiday',
      solar_date: h.nthSunday ? nthSundayISO(year, h.nthSunday.month, h.nthSunday.n) : toISO(year, h.solar!.month, h.solar!.day),
      lunar_month: null,
      lunar_day: null,
      is_holiday: true,
    })
  }

  for (const h of LUNAR_HOLIDAYS) {
    const iso = lunarToSolarISO(year, h.lunar!.month, h.lunar!.day, false)
    if (!iso) continue
    out.push({
      id: `holiday:${year}:${h.key}`,
      title: h.title,
      event_type: 'holiday',
      solar_date: iso,
      lunar_month: h.lunar!.month,
      lunar_day: h.lunar!.day,
      is_holiday: true,
    })
  }

  return out
}

/** Tất cả ngày lễ rơi vào [startISO, endISO]. */
export function holidaysInRange(startISO: string, endISO: string): HolidayOccurrence[] {
  // Lùi 1 năm: ngày âm lịch của tháng Chạp (vd 23/12 Ông Công Ông Táo) rơi vào tháng 1–2 của năm dương kế tiếp.
  const startYear = Number(startISO.slice(0, 4)) - 1
  const endYear = Number(endISO.slice(0, 4))
  const all: HolidayOccurrence[] = []
  for (let y = startYear; y <= endYear; y++) {
    all.push(...holidaysForYear(y))
  }
  return all.filter(h => h.solar_date >= startISO && h.solar_date <= endISO)
}
