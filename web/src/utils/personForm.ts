import { DateParts, EMPTY_DATE, partsFromString, stringFromParts, validateLunar } from './dateInput'

/** Trạng thái biểu mẫu người trên cây + chuyển đổi sang payload API. Hàm thuần — test ở server/tests/personForm.test.ts. */
export interface PersonFormState {
  family_name: string
  given_name: string
  display_name: string
  /** người dùng đã tự sửa tên hiển thị (ngừng tự ghép họ + tên) */
  display_touched: boolean
  aliases: string
  gender: 'male' | 'female' | 'unknown'
  birth: DateParts
  birth_lunar_day: string; birth_lunar_month: string; birth_lunar_is_leap: boolean
  is_deceased: boolean
  death: DateParts
  death_lunar_day: string; death_lunar_month: string; death_lunar_is_leap: boolean
  burial_place: string
  bio: string
  family_id: string
  visibility: 'group' | 'branch' | 'private_details'
}

export const EMPTY_FORM: PersonFormState = {
  family_name: '', given_name: '', display_name: '', display_touched: false, aliases: '', gender: 'unknown',
  birth: { ...EMPTY_DATE }, birth_lunar_day: '', birth_lunar_month: '', birth_lunar_is_leap: false,
  is_deceased: false, death: { ...EMPTY_DATE }, death_lunar_day: '', death_lunar_month: '', death_lunar_is_leap: false,
  burial_place: '', bio: '', family_id: '', visibility: 'group',
}

export interface PersonLike {
  family_name: string; given_name: string; display_name: string; alias_names: string[]; gender: string
  birth_date: string | null; birth_lunar_day: number | null; birth_lunar_month: number | null; birth_lunar_is_leap: boolean
  is_deceased: boolean
  death_date: string | null; death_lunar_day: number | null; death_lunar_month: number | null; death_lunar_is_leap: boolean
  burial_place: string | null; bio: string | null; family_id: string | null; visibility: string
}

export function composeDisplayName(family: string, given: string): string { return `${family.trim()} ${given.trim()}`.trim().replace(/\s+/g, ' ') }

export function stateFromPerson(p: PersonLike): PersonFormState {
  return {
    family_name: p.family_name, given_name: p.given_name, display_name: p.display_name,
    display_touched: p.display_name !== composeDisplayName(p.family_name, p.given_name),
    aliases: p.alias_names.join(', '),
    gender: p.gender === 'male' || p.gender === 'female' ? p.gender : 'unknown',
    birth: partsFromString(p.birth_date), birth_lunar_day: p.birth_lunar_day ? String(p.birth_lunar_day) : '', birth_lunar_month: p.birth_lunar_month ? String(p.birth_lunar_month) : '', birth_lunar_is_leap: p.birth_lunar_is_leap,
    is_deceased: p.is_deceased,
    death: partsFromString(p.death_date), death_lunar_day: p.death_lunar_day ? String(p.death_lunar_day) : '', death_lunar_month: p.death_lunar_month ? String(p.death_lunar_month) : '', death_lunar_is_leap: p.death_lunar_is_leap,
    burial_place: p.burial_place ?? '', bio: p.bio ?? '', family_id: p.family_id ?? '',
    visibility: (['group', 'branch', 'private_details'].includes(p.visibility) ? p.visibility : 'group') as PersonFormState['visibility'],
  }
}

export interface PayloadResult { payload: Record<string, unknown>; errors: string[] }

/**
 * Tạo payload. Tạo mới (`orig` không có): gửi mọi trường có giá trị. Sửa: chỉ gửi trường ĐÃ ĐỔI (để PATCH không đè dữ liệu bị che
 * và để âm lịch tự tính lại khi chỉ đổi ngày dương). Âm lịch chỉ gửi khi người dùng đã sửa chúng.
 */
export function buildPersonPayload(s: PersonFormState, orig?: PersonLike, now: Date = new Date()): PayloadResult {
  const errors: string[] = []
  const out: Record<string, unknown> = {}
  const o = orig ? stateFromPerson(orig) : null
  const display = s.display_touched ? s.display_name.trim() : composeDisplayName(s.family_name, s.given_name)
  if (!display) errors.push('Hãy nhập tên')
  const put = (k: string, v: unknown, ov: unknown): void => { if (!o || JSON.stringify(v) !== JSON.stringify(ov)) out[k] = v }

  put('family_name', s.family_name.trim(), o?.family_name.trim())
  put('given_name', s.given_name.trim(), o?.given_name.trim())
  put('display_name', display, o?.display_name)
  put('gender', s.gender, o?.gender)
  const aliases = s.aliases.split(',').map(x => x.trim()).filter(Boolean)
  if (aliases.length > 10) errors.push('Tên gọi khác tối đa 10 tên')
  put('alias_names', aliases, o ? o.aliases.split(',').map(x => x.trim()).filter(Boolean) : undefined)

  const birth = stringFromParts(s.birth, now, 'Ngày sinh'); if (birth.error) errors.push(birth.error)
  const death = s.is_deceased ? stringFromParts(s.death, now, 'Ngày mất') : { value: null, error: null }; if (death.error) errors.push(death.error)
  put('birth_date', birth.value, o ? stringFromParts(o.birth, now).value : undefined)
  put('is_deceased', s.is_deceased, o?.is_deceased)
  put('death_date', s.is_deceased ? death.value : null, o ? (o.is_deceased ? stringFromParts(o.death, now).value : null) : undefined)

  const lunar = (p: 'birth' | 'death', label: string): void => {
    if (p === 'death' && !s.is_deceased) return
    const day = s[`${p}_lunar_day`]; const month = s[`${p}_lunar_month`]; const leap = s[`${p}_lunar_is_leap`]
    const touched = !o || day !== o[`${p}_lunar_day`] || month !== o[`${p}_lunar_month`] || leap !== o[`${p}_lunar_is_leap`]
    if (!touched) return
    const v = validateLunar(day, month, label); if (v.error) { errors.push(v.error); return }
    if (v.day !== null || o) { out[`${p}_lunar_day`] = v.day; out[`${p}_lunar_month`] = v.month; out[`${p}_lunar_is_leap`] = v.day !== null ? leap : false }
  }
  lunar('birth', 'Âm lịch ngày sinh'); lunar('death', 'Âm lịch ngày mất')

  put('burial_place', s.burial_place.trim() || null, o ? o.burial_place.trim() || null : undefined)
  put('bio', s.bio.trim() || null, o ? o.bio.trim() || null : undefined)
  put('family_id', s.family_id || null, o ? o.family_id || null : undefined)
  put('visibility', s.visibility, o?.visibility)
  if (!orig) {
    // tạo mới: bỏ các giá trị rỗng không cần thiết để payload gọn
    for (const k of ['burial_place', 'bio', 'birth_date', 'death_date', 'family_id']) if (out[k] === null) delete out[k]
    if (Array.isArray(out.alias_names) && out.alias_names.length === 0) delete out.alias_names
    if (out.is_deceased === false) delete out.is_deceased
  }
  return { payload: out, errors }
}
