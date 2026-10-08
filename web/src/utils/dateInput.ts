/**
 * Nhập ngày không đầy đủ (chỉ năm / năm-tháng / đầy đủ) và âm lịch cho cây dòng họ. Hàm thuần — test ở server/tests/personForm.test.ts.
 * Chuỗi API: 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD'.
 */
export interface DateParts { y: string; m: string; d: string }
export const EMPTY_DATE: DateParts = { y: '', m: '', d: '' }

export function partsFromString(s: string | null | undefined): DateParts {
  if (!s) return { ...EMPTY_DATE }
  const [y = '', m = '', d = ''] = s.split('-')
  return { y, m: m ? String(Number(m)) : '', d: d ? String(Number(d)) : '' }
}

export interface DateResult { value: string | null; error: string | null }

export function stringFromParts(p: DateParts, now: Date = new Date(), label = 'Ngày'): DateResult {
  const y = p.y.trim(); const m = p.m.trim(); const d = p.d.trim()
  if (!y && !m && !d) return { value: null, error: null }
  if (!y) return { value: null, error: `${label}: hãy nhập năm` }
  if (!/^\d{4}$/.test(y)) return { value: null, error: `${label}: năm phải có 4 chữ số` }
  const yy = Number(y)
  if (yy < 1000 || yy > now.getFullYear() + 1) return { value: null, error: `${label}: năm không hợp lệ` }
  if (!m) return d ? { value: null, error: `${label}: hãy nhập tháng trước khi nhập ngày` } : { value: y, error: null }
  const mm = Number(m)
  if (!Number.isInteger(mm) || mm < 1 || mm > 12) return { value: null, error: `${label}: tháng phải từ 1 đến 12` }
  const ms = String(mm).padStart(2, '0')
  if (!d) return { value: `${y}-${ms}`, error: null }
  const dd = Number(d)
  const dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate()
  if (!Number.isInteger(dd) || dd < 1 || dd > dim) return { value: null, error: `${label}: tháng ${mm}/${y} chỉ có ${dim} ngày` }
  return { value: `${y}-${ms}-${String(dd).padStart(2, '0')}`, error: null }
}

/** Âm lịch: ngày 1–30, tháng 1–12; để trống cả hai = không nhập. */
export function validateLunar(day: string, month: string, label = 'Âm lịch'): { day: number | null; month: number | null; error: string | null } {
  const d = day.trim(); const m = month.trim()
  if (!d && !m) return { day: null, month: null, error: null }
  const dn = Number(d); const mn = Number(m)
  if (!Number.isInteger(dn) || dn < 1 || dn > 30) return { day: null, month: null, error: `${label}: ngày phải từ 1 đến 30` }
  if (!Number.isInteger(mn) || mn < 1 || mn > 12) return { day: null, month: null, error: `${label}: tháng phải từ 1 đến 12` }
  return { day: dn, month: mn, error: null }
}

/** Hiển thị ngày không đầy đủ theo kiểu Việt: 1950 · 03/1950 · 17/03/1950. */
export function formatViDate(s: string | null | undefined): string {
  if (!s) return ''
  const [y, m, d] = s.split('-')
  if (d) return `${d}/${m}/${y}`
  if (m) return `${m}/${y}`
  return y
}
