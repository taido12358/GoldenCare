import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { PLAN_META } from './subscription'
import { expandOccurrences, Recurrence, RecurringEvent } from '../utils/recurrence'
import { holidaysInRange, holidaysForYear } from '../utils/holidays'
import { todayISO, addDaysISO, daysBetween } from '../utils/dateUtils'
import { buildIcs } from '../utils/ics'

const router = Router()

// Cột chọn ra (định dạng ngày về chuỗi để engine xử lý nhất quán).
const EVENT_COLS = `
  e.id, e.family_id, e.title, e.event_type, e.created_by,
  DATE_FORMAT(e.solar_date,'%Y-%m-%d')          AS solar_date,
  e.lunar_month, e.lunar_day, e.is_leap_month,
  e.recurrence, e.recurrence_interval, e.recurrence_weekday,
  e.recurrence_week_of_month,
  DATE_FORMAT(e.recurrence_end_date,'%Y-%m-%d')  AS recurrence_end_date,
  e.category_id, e.is_private, e.remind_days_before, e.remind_morning, e.notes,
  e.visibility_scope, f.name AS family_name,
  c.name AS category_name, c.color AS category_color, c.icon AS category_icon`

interface EventRow extends RecurringEvent {
  id: string
  family_id: string
  title: string
  event_type: string
  created_by: string
  is_leap_month: number
  category_id: string | null
  is_private: number
  remind_days_before: number | null
  remind_morning: number | null
  notes: string | null
  visibility_scope: 'family' | 'group'
  family_name: string | null
  category_name: string | null
  category_color: string | null
  category_icon: string | null
}

/** Một lần xảy ra trả về client. `solar_date` = ngày của lần này (để hiển thị/nhóm). */
function toOccurrence(row: EventRow, occDate: string, today: string) {
  return {
    id: row.id,
    family_id: row.family_id,
    visibility_scope: row.visibility_scope ?? 'family',
    family_name: row.family_name ?? null,
    title: row.title,
    event_type: row.event_type,
    solar_date: occDate,
    anchor_solar_date: row.solar_date,
    lunar_month: row.lunar_month,
    lunar_day: row.lunar_day,
    is_leap_month: !!row.is_leap_month,
    recurrence: row.recurrence,
    recurrence_interval: row.recurrence_interval ?? 1,
    recurrence_weekday: row.recurrence_weekday,
    recurrence_week_of_month: row.recurrence_week_of_month,
    recurrence_end_date: row.recurrence_end_date ?? null,
    category_id: row.category_id,
    category_name: row.category_name,
    category_color: row.category_color,
    category_icon: row.category_icon,
    is_private: !!row.is_private,
    remind_days_before: row.remind_days_before ?? 3,
    remind_morning: row.remind_morning == null ? true : !!row.remind_morning,
    notes: row.notes,
    days_until: daysBetween(today, occDate),
    is_holiday: false,
  }
}

