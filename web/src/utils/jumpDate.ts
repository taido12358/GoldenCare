/**
 * Ô "Nhảy tới ngày" ở Lịch: gõ tay để tìm ngày nhanh. Hàm thuần — test ở server/tests/jumpDate.test.ts.
 * Chấp nhận (dấu ngăn cách: / - . hoặc khoảng trắng):
 *   "15/3"        → ngày 15 tháng 3 của năm đang xem
 *   "15/03/2026"  → ngày đầy đủ ("15/3/26" hiểu là 2026)
 *   "3/2026"      → cả tháng 3/2026
 *   "2027"        → cả năm 2027
 */
export type JumpTarget =
  | { kind: 'day'; year: number; month: number; day: number; iso: string }
  | { kind: 'month'; year: number; month: number }
  | { kind: 'year'; year: number }

const pad = (n: number) => String(n).padStart(2, '0')
const MIN_YEAR = 1900
const MAX_YEAR = 2100

function fullYear(raw: string): number | null {
  if (!/^\d{1,4}$/.test(raw)) return null
  let y = Number(raw)
  if (raw.length <= 2) y += 2000 // "26" → 2026
  return y >= MIN_YEAR && y <= MAX_YEAR ? y : null
}

function validDay(y: number, m: number, d: number): boolean {
  return Number.isInteger(d) && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/** `viewYear` = năm đang xem, dùng khi người dùng chỉ gõ ngày/tháng. Trả null nếu không hiểu. */
export function parseJumpDate(input: string, viewYear: number): JumpTarget | null {
  const parts = input.trim().split(/[\s/.-]+/).filter(Boolean)
  if (parts.length === 0 || parts.length > 3 || parts.some(p => !/^\d+$/.test(p))) return null

  if (parts.length === 1) {
    if (parts[0].length !== 4) return null // một số đơn lẻ chỉ hiểu là năm khi đủ 4 chữ số
    const y = fullYear(parts[0])
    return y ? { kind: 'year', year: y } : null
  }

  if (parts.length === 2) {
    const a = Number(parts[0]); const b = Number(parts[1])
    // "3/2026": phần thứ hai là năm (4 chữ số)
    if (parts[1].length === 4) {
      const y = fullYear(parts[1])
      return y && a >= 1 && a <= 12 ? { kind: 'month', year: y, month: a } : null
    }
    // "15/3": ngày/tháng của năm đang xem
    if (b < 1 || b > 12 || !validDay(viewYear, b, a)) return null
    return { kind: 'day', year: viewYear, month: b, day: a, iso: `${viewYear}-${pad(b)}-${pad(a)}` }
  }

  const d = Number(parts[0]); const m = Number(parts[1]); const y = fullYear(parts[2])
  if (!y || m < 1 || m > 12 || !validDay(y, m, d)) return null
  return { kind: 'day', year: y, month: m, day: d, iso: `${y}-${pad(m)}-${pad(d)}` }
}
