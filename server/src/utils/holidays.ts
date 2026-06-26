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
}

const LUNAR_HOLIDAYS: VirtualHoliday[] = [
  { key: 'tet', title: 'Tết Nguyên Đán', lunar: { month: 1, day: 1 } },
  { key: 'ram-thang-gieng', title: 'Rằm tháng Giêng', lunar: { month: 1, day: 15 } },
  { key: 'gio-to', title: 'Giỗ Tổ Hùng Vương', lunar: { month: 3, day: 10 } },
  { key: 'vu-lan', title: 'Lễ Vu Lan', lunar: { month: 7, day: 15 } },
  { key: 'trung-thu', title: 'Tết Trung Thu', lunar: { month: 8, day: 15 } },
]

const SOLAR_HOLIDAYS: VirtualHoliday[] = [
  { key: 'tet-duong', title: 'Tết Dương lịch', solar: { month: 1, day: 1 } },
  { key: 'gp-mien-nam', title: 'Ngày Giải phóng miền Nam', solar: { month: 4, day: 30 } },
  { key: 'quoc-te-lao-dong', title: 'Quốc tế Lao động', solar: { month: 5, day: 1 } },
  { key: 'quoc-khanh', title: 'Quốc khánh', solar: { month: 9, day: 2 } },
  { key: 'noel', title: 'Lễ Giáng sinh (Noel)', solar: { month: 12, day: 25 } },
]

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
      solar_date: toISO(year, h.solar!.month, h.solar!.day),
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
  const startYear = Number(startISO.slice(0, 4))
  const endYear = Number(endISO.slice(0, 4))
  const all: HolidayOccurrence[] = []
  for (let y = startYear; y <= endYear; y++) {
    all.push(...holidaysForYear(y))
  }
  return all.filter(h => h.solar_date >= startISO && h.solar_date <= endISO)
}