/** Lấy + khai triển sự kiện của gia đình trong khoảng [from,to], kèm ngày lễ. */
export async function getOccurrences(
  familyId: string,
  userId: string,
  from: string,
  to: string,
  includeHolidays = true,
  // Bug thật (phát hiện khi rà lại voiceReminder.ts): mặc định false = giữ nguyên hành vi cũ (lọc
  // riêng tư THEO userId — đúng cho mọi request-per-user như xem lịch/tìm kiếm/năm nhìn lại). Đặt
  // true khi kết quả sẽ bị CACHE DÙNG CHUNG cho nhiều người (vd voice_reminders — cache theo
  // family_id+date, không theo user) — bắt buộc chỉ lấy sự kiện CÔNG KHAI, không được lẫn is_private
  // của riêng người gọi đầu tiên vào cache chung, vì người gọi sau nhận lại y nguyên cache đó.
  publicOnly = false,
): Promise<ReturnType<typeof toOccurrence>[]> {
  // Đẩy lọc khoảng ngày xuống SQL thay vì lấy HẾT sự kiện của gia đình rồi lọc bằng JS
  // (trước đây luôn full-scan mọi sự kiện, kể cả gia đình dùng nhiều năm có hàng nghìn
  // sự kiện — endpoint này bị gọi bởi hầu hết màn bận: xem lịch tháng, sắp tới, tìm
  // kiếm, dashboard, cron nhắc giọng nói hằng ngày). Điều kiện phải giữ ĐÚNG với
  // expandOccurrences() (utils/recurrence.ts): 1 sự kiện lặp lại không bao giờ có lần
  // xảy ra TRƯỚC solar_date (mốc neo), và dừng hẳn sau recurrence_end_date nếu có —
  // nên: mốc neo phải <= to (không có lần nào trước khi khoảng kết thúc), sự kiện
  // KHÔNG lặp lại còn phải neo >= from (chỉ xảy ra đúng 1 lần, đúng ngày đó), và nếu
  // đã đặt recurrence_end_date thì phải >= from (chưa kết thúc trước khi khoảng bắt đầu).
  // Nội dung phạm vi 'group' (giỗ tổ, họp mặt cả dòng họ — ADR-0011) hiển thị trong MỌI nhánh cùng
  // family_group_id, không chỉ nhánh đã tạo ra nó — giống getOccurrences() dùng chung cho mọi màn
  // đọc sự kiện (danh sách, sắp tới, tìm kiếm, .ics, nhắc giọng nói, năm nhìn lại) nên chỉ cần sửa 1 chỗ.
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [familyId])
  const groupId = familyGroup?.family_group_id ?? null

  const rows = await query<EventRow>(
    `SELECT ${EVENT_COLS} FROM calendar_events e
     LEFT JOIN event_categories c ON e.category_id = c.id
     LEFT JOIN families f ON e.family_id = f.id
     WHERE (e.family_id=? OR (e.visibility_scope='group' AND e.family_group_id=?))
       AND (e.is_private=0${publicOnly ? '' : ' OR e.created_by=?'})
       AND e.solar_date <= ?
       AND (e.recurrence <> 'none' OR e.solar_date >= ?)
       AND (e.recurrence_end_date IS NULL OR e.recurrence_end_date >= ?)`,
    publicOnly ? [familyId, groupId, to, from, from] : [familyId, groupId, userId, to, from, from],
  )

  const today = todayISO()
  const out: ReturnType<typeof toOccurrence>[] = []
  for (const row of rows) {
    for (const occ of expandOccurrences(row, from, to)) {
      out.push(toOccurrence(row, occ, today))
    }
  }

  if (includeHolidays) {
    for (const h of holidaysInRange(from, to)) {
      out.push({
        id: h.id,
        family_id: familyId,
        visibility_scope: 'family',
        family_name: null,
        title: h.title,
        event_type: 'holiday',
        solar_date: h.solar_date,
        anchor_solar_date: h.solar_date,
        lunar_month: h.lunar_month,
        lunar_day: h.lunar_day,
        is_leap_month: false,
        recurrence: 'yearly' as Recurrence,
        recurrence_interval: 1,
        recurrence_weekday: null,
        recurrence_week_of_month: null,
        recurrence_end_date: null,
        category_id: null,
        category_name: null,
        category_color: null,
        category_icon: null,
        is_private: false,
        remind_days_before: 3,
        remind_morning: true,
        notes: null,
        days_until: daysBetween(today, h.solar_date),
        is_holiday: true,
      })
    }
  }

  out.sort((a, b) => (a.solar_date < b.solar_date ? -1 : a.solar_date > b.solar_date ? 1 : 0))
  return out
}

// GET /v1/families/:fid/medications/calendar-dots?start=YYYY-MM-DD&end=YYYY-MM-DD
// Trả về tổng số lần uống thuốc mỗi ngày trong kỳ cho toàn bộ thành viên gia đình.
// Dùng để vẽ chấm/badge trên ô lịch — không trả chi tiết.
router.get('/:fid/medications/calendar-dots', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { start, end } = req.query as { start?: string; end?: string }
  if (!start || !end) { res.status(400).json({ success: false, error: 'start và end là bắt buộc' }); return }

  // Lấy tất cả thuốc còn hiệu lực của thành viên trong gia đình — giao với khoảng [start, end]
  const meds = await query<{ start_date: string; end_date: string | null; reminder_times: string | string[] }>(
    `SELECT m.start_date, m.end_date, m.reminder_times
     FROM medications m
     INNER JOIN family_members fm ON m.user_id = fm.user_id AND fm.family_id = ?
     WHERE m.is_active = 1
       AND m.start_date <= ?
       AND (m.end_date IS NULL OR m.end_date >= ?)`,
    [req.params.fid, end, start]
  )

  const dots: Record<string, number> = {}
  const rangeStart = new Date(start + 'T00:00:00Z')
  const rangeEnd   = new Date(end   + 'T00:00:00Z')

  for (const med of meds) {
    const times: string[] = typeof med.reminder_times === 'string' ? JSON.parse(med.reminder_times) : (med.reminder_times ?? [])
    const count = times.length
    if (count === 0) continue

    const medStart = new Date((med.start_date ?? start) + 'T00:00:00Z')
    const medEnd   = med.end_date ? new Date(med.end_date + 'T00:00:00Z') : rangeEnd

    const dFrom = new Date(Math.max(rangeStart.getTime(), medStart.getTime()))
    const dTo   = new Date(Math.min(rangeEnd.getTime(),   medEnd.getTime()))

    const d = new Date(dFrom)
    while (d <= dTo) {
      const key = d.toISOString().slice(0, 10)
      dots[key] = (dots[key] ?? 0) + count
      d.setUTCDate(d.getUTCDate() + 1)
    }
  }

  res.json({ success: true, data: { dots } })
})

