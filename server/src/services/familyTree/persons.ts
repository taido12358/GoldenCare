import { solarToLunar } from '../../utils/lunarCalendar'

/**
 * Logic thuần (không DB) cho "người trong gia phả": ngày không đầy đủ, kiểm tra đầu vào.
 * Ngày lưu cột DATE + `*_precision`: năm → YYYY-01-01, tháng → YYYY-MM-01. API nhận/trả chuỗi 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD'.
 */
export type Precision = 'day' | 'month' | 'year' | 'unknown'

export interface PartialDate { date: string; precision: Precision }

const MIN_YEAR = 1000

export function parsePartialDate(v: unknown, now: Date = new Date()): PartialDate | null {
  if (typeof v !== 'string') return null
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(v.trim())
  if (!m) return null
  const y = Number(m[1]); const mo = m[2] ? Number(m[2]) : 1; const d = m[3] ? Number(m[3]) : 1
  if (y < MIN_YEAR || y > now.getUTCFullYear() + 1) return null
  if (mo < 1 || mo > 12 || d < 1) return null
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  if (d > dim) return null
  const precision: Precision = m[3] ? 'day' : m[2] ? 'month' : 'year'
  return { date: `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, precision }
}

/** Ngược lại: chuỗi YYYY-MM-DD (từ DATE_FORMAT) + precision → 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | null. */
export function formatPartialDate(date: string | null | undefined, precision: string | null | undefined): string | null {
  if (!date || !precision || precision === 'unknown') return null
  if (precision === 'year') return date.slice(0, 4)
  if (precision === 'month') return date.slice(0, 7)
  return date.slice(0, 10)
}

/** So sánh theo độ chính xác thô hơn của hai ngày: <0 nếu a trước b. */
export function comparePartial(a: PartialDate, b: PartialDate): number {
  const rank = { year: 4, month: 7, day: 10, unknown: 4 } as const
  const len = Math.min(rank[a.precision], rank[b.precision])
  const x = a.date.slice(0, len); const y = b.date.slice(0, len)
  return x < y ? -1 : x > y ? 1 : 0
}

/** Các cột DB sẽ ghi (đã chuẩn hoá). `avatar_url` & `family_id` do route kiểm tiếp (quyền/IDOR). */
export type PersonColumns = Record<string, string | number | null>

export interface Validated { errors: string[]; columns: PersonColumns }

const GENDERS = new Set(['male', 'female', 'unknown'])
const VISIBILITIES = new Set(['group', 'branch', 'private_details'])
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)

function str(body: Record<string, unknown>, key: string, max: number, label: string, errors: string[], cols: PersonColumns, nullable = false): void {
  if (!has(body, key)) return
  const v = body[key]
  if (v === null && nullable) { cols[key] = null; return }
  if (typeof v !== 'string') { errors.push(`${label} không hợp lệ`); return }
  const t = v.trim()
  if (t.length > max) { errors.push(`${label} tối đa ${max} ký tự`); return }
  cols[key] = nullable && t === '' ? null : t
}

function lunarPart(body: Record<string, unknown>, p: 'birth' | 'death', label: string, errors: string[], cols: PersonColumns): boolean {
  let provided = false
  for (const f of ['lunar_day', 'lunar_month'] as const) {
    const key = `${p}_${f}`
    if (!has(body, key)) continue
    provided = true
    const v = body[key]
    if (v === null) { cols[key] = null; continue }
    const max = f === 'lunar_day' ? 30 : 12
    if (!Number.isInteger(v) || (v as number) < 1 || (v as number) > max) { errors.push(`${label} âm lịch (${f === 'lunar_day' ? 'ngày' : 'tháng'}) không hợp lệ`); continue }
    cols[key] = v as number
  }
  const leap = `${p}_lunar_is_leap`
  if (has(body, leap)) {
    provided = true
    if (typeof body[leap] !== 'boolean') errors.push(`${label} âm lịch (tháng nhuận) không hợp lệ`)
    else cols[leap] = body[leap] ? 1 : 0
  }
  return provided
}

/**
 * Kiểm tra + chuẩn hoá đầu vào. `create`: bắt buộc có tên. Trường lạ bị bỏ qua (không bao giờ nhận
 * user_id/created_by/deleted_at từ client). Mọi thông báo bằng tiếng Việt, dùng được trực tiếp cho client.
 */
export function validatePersonInput(raw: unknown, mode: 'create' | 'update', now: Date = new Date()): Validated {
  const errors: string[] = []
  const columns: PersonColumns = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { errors: ['Dữ liệu không hợp lệ'], columns }
  const body = raw as Record<string, unknown>

  str(body, 'family_name', 60, 'Họ', errors, columns)
  str(body, 'given_name', 100, 'Tên', errors, columns)
  str(body, 'display_name', 160, 'Tên hiển thị', errors, columns)
  str(body, 'burial_place', 255, 'Nơi an táng', errors, columns, true)
  str(body, 'bio', 5000, 'Tiểu sử', errors, columns, true)

  if (mode === 'create' && columns.display_name === undefined) {
    const composed = `${columns.family_name ?? ''} ${columns.given_name ?? ''}`.trim()
    if (composed) columns.display_name = composed
  }
  if (mode === 'create' && !columns.display_name) errors.push('Tên người là bắt buộc')
  if (mode === 'update' && has(body, 'display_name') && !columns.display_name) errors.push('Tên hiển thị không được để trống')

  if (has(body, 'gender')) {
    if (typeof body.gender !== 'string' || !GENDERS.has(body.gender)) errors.push('Giới tính không hợp lệ')
    else columns.gender = body.gender
  }
  if (has(body, 'visibility')) {
    if (typeof body.visibility !== 'string' || !VISIBILITIES.has(body.visibility)) errors.push('Chế độ hiển thị không hợp lệ')
    else columns.visibility = body.visibility
  }
  if (has(body, 'alias_names')) {
    const a = body.alias_names
    if (a === null) columns.alias_names = null
    else if (!Array.isArray(a) || a.length > 10 || a.some(x => typeof x !== 'string' || x.trim().length === 0 || x.length > 100)) errors.push('Tên gọi khác không hợp lệ (tối đa 10 tên, mỗi tên ≤ 100 ký tự)')
    else columns.alias_names = JSON.stringify(a.map(x => (x as string).trim()))
  }
  if (has(body, 'avatar_url')) {
    if (body.avatar_url !== null && typeof body.avatar_url !== 'string') errors.push('Ảnh đại diện không hợp lệ')
    else columns.avatar_url = (body.avatar_url as string | null) || null
  }
  if (has(body, 'family_id')) {
    if (body.family_id !== null && typeof body.family_id !== 'string') errors.push('Nhánh không hợp lệ')
    else columns.family_id = (body.family_id as string | null) || null
  }

  // Ngày sinh / mất
  let birth: PartialDate | null | undefined
  if (has(body, 'birth_date')) {
    birth = body.birth_date === null ? null : parsePartialDate(body.birth_date, now)
    if (body.birth_date !== null && !birth) errors.push('Ngày sinh không hợp lệ (dùng năm, năm-tháng hoặc năm-tháng-ngày)')
    else { columns.birth_date = birth ? birth.date : null; columns.birth_precision = birth ? birth.precision : 'unknown' }
  }
  let death: PartialDate | null | undefined
  if (has(body, 'death_date')) {
    death = body.death_date === null ? null : parsePartialDate(body.death_date, now)
    if (body.death_date !== null && !death) errors.push('Ngày mất không hợp lệ (dùng năm, năm-tháng hoặc năm-tháng-ngày)')
    else { columns.death_date = death ? death.date : null; columns.death_precision = death ? death.precision : 'unknown' }
  }
  if (has(body, 'is_deceased')) {
    if (typeof body.is_deceased !== 'boolean') errors.push('Trạng thái đã mất không hợp lệ')
    else columns.is_deceased = body.is_deceased ? 1 : 0
  }
  if (death && !has(body, 'is_deceased')) columns.is_deceased = 1
  if (death && has(body, 'is_deceased') && body.is_deceased === false) errors.push('Có ngày mất thì phải đánh dấu là đã mất')
  if (birth && death && comparePartial(death, birth) < 0) errors.push('Ngày mất không được trước ngày sinh')

  // Âm lịch: người dùng nhập thì dùng; không nhập mà có ngày dương đầy đủ → tự quy đổi.
  const birthLunarGiven = lunarPart(body, 'birth', 'Ngày sinh', errors, columns)
  const deathLunarGiven = lunarPart(body, 'death', 'Ngày mất', errors, columns)
  const auto = (p: 'birth' | 'death', d: PartialDate | null | undefined, given: boolean): void => {
    if (given || !d || d.precision !== 'day') return
    const [y, m, dd] = d.date.split('-').map(Number)
    const l = solarToLunar(y, m, dd)
    columns[`${p}_lunar_day`] = l.lunarDay; columns[`${p}_lunar_month`] = l.lunarMonth; columns[`${p}_lunar_is_leap`] = l.isLeapMonth ? 1 : 0
  }
  auto('birth', birth, birthLunarGiven)
  auto('death', death, deathLunarGiven)
  // Xoá ngày dương → xoá luôn âm lịch (nếu client không gửi âm lịch riêng)
  if (birth === null && !birthLunarGiven) Object.assign(columns, { birth_lunar_day: null, birth_lunar_month: null, birth_lunar_is_leap: 0 })
  if (death === null && !deathLunarGiven) Object.assign(columns, { death_lunar_day: null, death_lunar_month: null, death_lunar_is_leap: 0 })

  return { errors, columns }
}

/** utf8mb4_unicode_ci bỏ qua dấu thanh/mũ nhưng KHÔNG coi đ = d → gấp đ/Đ về d/D ở cả dữ liệu (trong SQL) lẫn từ khoá (ở đây). */
export function foldVietnameseD(s: string): string { return s.replace(/đ/g, 'd').replace(/Đ/g, 'D') }
