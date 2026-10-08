/**
 * Dòng "năm sinh – năm mất · tuổi" bằng lời dễ hiểu cho thẻ người trên cây (người lớn tuổi cũng đọc được):
 *   còn sống   → "1950 – nay · 75 tuổi"
 *   đã mất     → "1930 – 2005 · thọ 75"
 *   thiếu dữ liệu → "1930 – ?" / "mất 2005" / "Đã mất" / "" (không bịa số)
 * Hàm thuần để test được (server/tests/lifeText.test.ts).
 */
export interface LifeInput { birth_date?: string | null; death_date?: string | null; is_deceased?: boolean }

const year = (d: string | null | undefined): number | null => {
  const n = d ? parseInt(d.slice(0, 4), 10) : NaN
  return Number.isFinite(n) ? n : null
}

export function lifeText(p: LifeInput, nowYear: number = new Date().getFullYear()): string {
  const b = year(p.birth_date); const d = year(p.death_date)
  const dead = !!p.is_deceased || d !== null
  if (dead) {
    if (b !== null && d !== null) return d >= b ? `${b} – ${d} · thọ ${d - b}` : `${b} – ${d}`
    if (b !== null) return `${b} – ?`
    if (d !== null) return `mất ${d}`
    return 'Đã mất'
  }
  if (b !== null) return nowYear >= b ? `${b} – nay · ${nowYear - b} tuổi` : `${b}`
  return ''
}