// GET /v1/families/:fid/events/upcoming?days=30
// Nếu không có sự kiện trong N ngày → trả về sự kiện gần nhất kế tiếp (Commad.md #4).
router.get('/:fid/events/upcoming', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // days không có chặn trên/dưới trước đây — days cực lớn (vd 999999999999999) làm addDaysISO()
  // cộng ra mốc thời gian vượt phạm vi Date biểu diễn được (±8.64e15ms quanh epoch), new Date(t) trở
  // thành Invalid Date, .toISOString() ném RangeError không bắt được → crash 500. Phát hiện khi test
  // biên days=999999999999999 qua API thật. Chặn ở 3650 (10 năm) — dư sức cho widget/nhắc nhở thật.
  const days = Math.min(3650, Math.max(1, parseInt(String(req.query.days || 30), 10) || 30))
  const today = todayISO()
  let events = await getOccurrences(req.params.fid, req.user!.id, today, addDaysISO(today, days))

  if (events.length === 0) {
    // Fallback: tìm sự kiện gần nhất trong 2 năm tới.
    const far = await getOccurrences(req.params.fid, req.user!.id, today, addDaysISO(today, 730))
    if (far.length > 0) events = [far[0]]
  }

  res.json({ success: true, data: { events } })
})

// GET /v1/families/:fid/events/search?q=giỗ
router.get('/:fid/events/search', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const q = String(req.query.q || '').trim().toLowerCase()
  if (!q) { res.json({ success: true, data: { events: [] } }); return }

  const today = todayISO()
  // Tìm trong cửa sổ rộng: 1 năm trước → 2 năm sau, lấy 1 lần xảy ra gần nhất mỗi sự kiện.
  const all = await getOccurrences(req.params.fid, req.user!.id, addDaysISO(today, -365), addDaysISO(today, 730))
  const matched = all.filter(e => e.title.toLowerCase().includes(q))

  // Gộp về 1 lần xảy ra sắp tới (hoặc gần nhất) cho mỗi id.
  const byId = new Map<string, typeof matched[number]>()
  for (const e of matched) {
    const cur = byId.get(e.id)
    if (!cur) { byId.set(e.id, e); continue }
    const eFuture = e.days_until >= 0
    const curFuture = cur.days_until >= 0
    if (eFuture && !curFuture) byId.set(e.id, e)
    else if (eFuture === curFuture && Math.abs(e.days_until) < Math.abs(cur.days_until)) byId.set(e.id, e)
  }
  const events = Array.from(byId.values()).sort((a, b) => a.days_until - b.days_until)
  res.json({ success: true, data: { events } })
})

// GET /v1/families/:fid/events/:eid/ics — xuất 1 sự kiện ra file .ics để nhập vào Google
// Calendar/Outlook/Apple Calendar. Xem docs/project/ui-ux-upgrade-plan.md mục 5 (P1).
router.get('/:fid/events/:eid/ics', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const today = todayISO()
  // Bug thật (2026-09-23): cửa sổ chỉ "từ hôm nay" làm sự kiện KHÔNG lặp lại đã xảy ra trong
  // quá khứ (vd đám cưới năm ngoái) hoặc ngày lễ năm trước luôn trả 404, dù nút xuất .ics vẫn
  // hiện bình thường ở EventDetailPage. Mở rộng lùi 10 năm (chỉ cho route xuất 1 sự kiện theo id
  // cụ thể — không đụng /calendar.ics tổng hợp vẫn chỉ cần sắp tới) để tìm đúng lần xảy ra đã
  // chọn, dù trong quá khứ.
  const all = await getOccurrences(req.params.fid, req.user!.id, addDaysISO(today, -3650), addDaysISO(today, 730))
  const occurrences = all.filter(e => e.id === req.params.eid)
  if (occurrences.length === 0) { res.status(404).json({ success: false, error: 'Không tìm thấy sự kiện' }); return }

  const ics = buildIcs(occurrences, occurrences[0].title)
  const safeName = occurrences[0].title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'su-kien'
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}.ics"`)
  res.send(ics)
})

