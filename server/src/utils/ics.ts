import { addDaysISO } from './dateUtils'

/**
 * Sinh file `.ics` (iCalendar) từ occurrence ĐÃ KHAI TRIỂN SẴN (`getOccurrences()` ở
 * `calendar.ts`) — mỗi lần xảy ra là 1 `VEVENT` ngày cụ thể (không dùng `RRULE`).
 * Cố tình không cố ánh xạ engine lặp lại tự viết (kể cả `lunar_yearly`, không có
 * `RRULE` chuẩn tương đương) sang `RRULE` — khai triển sẵn ra ngày cụ thể luôn ĐÚNG
 * và đơn giản hơn nhiều so với cố tái tạo logic Âm lịch bằng RRULE. Xem
 * docs/project/ui-ux-upgrade-plan.md mục 5 (P1) "Xuất .ics/đồng bộ Google Calendar".
 */
interface IcsEvent {
  id: string
  title: string
  solar_date: string // 'YYYY-MM-DD' — ngày CỦA LẦN XẢY RA NÀY, không phải ngày gốc
  notes?: string | null
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
}

function toIcsDate(iso: string): string {
  return iso.replace(/-/g, '')
}

/** Bọc dòng theo giới hạn 75 octet của chuẩn iCalendar (RFC 5545) — dòng dài phải gấp xuống. */
function foldLine(line: string): string {
  if (line.length <= 75) return line
  const parts: string[] = []
  let rest = line
  while (rest.length > 75) {
    parts.push(rest.slice(0, 75))
    rest = ' ' + rest.slice(75)
  }
  parts.push(rest)
  return parts.join('\r\n')
}

export function buildIcs(events: IcsEvent[], calendarName: string): string {
  const dtstamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Golden Memories//VN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldLine(`X-WR-CALNAME:${escapeIcsText(calendarName)}`),
  ]
  for (const ev of events) {
    const start = toIcsDate(ev.solar_date)
    // DTEND ngày kế tiếp — theo chuẩn iCal, sự kiện cả ngày dùng end EXCLUSIVE.
    const end = toIcsDate(addDaysISO(ev.solar_date, 1))
    lines.push('BEGIN:VEVENT')
    lines.push(foldLine(`UID:${ev.id}-${start}@goldenmemories.vn`))
    lines.push(`DTSTAMP:${dtstamp}`)
    lines.push(`DTSTART;VALUE=DATE:${start}`)
    lines.push(`DTEND;VALUE=DATE:${end}`)
    lines.push(foldLine(`SUMMARY:${escapeIcsText(ev.title)}`))
    if (ev.notes) lines.push(foldLine(`DESCRIPTION:${escapeIcsText(ev.notes)}`))
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
