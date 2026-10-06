import { v4 as uuid } from 'uuid'
import { query } from '../../config/db'
import { solarToLunar, lunarToSolarISO } from '../../utils/lunarCalendar'

/**
 * Đồng bộ ngày giỗ / sinh nhật của người trên cây sang Lịch (ADR-0016, TASK-046).
 *  - Giỗ: người đã mất có ngày mất âm lịch (hoặc ngày mất dương đủ ngày → tự quy đổi) → sự kiện `death_anniversary` lặp âm lịch hằng
 *    năm, phạm vi `group` (cả dòng họ thấy).
 *  - Sinh nhật: người còn sống có ngày sinh ĐỦ NGÀY → `birthday` lặp dương hằng năm, phạm vi `family` (chỉ nhánh — vì ngày sinh
 *    đầy đủ của người sống không được lộ ra ngoài nhánh; bỏ qua nếu hồ sơ đặt "chỉ quản trị và chính chủ").
 * Chỉ sự kiện do hệ thống tạo (`auto_generated=1`) được tự cập nhật/xoá; sự kiện người dùng tự nhập tay không bị đụng và nếu đã có
 * sự kiện tay trùng (cùng loại + tên + ngày) thì KHÔNG tạo thêm bản tự động.
 */
export interface SyncPerson {
  id: string; family_group_id: string; family_id: string | null; display_name: string
  is_deceased: number; visibility: string; created_by: string | null; deleted_at: unknown
  birth_date: string | null; birth_precision: string
  death_date: string | null; death_precision: string
  death_lunar_day: number | null; death_lunar_month: number | null; death_lunar_is_leap: number
}

export interface DesiredEvent {
  event_type: 'death_anniversary' | 'birthday'
  title: string
  recurrence: 'lunar_yearly' | 'yearly'
  solar_date: string | null
  lunar_month: number | null; lunar_day: number | null; is_leap_month: number
  scope: 'group' | 'family'
}

/** Hàm thuần: người này cần những sự kiện nào? */
export function desiredEvents(p: SyncPerson): DesiredEvent[] {
  if (p.deleted_at || !p.family_id) return []
  const out: DesiredEvent[] = []
  if (p.is_deceased) {
    let day = p.death_lunar_day; let month = p.death_lunar_month; let leap = p.death_lunar_is_leap ? 1 : 0
    if ((!day || !month) && p.death_date && p.death_precision === 'day') {
      const [y, m, d] = p.death_date.split('-').map(Number)
      const l = solarToLunar(y, m, d); day = l.lunarDay; month = l.lunarMonth; leap = l.isLeapMonth ? 1 : 0
    }
    // Lịch hiện tại lọc sự kiện theo mốc neo `solar_date` (<= cuối khoảng) nên sự kiện lặp âm lịch PHẢI có mốc neo: dùng ngày giỗ đầu
    // (năm mất) hoặc 1900-01-01 nếu chưa biết năm mất. Việc khai triển các năm sau dựa vào ngày/tháng âm, không phụ thuộc mốc neo.
    const deathYear = p.death_date && p.death_precision !== 'unknown' ? Number(p.death_date.slice(0, 4)) : null
    const anchor = deathYear && day && month ? (lunarToSolarISO(deathYear, month, day, !!leap) ?? `${deathYear}-01-01`) : '1900-01-01'
    if (day && month) out.push({ event_type: 'death_anniversary', title: `Giỗ ${p.display_name}`, recurrence: 'lunar_yearly', solar_date: anchor, lunar_month: month, lunar_day: day, is_leap_month: leap, scope: 'group' })
  } else if (p.birth_date && p.birth_precision === 'day' && p.visibility !== 'private_details') {
    out.push({ event_type: 'birthday', title: `Sinh nhật ${p.display_name}`, recurrence: 'yearly', solar_date: p.birth_date.slice(0, 10), lunar_month: null, lunar_day: null, is_leap_month: 0, scope: 'family' })
  }
  return out
}

const NOTE = 'Tạo tự động từ cây dòng họ'
const COLS = `id, family_group_id, family_id, display_name, is_deceased, visibility, created_by, deleted_at,
  DATE_FORMAT(birth_date,'%Y-%m-%d') AS birth_date, birth_precision, DATE_FORMAT(death_date,'%Y-%m-%d') AS death_date, death_precision,
  death_lunar_day, death_lunar_month, death_lunar_is_leap`