// GET /v1/families/:fid/calendar.ics — xuất TOÀN BỘ sự kiện sắp tới (2 năm) trong 1 file, để
// nhập 1 lần vào lịch ngoài. Đây là export tải về (import thủ công), KHÔNG phải feed đăng ký
// (webcal://) tự làm mới — feed cần token công khai riêng (không cần Bearer), để lại lượt sau.
router.get('/:fid/calendar.ics', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const today = todayISO()
  const all = await getOccurrences(req.params.fid, req.user!.id, today, addDaysISO(today, 730))
  const ics = buildIcs(all, 'Golden Memories')
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="golden-memories-lich.ics"')
  res.send(ics)
})

// GET /v1/families/:fid/events  (lọc theo ?month=YYYY-MM hoặc ?from=&to=)
router.get('/:fid/events', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { month, from, to } = req.query as { month?: string; from?: string; to?: string }
  let rangeFrom: string
  let rangeTo: string
  if (month) {
    rangeFrom = `${month}-01`
    const [y, m] = month.split('-').map(Number)
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
    rangeTo = `${month}-${String(lastDay).padStart(2, '0')}`
  } else if (from && to) {
    rangeFrom = from
    rangeTo = to
  } else {
    // Mặc định: từ đầu tháng này → 12 tháng tới (đủ cho khung năm).
    const today = todayISO()
    rangeFrom = today.slice(0, 8) + '01'
    rangeTo = addDaysISO(today, 400)
  }
  const events = await getOccurrences(req.params.fid, req.user!.id, rangeFrom, rangeTo)
  res.json({ success: true, data: { events } })
})

// GET /v1/families/:fid/events/:eid  (chi tiết — bản gốc đã lưu)
// Bug thật (lộ + có thể sửa/xoá sự kiện riêng tư của người khác): route này trước đây chỉ lọc theo
// id+family_id, KHÔNG áp dụng luật riêng tư (is_private=0 OR created_by=?) như getOccurrences()/
// search.ts đã làm cho danh sách. Bất kỳ thành viên nào biết được eid (UUID) của 1 sự kiện riêng tư
// của người khác — qua thông báo, log, hay đoán được — đều xem/sửa/xoá được sự kiện đó (xem cùng
// bug ở PUT/DELETE bên dưới, và requireEventInFamily ở eventExtras.ts). Trả 404 giống hệt thông điệp
// "không tìm thấy" bình thường (không phải 403) để không lộ ra là có sự kiện riêng tư tồn tại.
router.get('/:fid/events/:eid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Holiday IDs có định dạng 'holiday:<year>:<key>' — không có trong DB, lấy từ bộ sinh tĩnh.
  const eid = req.params.eid
  if (eid.startsWith('holiday:')) {
    const year = Number(eid.split(':')[1])
    const holiday = Number.isFinite(year) ? holidaysForYear(year).find(h => h.id === eid) : undefined
    if (!holiday) { res.status(404).json({ success: false, error: 'Không tìm thấy ngày lễ' }); return }
    res.json({ success: true, data: { event: holiday } }); return
  }
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
  const row = await queryOne<EventRow>(
    `SELECT ${EVENT_COLS} FROM calendar_events e
     LEFT JOIN event_categories c ON e.category_id = c.id
     LEFT JOIN families f ON e.family_id = f.id
     WHERE e.id=? AND (e.family_id=? OR (e.visibility_scope='group' AND e.family_group_id=?)) AND (e.is_private=0 OR e.created_by=?)`,
    [req.params.eid, req.params.fid, familyGroup?.family_group_id ?? null, req.user!.id],
  )
  if (!row) { res.status(404).json({ success: false, error: 'Không tìm thấy sự kiện' }); return }
  const today = todayISO()
  // Lần xảy ra sắp tới gần nhất để hiển thị days_until.
  const occ = expandOccurrences(row, addDaysISO(today, -1), addDaysISO(today, 800))[0] || row.solar_date || today
  res.json({ success: true, data: { event: toOccurrence(row, occ, today) } })
})

