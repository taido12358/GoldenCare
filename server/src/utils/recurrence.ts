/**
 * Engine sự kiện lặp lại (Commad.md #1).
 * Khai triển một sự kiện đã lưu thành các "lần xảy ra" (occurrence) trong khoảng ngày.
 * Hỗ trợ: none, daily, weekly, monthly (theo ngày hoặc thứ-tuần-thứ-N), yearly, lunar_yearly.
 */
import { lunarToSolarISO } from './lunarCalendar'
import { toISO, parseISO, weekdayOf, addDaysISO, nthWeekdayOfMonth } from './dateUtils'

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'lunar_yearly'

export interface RecurringEvent {
  solar_date: string | null // 'YYYY-MM-DD'
  lunar_month: number | null
  lunar_day: number | null
  is_leap_month?: boolean | number | null
  recurrence: Recurrence
  recurrence_interval?: number | null
  recurrence_weekday?: number | null
  recurrence_week_of_month?: number | null
  recurrence_end_date?: string | null
}

const MAX_OCCURRENCES = 1000

/** Khai triển 1 sự kiện → mảng ngày ISO (đã sắp xếp) nằm trong [startISO, endISO]. */
export function expandOccurrences(ev: RecurringEvent, startISO: string, endISO: string): string[] {
  const interval = Math.max(1, ev.recurrence_interval || 1)
  const endCap = ev.recurrence_end_date && ev.recurrence_end_date < endISO ? ev.recurrence_end_date : endISO
  if (endCap < startISO) return []

  const inRange = (iso: string) => iso >= startISO && iso <= endCap
  const result: string[] = []

  switch (ev.recurrence) {
    case 'none': {
      if (ev.solar_date && inRange(ev.solar_date)) result.push(ev.solar_date)
      break
    }

    case 'daily': {
      if (!ev.solar_date) break
      // Mốc đầu tiên >= startISO, căn theo bước interval kể từ solar_date.
      let cur = ev.solar_date
      if (cur < startISO) {
        const gap = Math.ceil((Date.parse(startISO) - Date.parse(cur)) / 86400000)
        const steps = Math.ceil(gap / interval)
        cur = addDaysISO(ev.solar_date, steps * interval)
      }
      let guard = 0
      while (cur <= endCap && guard++ < MAX_OCCURRENCES) {
        if (cur >= startISO) result.push(cur)
        cur = addDaysISO(cur, interval)
      }
      break
    }

    case 'weekly': {
      if (!ev.solar_date) break
      const weekday = ev.recurrence_weekday ?? weekdayOf(ev.solar_date)
      // Lần đầu tiên đúng thứ kể từ solar_date.
      let cur = ev.solar_date
      const baseDow = weekdayOf(cur)
      cur = addDaysISO(cur, (weekday - baseDow + 7) % 7)
      // Bước nhảy = interval tuần.
      if (cur < startISO) {
        const weeksGap = Math.ceil((Date.parse(startISO) - Date.parse(cur)) / (86400000 * 7))
        const steps = Math.ceil(weeksGap / interval)
        cur = addDaysISO(cur, steps * interval * 7)
      }
      let guard = 0
      while (cur <= endCap && guard++ < MAX_OCCURRENCES) {
        if (cur >= startISO) result.push(cur)
        cur = addDaysISO(cur, interval * 7)
      }
      break
    }

    case 'monthly': {
      if (!ev.solar_date) break
      const base = parseISO(ev.solar_date)
      const startY = Number(startISO.slice(0, 4))
      const startM = Number(startISO.slice(5, 7))
      // Số tháng tuyệt đối để căn interval.
      const baseAbs = base.year * 12 + (base.month - 1)
      let abs = startY * 12 + (startM - 1)
      // Lùi 1 tháng phòng occurrence rơi cuối tháng trước.
      abs -= 1
      // Căn theo interval kể từ baseAbs.
      const rem = ((abs - baseAbs) % interval + interval) % interval
      abs += rem === 0 ? 0 : interval - rem
      let guard = 0
      while (guard++ < MAX_OCCURRENCES) {
        const y = Math.floor(abs / 12)
        const m = (abs % 12) + 1
        const iso = monthlyDate(ev, base, y, m)
        if (iso && iso > endCap) break
        if (iso && inRange(iso)) result.push(iso)
        abs += interval
        if (y > Number(endCap.slice(0, 4)) + 1) break
      }
      break
    }

    case 'yearly': {
      if (!ev.solar_date) break
      const base = parseISO(ev.solar_date)
      const startY = Number(startISO.slice(0, 4))
      const endY = Number(endCap.slice(0, 4))
      for (let y = startY - 1; y <= endY + 1; y++) {
        if ((y - base.year) % interval !== 0) continue
        // Bỏ qua 29/2 ở năm không nhuận.
        const daysInMonth = new Date(Date.UTC(y, base.month, 0)).getUTCDate()
        if (base.day > daysInMonth) continue
        const iso = toISO(y, base.month, base.day)
        if (inRange(iso)) result.push(iso)
      }
      break
    }

    case 'lunar_yearly': {
      if (ev.lunar_month == null || ev.lunar_day == null) break
      const startY = Number(startISO.slice(0, 4))
      const endY = Number(endCap.slice(0, 4))
      const leap = !!ev.is_leap_month
      for (let y = startY - 1; y <= endY + 1; y++) {
        const iso = lunarToSolarISO(y, ev.lunar_month, ev.lunar_day, leap)
        if (iso && inRange(iso)) result.push(iso)
      }
      break
    }
  }

  return Array.from(new Set(result)).sort()
}

function monthlyDate(
  ev: RecurringEvent,
  base: { year: number; month: number; day: number },
  y: number,
  m: number,
): string | null {
  if (ev.recurrence_week_of_month && ev.recurrence_weekday != null) {
    return nthWeekdayOfMonth(y, m, ev.recurrence_weekday, ev.recurrence_week_of_month)
  }
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  if (base.day > daysInMonth) return null
  return toISO(y, m, base.day)
}