interface ExistingEvent { id: string; event_type: string; family_id: string; title: string; solar_date: string | null; lunar_month: number | null; lunar_day: number | null; is_leap_month: number; visibility_scope: string; auto_generated: number }

export interface SyncResult { created: number; updated: number; removed: number; skipped: number }

/** Đồng bộ sự kiện của MỘT người (idempotent). `actorId` = người thao tác (chủ sự kiện tạo mới). */
export async function syncPersonEvents(gid: string, personId: string, actorId: string | null): Promise<SyncResult> {
  const res: SyncResult = { created: 0, updated: 0, removed: 0, skipped: 0 }
  const [person] = await query<SyncPerson>(`SELECT ${COLS} FROM persons WHERE id=? AND family_group_id=?`, [personId, gid])
  if (!person) return res
  const existing = await query<ExistingEvent>(
    `SELECT id, event_type, family_id, title, DATE_FORMAT(solar_date,'%Y-%m-%d') AS solar_date, lunar_month, lunar_day, is_leap_month, visibility_scope, auto_generated
     FROM calendar_events WHERE person_id=?`, [personId])
  const desired = desiredEvents(person)
  const keep = new Set<string>()

  for (const d of desired) {
    const auto = existing.find(e => e.auto_generated && e.event_type === d.event_type)
    const scope = d.scope; const groupId = scope === 'group' ? gid : null
    if (auto) {
      keep.add(auto.id)
      const same = auto.title === d.title && auto.family_id === person.family_id && auto.solar_date === d.solar_date && (auto.lunar_month ?? null) === d.lunar_month
        && (auto.lunar_day ?? null) === d.lunar_day && Number(auto.is_leap_month ?? 0) === d.is_leap_month && auto.visibility_scope === scope
      if (!same) {
        await query(
          `UPDATE calendar_events SET family_id=?, title=?, solar_date=?, lunar_month=?, lunar_day=?, is_leap_month=?, recurrence=?, visibility_scope=?, family_group_id=? WHERE id=?`,
          [person.family_id, d.title, d.solar_date, d.lunar_month, d.lunar_day, d.is_leap_month, d.recurrence, scope, groupId, auto.id])
        res.updated++
      }
      continue
    }
    // Sự kiện tay đã có (cùng nhánh, cùng loại, tên người nằm trong tiêu đề, cùng ngày)? → không tạo trùng.
    const nameLike = `%${person.display_name.replace(/[\\%_]/g, c => `\\${c}`)}%`
    const [dup] = await query<{ id: string }>(
      `SELECT id FROM calendar_events WHERE family_id=? AND event_type=? AND auto_generated=0 AND LOWER(title) LIKE LOWER(?)
         AND ((lunar_month=? AND lunar_day=?) OR (solar_date IS NOT NULL AND DATE_FORMAT(solar_date,'%m-%d')=?)) LIMIT 1`,
      [person.family_id, d.event_type, nameLike, d.lunar_month, d.lunar_day, d.solar_date ? d.solar_date.slice(5) : null])
    if (dup) { res.skipped++; continue }
    const owner = actorId ?? person.created_by
    if (!owner) { res.skipped++; continue }
    await query(
      `INSERT INTO calendar_events (id, family_id, title, event_type, solar_date, lunar_month, lunar_day, is_leap_month, recurrence, remind_days_before, remind_morning,
         notes, created_by, visibility_scope, family_group_id, person_id, auto_generated)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
      [uuid(), person.family_id, d.title, d.event_type, d.solar_date, d.lunar_month, d.lunar_day, d.is_leap_month, d.recurrence,
        d.event_type === 'death_anniversary' ? 7 : 3, 1, NOTE, owner, scope, groupId, personId])
    res.created++
  }
  for (const e of existing) {
    if (e.auto_generated && !keep.has(e.id)) { await query('DELETE FROM calendar_events WHERE id=? AND auto_generated=1', [e.id]); res.removed++ }
  }
  return res
}

/** Như syncPersonEvents nhưng không bao giờ ném lỗi — đồng bộ lịch là phụ, không được làm hỏng thao tác chính trên cây. */
export async function syncPersonEventsSafe(gid: string, personId: string, actorId: string | null): Promise<void> {
  try { await syncPersonEvents(gid, personId, actorId) } catch { /* nuốt lỗi — xem docstring */ }
}