interface EventBody {
  title?: string
  event_type?: string
  solar_date?: string | null
  lunar_month?: number | null
  lunar_day?: number | null
  is_leap_month?: boolean
  recurrence?: Recurrence
  repeat_yearly?: boolean // tương thích ngược
  recurrence_interval?: number
  recurrence_weekday?: number | null
  recurrence_week_of_month?: number | null
  recurrence_end_date?: string | null
  category_id?: string | null
  is_private?: boolean
  remind_days_before?: number
  remind_morning?: boolean
  notes?: string | null
  visibility_scope?: string
}

/** Suy ra recurrence từ payload (hỗ trợ cờ cũ repeat_yearly). */
function resolveRecurrence(b: EventBody): Recurrence {
  if (b.recurrence) return b.recurrence
  if (b.repeat_yearly) {
    return b.solar_date ? 'yearly' : 'lunar_yearly'
  }
  return 'none'
}

// Trước đây không kiểm tra khoảng giá trị — lunar_month=13 hoặc lunar_day=32 (không tồn tại trong
// bất kỳ năm âm lịch nào) vẫn được lưu và đưa vào lunarToSolarISO(), thuật toán không có bước kiểm
// tra hợp lệ nên vẫn "tính" ra 1 ngày dương nào đó bằng phép chia dư — kết quả không có ý nghĩa
// (không phải lỗi tính toán, mà là input vô nghĩa được diễn giải như hợp lệ). Phát hiện khi test
// biên qua API thật. Tháng âm luôn 1–12, ngày âm luôn 1–30 (không tháng nào quá 30 ngày).
function validateLunarDate(b: EventBody): string | null {
  if (b.lunar_month != null && (b.lunar_month < 1 || b.lunar_month > 12)) {
    return 'Tháng âm lịch không hợp lệ (1–12)'
  }
  if (b.lunar_day != null && (b.lunar_day < 1 || b.lunar_day > 30)) {
    return 'Ngày âm lịch không hợp lệ (1–30)'
  }
  return null
}

// Cùng loại lỗi với validateLunarDate ở trên — recurrence_weekday/recurrence_week_of_month không
// kiểm tra khoảng giá trị trước đây. nthWeekdayOfMonth() (utils/dateUtils.ts) không tự bảo vệ khỏi
// input âm/quá lớn: recurrence_week_of_month=-1 làm công thức tính ra `day` âm, rồi toISO() chỉ nối
// chuỗi (không validate) nên sinh ra solar_date dị dạng kiểu "2026-10--9" — phá việc parse ngày ở
// client (Invalid Date) thay vì báo lỗi ngay từ lúc tạo. Phát hiện khi test biên
// recurrence_week_of_month=-1 qua API thật, xác nhận response trả về solar_date="2026-10--9".
function validateRecurrenceFields(b: EventBody): string | null {
  // "Nhắc trước" phải là số ngày nguyên 0–30 (0 = không nhắc); cron nhắc chỉ khai triển tối đa 30 ngày tới.
  if (b.remind_days_before != null && (!Number.isInteger(b.remind_days_before) || b.remind_days_before < 0 || b.remind_days_before > 30)) {
    return 'Nhắc trước phải là số ngày từ 0 đến 30'
  }
  if (b.recurrence_weekday != null && (b.recurrence_weekday < 0 || b.recurrence_weekday > 6)) {
    return 'Thứ trong tuần không hợp lệ (0–6)'
  }
  if (b.recurrence_week_of_month != null && (b.recurrence_week_of_month < 1 || b.recurrence_week_of_month > 5)) {
    return 'Tuần trong tháng không hợp lệ (1–5)'
  }
  return null
}

// POST /v1/families/:fid/events
router.post('/:fid/events', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Giới hạn số sự kiện/tháng theo gói (EXE201): free=3, basic=10, premium/family_plus=không giới hạn
  const EVENT_LIMITS: Record<string, number> = { free: 3, basic: 10 }
  const sub = await queryOne<{ plan: string }>('SELECT plan FROM subscriptions WHERE family_id=?', [req.params.fid])
  const plan = sub?.plan ?? 'free'
  const monthLimit = EVENT_LIMITS[plan]
  if (monthLimit !== undefined) {
    const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0, 0, 0, 0)
    const countRow = await queryOne<{ n: number }>(
      'SELECT COUNT(*) AS n FROM calendar_events WHERE family_id=? AND created_at>=?',
      [req.params.fid, startOfMonth]
    )
    if ((countRow?.n ?? 0) >= monthLimit) {
      const planName = PLAN_META[plan]?.name ?? plan
      res.status(403).json({ success: false, error: `Gói ${planName} chỉ tạo tối đa ${monthLimit} sự kiện/tháng. Nâng cấp gói để tạo thêm.` })
      return
    }
  }

  const b = req.body as EventBody
  if (!b.title) { res.status(400).json({ success: false, error: 'title là bắt buộc' }); return }
  const invalidLunar = validateLunarDate(b)
  if (invalidLunar) { res.status(400).json({ success: false, error: invalidLunar }); return }
  const invalidRecurrence = validateRecurrenceFields(b)
  if (invalidRecurrence) { res.status(400).json({ success: false, error: invalidRecurrence }); return }
  const eid = uuid()
  const recurrence = resolveRecurrence(b)

  // Phạm vi hiển thị (ADR-0011): 'group' = cả dòng họ xem được (giỗ tổ, họp mặt), mặc định 'family'
  // = chỉ riêng nhánh này (hành vi cũ, không đổi). family_group_id luôn lấy từ DB theo :fid, không
  // nhận trực tiếp từ client (giống memory.ts POST /:fid/memories).
  const isGroupScope = b.visibility_scope === 'group'
  const familyGroup = isGroupScope
    ? await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
    : null

  await query(
    `INSERT INTO calendar_events
      (id, family_id, title, event_type, solar_date, lunar_month, lunar_day, is_leap_month,
       recurrence, recurrence_interval, recurrence_weekday, recurrence_week_of_month, recurrence_end_date,
       category_id, is_private, remind_days_before, remind_morning, notes, created_by, visibility_scope, family_group_id)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      eid, req.params.fid, b.title, b.event_type ?? 'other', b.solar_date ?? null,
      b.lunar_month ?? null, b.lunar_day ?? null, b.is_leap_month ? 1 : 0,
      recurrence, b.recurrence_interval ?? 1, b.recurrence_weekday ?? null,
      b.recurrence_week_of_month ?? null, b.recurrence_end_date ?? null,
      b.category_id ?? null, b.is_private ? 1 : 0,
      b.remind_days_before ?? 3, b.remind_morning !== false ? 1 : 0, b.notes ?? null, req.user!.id,
      familyGroup ? 'group' : 'family', familyGroup?.family_group_id ?? null,
    ],
  )
  const row = await queryOne<EventRow>(
    `SELECT ${EVENT_COLS} FROM calendar_events e
     LEFT JOIN event_categories c ON e.category_id = c.id
     LEFT JOIN families f ON e.family_id = f.id WHERE e.id=?`, [eid],
  )
  const today = todayISO()
  const occ = row ? (expandOccurrences(row, addDaysISO(today, -1), addDaysISO(today, 800))[0] || row.solar_date || today) : today
  res.status(201).json({ success: true, data: { event: row ? toOccurrence(row, occ, today) : null } })
})

// PUT /v1/families/:fid/events/:eid
// Trước đây bind thẳng mọi trường từ body (không fallback về giá trị hiện tại) — trong khi
// calendarService.ts (cả web lẫn mobile) khai báo payload là `Partial<CreateEventPayload>`, tức API
// tự hứa hỗ trợ cập nhật 1 phần. `title` là NOT NULL nên PUT chỉ gửi {is_private} (thao tác hợp lý:
// chỉ đổi riêng tư, không đụng tiêu đề) làm title=undefined, mysql2 ném lỗi không có `.code` nên rơi
// vào nhánh 500 "Lỗi server nội bộ"; mọi trường khác (solar_date, notes, category_id...) còn tệ hơn —
// im lặng bị NULL/reset về mặc định thay vì giữ nguyên. Phát hiện khi test PUT chỉ với {is_private}
// qua API thật. Sửa bằng cách đọc bản ghi hiện tại trước, fallback đúng nghĩa "cập nhật 1 phần".
router.put('/:fid/events/:eid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const b = req.body as EventBody
  const invalidLunar = validateLunarDate(b)
  if (invalidLunar) { res.status(400).json({ success: false, error: invalidLunar }); return }
  const invalidRecurrence = validateRecurrenceFields(b)
  if (invalidRecurrence) { res.status(400).json({ success: false, error: invalidRecurrence }); return }
  // DATE_FORMAT tránh việc mysql2 trả solar_date/recurrence_end_date về JS Date object (không set
  // dateStrings ở pool) rồi lệch múi giờ khi đưa thẳng lại vào UPDATE ở dưới.
  // Bug thật (sửa được sự kiện riêng tư của người khác): trước đây chỉ lọc id+family_id, không áp
  // dụng luật riêng tư — xem chú thích chi tiết ở GET /:fid/events/:eid phía trên (cùng lỗi, cùng
  // cách sửa). Lọc is_private ngay trong SQL (không fetch-rồi-check) để việc kiểm tra quyền luôn xảy
  // ra dựa trên trạng thái is_private/created_by MỚI NHẤT tại đúng thời điểm ghi, không dựa vào
  // trạng thái lúc mở form sửa (tránh race condition nếu người tạo vừa đổi is_private 0→1 ở giữa).
  const cur = await queryOne<EventRow>(
    `SELECT id, family_id, title, event_type, created_by, DATE_FORMAT(solar_date,'%Y-%m-%d') AS solar_date,
            lunar_month, lunar_day, is_leap_month, recurrence, recurrence_interval, recurrence_weekday,
            recurrence_week_of_month, DATE_FORMAT(recurrence_end_date,'%Y-%m-%d') AS recurrence_end_date,
            category_id, is_private, remind_days_before, remind_morning, notes
     FROM calendar_events WHERE id=? AND family_id=? AND (is_private=0 OR created_by=?)`,
    [req.params.eid, req.params.fid, req.user!.id],
  )
  if (!cur) { res.status(404).json({ success: false, error: 'Không tìm thấy sự kiện' }); return }
  const recurrence = b.recurrence || b.repeat_yearly != null ? resolveRecurrence(b) : cur.recurrence
  await query(
    `UPDATE calendar_events SET title=?, event_type=?, solar_date=?, lunar_month=?, lunar_day=?, is_leap_month=?,
      recurrence=?, recurrence_interval=?, recurrence_weekday=?, recurrence_week_of_month=?, recurrence_end_date=?,
      category_id=?, is_private=?, remind_days_before=?, remind_morning=?, notes=?
     WHERE id=? AND family_id=? AND (is_private=0 OR created_by=?)`,
    [
      b.title?.trim() || cur.title, b.event_type ?? cur.event_type, b.solar_date ?? cur.solar_date,
      b.lunar_month ?? cur.lunar_month, b.lunar_day ?? cur.lunar_day,
      b.is_leap_month != null ? (b.is_leap_month ? 1 : 0) : cur.is_leap_month,
      recurrence, b.recurrence_interval ?? cur.recurrence_interval, b.recurrence_weekday ?? cur.recurrence_weekday,
      b.recurrence_week_of_month ?? cur.recurrence_week_of_month, b.recurrence_end_date ?? cur.recurrence_end_date,
      b.category_id ?? cur.category_id, b.is_private != null ? (b.is_private ? 1 : 0) : cur.is_private,
      b.remind_days_before ?? cur.remind_days_before,
      b.remind_morning != null ? (b.remind_morning ? 1 : 0) : cur.remind_morning,
      b.notes ?? cur.notes,
      req.params.eid, req.params.fid, req.user!.id,
    ],
  )
  res.json({ success: true, data: { message: 'Đã cập nhật sự kiện' } })
})

// DELETE /v1/families/:fid/events/:eid
// Bug thật (xoá được sự kiện riêng tư của người khác) — cùng lỗi/cùng cách sửa với GET/PUT phía
// trên: lọc is_private ngay trong SQL, không dựa vào bước check riêng trước đó.
router.delete('/:fid/events/:eid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  await query(
    'DELETE FROM calendar_events WHERE id=? AND family_id=? AND (is_private=0 OR created_by=?)',
    [req.params.eid, req.params.fid, req.user!.id],
  )
  res.json({ success: true, data: { message: 'Đã xoá sự kiện' } })
})

export default router
