import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import path from 'path'
import fs from 'fs'
import { query, queryOne, pool } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { todayISO, addDaysISO } from '../utils/dateUtils'
import { ensureLogsForUser } from '../services/medicationLogs'
import { notifyMedicationTaken } from '../services/careAlerts'
import { pushToUsers } from '../services/webPush'
import { notifyOtherFamilyMembers } from '../utils/notify'
import { createHash } from 'crypto'
import { synthesizeToFile, isTTSEnabled, findAudioFile } from '../services/ttsService'

const router = Router()

// ── Ranh giới "cùng gia đình" cho dữ liệu sức khoẻ ──────────────────────────
// Nhiều route ở đây nhận `user_id` (query/body) khác với req.user.id — đúng thiết kế: con cháu
// xem/quản lý sức khoẻ & thuốc của ông bà. Trước đây KHÔNG có gì kiểm tra ranh giới đó, nên bất kỳ
// user hợp lệ nào cũng đọc/ghi được hồ sơ sức khoẻ/thuốc của BẤT KỲ ai trong hệ thống nếu biết
// user_id. `sameFamily` khôi phục đúng ranh giới: chỉ cho phép thao tác nếu 2 người cùng ít nhất
// 1 gia đình (hoặc là chính mình).
// Người khác chỉ được xem/sửa khi userB CÒN chia sẻ sức khỏe với gia đình (users.share_health=1, ADR-0010) —
// ông bà tắt chia sẻ thì chỉ chính họ truy cập được.
async function sameFamily(userA: string, userB: string): Promise<boolean> {
  if (userA === userB) return true
  const row = await queryOne(
    `SELECT 1 FROM family_members a INNER JOIN family_members b ON a.family_id = b.family_id
     INNER JOIN users u ON u.id = b.user_id
     WHERE a.user_id=? AND b.user_id=? AND u.share_health=1 LIMIT 1`,
    [userA, userB],
  )
  return !!row
}

/** Trả 403 nếu req.user không cùng gia đình với targetUserId. Trả true nếu được phép tiếp tục. */
async function assertAccessToUser(req: Request, res: Response, targetUserId: string): Promise<boolean> {
  if (!(await sameFamily(req.user!.id, targetUserId))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền xem/sửa dữ liệu của người này (họ có thể đã tắt chia sẻ thông tin sức khỏe)' })
    return false
  }
  return true
}

// ── Xem cross-nhánh trong cùng dòng họ (ADR-0012, chỉ áp dụng cho route ĐỌC) ────────────────────
// Mở rộng ranh giới ở trên: ngoài "cùng gia đình" (sameFamily), còn cho xem nếu userB đã CHỦ ĐỘNG
// bật health_share_scope='group' (mặc định 'family' — không đổi hành vi cũ nếu chưa bật) VÀ 2 người
// cùng 1 dòng họ (family_group_id) qua 2 nhánh khác nhau. Chỉ dùng cho GET — route ghi (POST/PUT/
// DELETE thuốc) vẫn giữ nguyên sameFamily()/assertAccessToUser cũ, không mở rộng quyền quản lý.
async function sameFamilyOrSharedGroup(userA: string, userB: string): Promise<boolean> {
  if (await sameFamily(userA, userB)) return true
  const row = await queryOne(
    `SELECT 1 FROM family_members a
     INNER JOIN families fa ON fa.id = a.family_id
     INNER JOIN family_members b ON b.family_id != a.family_id
     INNER JOIN families fb ON fb.id = b.family_id AND fb.family_group_id = fa.family_group_id
     INNER JOIN users u ON u.id = b.user_id
     WHERE a.user_id=? AND b.user_id=? AND fa.family_group_id IS NOT NULL
       AND u.share_health=1 AND u.health_share_scope='group' LIMIT 1`,
    [userA, userB],
  )
  return !!row
}

/** Như assertAccessToUser nhưng cho phép thêm trường hợp cross-nhánh cùng dòng họ (chỉ dùng cho route GET). */
async function assertReadAccessToUser(req: Request, res: Response, targetUserId: string): Promise<boolean> {
  if (!(await sameFamilyOrSharedGroup(req.user!.id, targetUserId))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền xem dữ liệu của người này (họ có thể đã tắt chia sẻ thông tin sức khỏe)' })
    return false
  }
  return true
}

// GET /v1/health/records?user_id&from&to  — lịch sử theo khoảng (cho biểu đồ/xu hướng)
router.get('/records', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = String(req.query.user_id || req.user!.id)
  if (!(await assertReadAccessToUser(req, res, userId))) return
  const from = String(req.query.from || '')
  const to = String(req.query.to || '')
  if (!from || !to) { res.status(400).json({ success: false, error: 'from & to là bắt buộc' }); return }
  const records = await query(
    `SELECT id, user_id, DATE_FORMAT(record_date,'%Y-%m-%d') AS record_date,
            steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm
     FROM health_records WHERE user_id=? AND record_date BETWEEN ? AND ? ORDER BY record_date ASC`,
    [userId, from, to]
  )
  res.json({ success: true, data: { records } })
})

// GET /v1/health/records/:date
router.get('/records/:date', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = String(req.query.user_id || req.user!.id)
  if (!(await assertReadAccessToUser(req, res, userId))) return
  let record = await queryOne<Record<string, unknown>>(
    `SELECT id, user_id, DATE_FORMAT(record_date,'%Y-%m-%d') AS record_date,
            steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm
     FROM health_records WHERE user_id=? AND record_date=?`, [userId, req.params.date]
  )
  if (!record) {
    record = { id: null, user_id: userId, record_date: req.params.date, steps: 0, step_goal: 8000, water_intake_ml: 0, water_goal_ml: 2000, weight_kg: null, height_cm: null }
  }
  res.json({ success: true, data: record })
})

// Trước đây không kiểm tra khoảng giá trị hợp lý — số bước/cân nặng âm hoặc phi thực tế (vd
// steps=-5000, weight_kg=-70) được ghi thẳng vào DB, phá UI (phần trăm tiến độ âm, biểu đồ TB
// âm, BMI vô nghĩa). Phát hiện khi test biên qua API thật.
function validateHealthRecordInput(input: {
  steps?: unknown; step_goal?: unknown; water_intake_ml?: unknown; water_goal_ml?: unknown
  weight_kg?: unknown; height_cm?: unknown
}): string | null {
  const { steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm } = input
  if (steps !== undefined && steps !== null && (typeof steps !== 'number' || steps < 0)) {
    return 'Số bước chân không hợp lệ'
  }
  if (step_goal !== undefined && step_goal !== null && (typeof step_goal !== 'number' || step_goal <= 0)) {
    return 'Mục tiêu bước chân không hợp lệ'
  }
  if (water_intake_ml !== undefined && water_intake_ml !== null && (typeof water_intake_ml !== 'number' || water_intake_ml < 0)) {
    return 'Lượng nước uống không hợp lệ'
  }
  if (water_goal_ml !== undefined && water_goal_ml !== null && (typeof water_goal_ml !== 'number' || water_goal_ml <= 0)) {
    return 'Mục tiêu nước uống không hợp lệ'
  }
  if (weight_kg !== undefined && weight_kg !== null && (typeof weight_kg !== 'number' || weight_kg <= 0 || weight_kg > 500)) {
    return 'Cân nặng không hợp lệ'
  }
  if (height_cm !== undefined && height_cm !== null && (typeof height_cm !== 'number' || height_cm <= 0 || height_cm > 300)) {
    return 'Chiều cao không hợp lệ'
  }
  return null
}

// PUT /v1/health/records/:date — luôn ghi cho CHÍNH người gọi (không nhận user_id ở body/query,
// tránh 1 người ghi đè số liệu sức khoẻ của người khác qua route này).
router.put('/records/:date', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm } = req.body as Record<string, number | null>
  const invalid = validateHealthRecordInput({ steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm })
  if (invalid) { res.status(400).json({ success: false, error: invalid }); return }
  const existing = await queryOne<{ id: string }>('SELECT id FROM health_records WHERE user_id=? AND record_date=?', [req.user!.id, req.params.date])

  if (existing) {
    await query(
      `UPDATE health_records SET
         steps=COALESCE(?,steps), step_goal=COALESCE(?,step_goal),
         water_intake_ml=COALESCE(?,water_intake_ml), water_goal_ml=COALESCE(?,water_goal_ml),
         weight_kg=COALESCE(?,weight_kg), height_cm=COALESCE(?,height_cm)
       WHERE user_id=? AND record_date=?`,
      [steps ?? null, step_goal ?? null, water_intake_ml ?? null, water_goal_ml ?? null,
       weight_kg ?? null, height_cm ?? null, req.user!.id, req.params.date]
    )
  } else {
    await query(
      'INSERT INTO health_records (id, user_id, record_date, steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [uuid(), req.user!.id, req.params.date, steps ?? 0, step_goal ?? 8000, water_intake_ml ?? 0, water_goal_ml ?? 2000, weight_kg ?? null, height_cm ?? null]
    )
  }
  const record = await queryOne(
    `SELECT id, user_id, DATE_FORMAT(record_date,'%Y-%m-%d') AS record_date,
            steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm
     FROM health_records WHERE user_id=? AND record_date=?`, [req.user!.id, req.params.date]
  )
  res.json({ success: true, data: record })
})

// GET /v1/health/medications/today?user_id&date — sinh (nếu thiếu) + trả lịch uống thuốc hôm nay
router.get('/medications/today', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const uid = String(req.query.user_id || req.user!.id)
  if (!(await assertReadAccessToUser(req, res, uid))) return
  // Mặc định theo GIỜ VN (todayISO) — máy chủ có thể đặt múi giờ UTC, toISOString sẽ lệch 1 ngày
  const date = String(req.query.date || todayISO())
  // Sinh log còn thiếu (UNIQUE medication_id+log_date+scheduled_time → INSERT IGNORE)
  await ensureLogsForUser(uid, date)
  const logs = await query(
    `SELECT l.id, l.medication_id, l.scheduled_time, l.status, l.taken_at, m.medication_name, m.dosage, m.photo_url
     FROM medication_logs l INNER JOIN medications m ON l.medication_id=m.id
     WHERE l.user_id=? AND l.log_date=? ORDER BY l.scheduled_time ASC`,
    [uid, date]
  )
  res.json({ success: true, data: { logs } })
})

// ── Validate đầu vào lịch thuốc ──────────────────────────────────────────────
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const YMD_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

/** Trả về thông báo lỗi (tiếng Việt) nếu đầu vào không hợp lệ, null nếu ổn. */
function validateMedicationInput(input: {
  reminder_times?: unknown; start_date?: unknown; end_date?: unknown
}): string | null {
  const { reminder_times, start_date, end_date } = input
  if (reminder_times !== undefined) {
    if (!Array.isArray(reminder_times) || reminder_times.length === 0) {
      return 'Cần ít nhất 1 giờ uống'
    }
    for (const t of reminder_times) {
      if (typeof t !== 'string' || !HHMM_RE.test(t)) {
        return `Giờ uống không hợp lệ: "${String(t)}" — dùng định dạng HH:MM (00:00–23:59)`
      }
    }
  }
  if (start_date !== undefined && start_date !== null) {
    if (typeof start_date !== 'string' || !YMD_RE.test(start_date)) {
      return 'Ngày bắt đầu không hợp lệ — dùng định dạng YYYY-MM-DD'
    }
  }
  if (end_date !== undefined && end_date !== null && end_date !== '') {
    if (typeof end_date !== 'string' || !YMD_RE.test(end_date)) {
      return 'Ngày kết thúc không hợp lệ — dùng định dạng YYYY-MM-DD'
    }
    if (typeof start_date === 'string' && YMD_RE.test(start_date) && end_date < start_date) {
      return 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu'
    }
  }
  return null
}

// GET /v1/health/medications
router.get('/medications', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = String(req.query.user_id || req.user!.id)
  if (!(await assertReadAccessToUser(req, res, userId))) return
  const meds = await query<Record<string, unknown>>(
    `SELECT id, user_id, created_by, medication_name, dosage, reminder_times,
            DATE_FORMAT(start_date,'%Y-%m-%d') AS start_date, DATE_FORMAT(end_date,'%Y-%m-%d') AS end_date,
            is_active, notes, quantity_total, quantity_remaining, photo_url, created_at
     FROM medications WHERE user_id=? ORDER BY created_at ASC`, [userId]
  )
  const parsed = meds.map(m => ({
    ...m,
    reminder_times: typeof m.reminder_times === 'string' ? JSON.parse(m.reminder_times) : (m.reminder_times ?? []),
  }))
  res.json({ success: true, data: { medications: parsed } })
})

// POST /v1/health/medications
router.post('/medications', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { user_id, medication_name, dosage, reminder_times, start_date, end_date, notes, quantity_total, photo_url } = req.body as {
    user_id?: string; medication_name?: string; dosage?: string
    reminder_times?: string[]; start_date?: string; end_date?: string; notes?: string
    quantity_total?: number | null; photo_url?: string | null
  }
  const targetUser = user_id || req.user!.id
  if (!(await assertAccessToUser(req, res, targetUser))) return
  if (!medication_name?.trim()) { res.status(400).json({ success: false, error: 'medication_name là bắt buộc' }); return }
  if (!start_date) { res.status(400).json({ success: false, error: 'start_date là bắt buộc' }); return }
  const invalid = validateMedicationInput({ reminder_times, start_date, end_date })
  if (invalid) { res.status(400).json({ success: false, error: invalid }); return }
  // Số lượng: NULL = không theo dõi; nếu có thì phải là số nguyên dương
  const qty = quantity_total === undefined || quantity_total === null ? null : Math.floor(Number(quantity_total))
  if (qty !== null && (!Number.isFinite(qty) || qty <= 0)) {
    res.status(400).json({ success: false, error: 'Số lượng thuốc phải là số nguyên dương' }); return
  }

  const mid = uuid()
  await query(
    'INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, notes, quantity_total, quantity_remaining, photo_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [mid, targetUser, req.user!.id, medication_name.trim(), dosage ?? null, JSON.stringify(reminder_times ?? []), start_date, end_date ?? null, notes ?? null, qty, qty, photo_url ?? null]
  )
  const med = await queryOne<Record<string, unknown>>(
    `SELECT id, user_id, created_by, medication_name, dosage, reminder_times,
            DATE_FORMAT(start_date,'%Y-%m-%d') AS start_date, DATE_FORMAT(end_date,'%Y-%m-%d') AS end_date,
            is_active, notes, quantity_total, quantity_remaining, photo_url, created_at
     FROM medications WHERE id=?`, [mid]
  )
  if (med) med.reminder_times = typeof med.reminder_times === 'string' ? JSON.parse(med.reminder_times) : (med.reminder_times ?? [])
  res.status(201).json({ success: true, data: { medication: med } })
})

/** Nạp thuốc theo id + kiểm tra req.user cùng gia đình với user_id của thuốc đó. Trả null nếu không được phép (đã tự trả response). */
async function loadMedicationForAccess(req: Request, res: Response): Promise<{ id: string; user_id: string; quantity_total: number | null } | null> {
  const med = await queryOne<{ id: string; user_id: string; quantity_total: number | null }>(
    'SELECT id, user_id, quantity_total FROM medications WHERE id=?', [req.params.id]
  )
  if (!med) { res.status(404).json({ success: false, error: 'Không tìm thấy thuốc' }); return null }
  if (!(await sameFamily(req.user!.id, med.user_id))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền sửa/xoá thuốc của người này' })
    return null
  }
  return med
}

// PUT /v1/health/medications/:id
router.put('/medications/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  if (!(await loadMedicationForAccess(req, res))) return
  const { medication_name, dosage, reminder_times, start_date, end_date, notes, is_active, quantity_total, quantity_remaining, photo_url } = req.body as Record<string, unknown>
  const invalid = validateMedicationInput({ reminder_times, start_date, end_date })
  if (invalid) { res.status(400).json({ success: false, error: invalid }); return }
  // Không có kiểm tra khoảng giá trị — quantity_remaining=-50 vẫn được ghi thẳng (khác POST đã có
  // check tương tự cho quantity_total). Phát hiện khi test biên qua API thật.
  if (quantity_total != null && (typeof quantity_total !== 'number' || !Number.isFinite(quantity_total) || quantity_total <= 0)) {
    res.status(400).json({ success: false, error: 'Số lượng thuốc phải là số nguyên dương' }); return
  }
  if (quantity_remaining != null && (typeof quantity_remaining !== 'number' || !Number.isFinite(quantity_remaining) || quantity_remaining < 0)) {
    res.status(400).json({ success: false, error: 'Số lượng thuốc còn lại không hợp lệ' }); return
  }
  await query(
    `UPDATE medications SET
       medication_name=COALESCE(?,medication_name), dosage=COALESCE(?,dosage),
       reminder_times=COALESCE(?,reminder_times), start_date=COALESCE(?,start_date),
       end_date=COALESCE(?,end_date), notes=COALESCE(?,notes),
       is_active=COALESCE(?,is_active),
       quantity_total=COALESCE(?,quantity_total), quantity_remaining=COALESCE(?,quantity_remaining),
       photo_url=COALESCE(?,photo_url)
     WHERE id=?`,
    [medication_name ?? null, dosage ?? null,
     reminder_times ? JSON.stringify(reminder_times) : null,
     start_date ?? null, end_date ?? null, notes ?? null,
     is_active !== undefined ? (is_active ? 1 : 0) : null,
     quantity_total ?? null, quantity_remaining ?? null,
     photo_url ?? null,
     req.params.id]
  )
  res.json({ success: true, data: { message: 'Đã cập nhật thuốc' } })
})

// DELETE /v1/health/medications/:id
router.delete('/medications/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  if (!(await loadMedicationForAccess(req, res))) return
  const med = await queryOne<{ photo_url: string | null }>('SELECT photo_url FROM medications WHERE id=?', [req.params.id])
  await query('DELETE FROM medications WHERE id=?', [req.params.id])
  if (med?.photo_url) {
    try {
      const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
      const fileName = path.basename(new URL(med.photo_url).pathname)
      if (fileName) fs.unlink(path.join(uploadsDir, fileName), () => {})
    } catch { /* photo_url không phải URL hợp lệ hoặc file không tồn tại */ }
  }
  res.json({ success: true, data: { message: 'Đã xoá thuốc' } })
})

// GET /v1/health/medications/adherence?user_id&days=7|30 — tỷ lệ tuân thủ theo ngày
// (cho biểu đồ). 'taken' tính là tuân thủ; 'pending' của NGÀY HÔM NAY chưa tính trượt.
router.get('/medications/adherence', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const uid = String(req.query.user_id || req.user!.id)
  if (!(await assertReadAccessToUser(req, res, uid))) return
  const days = Math.min(90, Math.max(1, parseInt(String(req.query.days ?? '7'), 10) || 7))
  const to = todayISO()
  const from = addDaysISO(to, -(days - 1))

  const rows = await query<{ date: string; total: number; taken: number; missed: number; skipped: number; pending: number }>(
    `SELECT DATE_FORMAT(log_date,'%Y-%m-%d') AS date,
            COUNT(*)             AS total,
            SUM(status='taken')  AS taken,
            SUM(status='missed') AS missed,
            SUM(status='skipped') AS skipped,
            SUM(status='pending') AS pending
     FROM medication_logs
     WHERE user_id=? AND log_date BETWEEN ? AND ?
     GROUP BY log_date ORDER BY log_date ASC`,
    [uid, from, to]
  )
  // Điền đủ mọi ngày trong khoảng (ngày không có log → null, không phải 0%)
  const byDate = new Map(rows.map(r => [r.date, r]))
  const daily = Array.from({ length: days }, (_, i) => {
    const date = addDaysISO(from, i)
    const r = byDate.get(date)
    const total = Number(r?.total ?? 0)
    const taken = Number(r?.taken ?? 0)
    return { date, total, taken, missed: Number(r?.missed ?? 0), percent: total > 0 ? Math.round((taken / total) * 100) : null }
  })
  const sumTotal = daily.reduce((s, d) => s + d.total, 0)
  const sumTaken = daily.reduce((s, d) => s + d.taken, 0)
  res.json({ success: true, data: { from, to, days, overall_percent: sumTotal > 0 ? Math.round((sumTaken / sumTotal) * 100) : null, daily } })
})

// GET /v1/health/medications/logs
router.get('/medications/logs', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { user_id, date } = req.query as { user_id?: string; date?: string }
  const uid = user_id || req.user!.id
  if (!(await assertReadAccessToUser(req, res, uid))) return
  const logs = await query(
    `SELECT l.id, l.medication_id, l.user_id, l.scheduled_time, DATE_FORMAT(l.log_date,'%Y-%m-%d') AS log_date,
            l.taken_at, l.status, l.created_at, m.medication_name, m.dosage, m.photo_url
     FROM medication_logs l INNER JOIN medications m ON l.medication_id = m.id
     WHERE l.user_id=? AND l.log_date=? ORDER BY l.scheduled_time ASC`,
    [uid, date || todayISO()]
  )
  res.json({ success: true, data: { logs } })
})

// PUT /v1/health/medications/logs/:logId
// Mỗi người chỉ được đánh dấu hoàn thành lịch uống thuốc CỦA CHÍNH MÌNH — xem lịch của
// người khác trong gia đình thì được (GET), nhưng không được sửa hộ.
router.put('/medications/logs/:logId', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { status } = req.body as { status?: string }
  if (!status || !['taken', 'skipped', 'pending'].includes(status)) {
    res.status(400).json({ success: false, error: 'Trạng thái không hợp lệ' }); return
  }
  // Bug thật: trước đây SELECT status cũ rồi UPDATE quantity_remaining riêng, không khoá dòng
  // (TOCTOU race). Double-tap nút "Đã uống rồi" (rất tự nhiên, nhất là với Ông/Bà thao tác chậm)
  // gửi 2 request gần như đồng thời — cả 2 đều đọc log.status='pending' TRƯỚC khi request kia
  // UPDATE xong, nên cả 2 đều trừ tồn thuốc: 1 liều thật bị trừ 2 lần, âm thầm làm sai tồn
  // thuốc/cảnh báo "sắp hết thuốc" sớm. Khoá dòng bằng SELECT ... FOR UPDATE trong transaction để
  // 2 request tự serialize thay vì đua nhau đọc cùng giá trị cũ.
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute(
      'SELECT user_id, status, medication_id FROM medication_logs WHERE id=? FOR UPDATE',
      [req.params.logId]
    )
    const log = (rows as Array<{ user_id: string; status: string; medication_id: string }>)[0]
    if (!log) {
      await conn.rollback()
      res.status(404).json({ success: false, error: 'Không tìm thấy nhật ký thuốc' }); return
    }
    if (log.user_id !== req.user!.id) {
      await conn.rollback()
      res.status(403).json({ success: false, error: 'Chỉ có thể cập nhật lịch uống thuốc của chính mình' }); return
    }
    const takenAt = status === 'taken' ? new Date() : null
    await conn.execute('UPDATE medication_logs SET status=?, taken_at=? WHERE id=?', [status, takenAt, req.params.logId])

    // Theo dõi tồn thuốc (nếu có): vào 'taken' → trừ 1 liều; rời 'taken' → cộng lại 1 liều.
    if (status === 'taken' && log.status !== 'taken') {
      await conn.execute(
        'UPDATE medications SET quantity_remaining=GREATEST(0, quantity_remaining-1) WHERE id=? AND quantity_remaining IS NOT NULL',
        [log.medication_id]
      )
    } else if (status !== 'taken' && log.status === 'taken') {
      await conn.execute(
        'UPDATE medications SET quantity_remaining=LEAST(quantity_total, quantity_remaining+1) WHERE id=? AND quantity_remaining IS NOT NULL',
        [log.medication_id]
      )
    }
    await conn.commit()
    // Báo con cháu đúng 1 lần lúc CHUYỂN sang 'taken' (bấm lặp không báo lại). Không chờ, không làm hỏng thao tác chính.
    if (status === 'taken' && log.status !== 'taken') void notifyMedicationTaken(req.user!.id)
    res.json({ success: true, data: { message: 'Đã cập nhật nhật ký thuốc' } })
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
})

// GET /v1/health/medications/logs/:logId/voice — lời nhắc GIỌNG NÓI cho 1 liều thuốc
// (Supertonic TTS, dùng chung hạ tầng với nhắc sự kiện). Audio cache theo thuốc+giờ
// (nội dung không đổi theo ngày). TTS tắt → audio_url=null, app tự hiển thị chữ.
router.get('/medications/logs/:logId/voice', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const log = await queryOne<{ user_id: string; scheduled_time: string; med_id: string; medication_name: string; dosage: string | null }>(
    `SELECT l.user_id, l.scheduled_time, m.id AS med_id, m.medication_name, m.dosage, m.photo_url
     FROM medication_logs l INNER JOIN medications m ON l.medication_id = m.id WHERE l.id=?`,
    [req.params.logId]
  )
  if (!log) { res.status(404).json({ success: false, error: 'Không tìm thấy nhật ký thuốc' }); return }
  if (log.user_id !== req.user!.id) {
    res.status(403).json({ success: false, error: 'Chỉ nghe được lời nhắc thuốc của chính mình' }); return
  }

  const text = `Bác ơi, đến giờ ${log.scheduled_time.replace(':', ' giờ ')} uống thuốc ${log.medication_name}${log.dosage ? `, ${log.dosage}` : ''} rồi ạ. Uống xong nhớ bấm nút Đã uống nhé!`

  let audioUrl: string | null = null
  if (isTTSEnabled()) {
    const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
    const base = (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '')
    // Mã băm nội dung trong tên file: đổi tên thuốc/liều lượng thì sinh bản mới, không phát lại bản cũ.
    const textHash = createHash('sha1').update(text).digest('hex').slice(0, 8)
    const baseName = `med-voice-${log.med_id}-${log.scheduled_time.replace(':', '')}-${textHash}`
    const cachedFile = findAudioFile(uploadsDir, baseName)
    const fileName = cachedFile ?? await synthesizeToFile(text, uploadsDir, baseName)
    audioUrl = fileName ? `${base}/static/${fileName}` : null
  }
  res.json({ success: true, data: { text, audio_url: audioUrl } })
})

// GET /v1/health/bmi-records — lịch sử tính BMI của người dùng hiện tại
router.get('/bmi-records', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? '50'), 10) || 50))
  const records = await query(
    `SELECT id, user_id, weight_kg, height_cm, bmi, bmi_category, tdee_kcal, activity_level, gender,
            DATE_FORMAT(recorded_at, '%Y-%m-%dT%H:%i:%sZ') AS recorded_at
     FROM bmi_records WHERE user_id=? ORDER BY recorded_at DESC LIMIT ${limit}`,
    [req.user!.id]
  )
  res.json({ success: true, data: { records } })
})

// POST /v1/health/bmi-records — lưu 1 lần tính BMI (gọi ngay sau /calculate thành công)
router.post('/bmi-records', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { weight_kg, height_cm, bmi, bmi_category, tdee_kcal, activity_level, gender } = req.body as {
    weight_kg?: number; height_cm?: number; bmi?: number; bmi_category?: string; tdee_kcal?: number; activity_level?: string; gender?: string
  }
  if (!weight_kg || !height_cm || !bmi || !bmi_category || !tdee_kcal || !activity_level || !gender) {
    res.status(400).json({ success: false, error: 'Thiếu dữ liệu BMI để lưu' }); return
  }
  const { v4: uuid } = await import('uuid')
  const id = uuid()
  await query(
    'INSERT INTO bmi_records (id, user_id, weight_kg, height_cm, bmi, bmi_category, tdee_kcal, activity_level, gender) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, req.user!.id, weight_kg, height_cm, bmi, bmi_category, tdee_kcal, activity_level, gender]
  )
  // Cập nhật snapshot lên bảng users (bao gồm gender) để Profile hiển thị ngay
  await query(
    'UPDATE users SET weight_kg=?, height_cm=?, bmi=?, bmi_category=?, tdee_kcal=?, bmi_updated_at=NOW(), gender=? WHERE id=?',
    [weight_kg, height_cm, bmi, bmi_category, tdee_kcal, gender, req.user!.id]
  )
  const record = await query(
    `SELECT id, user_id, weight_kg, height_cm, bmi, bmi_category, tdee_kcal, activity_level, gender,
            DATE_FORMAT(recorded_at, '%Y-%m-%dT%H:%i:%sZ') AS recorded_at
     FROM bmi_records WHERE id=?`,
    [id]
  )
  res.status(201).json({ success: true, data: { record: record[0] } })
})

// POST /v1/health/calculate  (BMI + TDEE — không cần DB)
router.post('/calculate', requireAuth, (req: Request, res: Response): void => {
  const { weight_kg, height_cm, age, activity_level, gender } = req.body as {
    weight_kg?: number; height_cm?: number; age?: number; activity_level?: string; gender?: 'male' | 'female'
  }
  if (!weight_kg || !height_cm || !age) { res.status(400).json({ success: false, error: 'weight_kg, height_cm, age là bắt buộc' }); return }
  // Công thức Harris-Benedict tính BMR khác nhau giữa nam/nữ (chênh lệch vài trăm kcal/ngày) — trước
  // đây route này LUÔN dùng công thức nam cho MỌI người dùng (app không có cột gender ở đâu cả), nên
  // TDEE tính sai có hệ thống cho người dùng nữ. Bắt buộc `gender` thay vì âm thầm đoán hay mặc định
  // nam — không suy diễn giới tính từ tên/tuổi/chỉ số cơ thể (không đáng tin, có thể xúc phạm).
  if (gender !== 'male' && gender !== 'female') {
    res.status(400).json({ success: false, error: 'gender (male/female) là bắt buộc để tính TDEE chính xác' }); return
  }
  // !x chỉ chặn 0/falsy — vẫn lọt số âm hoặc giá trị phi thực tế (vd height_cm=0.0001 → BMI hàng
  // chục nghìn tỷ). Phát hiện khi test biên qua API thật: weight/height âm ra BMI âm, TDEE âm, vẫn
  // trả 200 kèm "friendly_message" khuyên dinh dưỡng sai lệch hoàn toàn cho người dùng thật. Ngưỡng
  // dưới dùng mức thực tế con người (không chỉ "> 0") vì 0.0001 vẫn > 0 nhưng vô nghĩa.
  if (weight_kg < 1 || weight_kg > 500 || height_cm < 30 || height_cm > 300 || age <= 0 || age > 150) {
    res.status(400).json({ success: false, error: 'weight_kg, height_cm hoặc age không hợp lệ' }); return
  }

  const heightM = height_cm / 100
  const bmi = weight_kg / (heightM * heightM)
  let bmi_category = '', friendly_message = ''
  if (bmi < 18.5)      { bmi_category = 'Thiếu cân';   friendly_message = 'Bạn nên ăn thêm để bổ sung dinh dưỡng.' }
  else if (bmi < 25)   { bmi_category = 'Bình thường'; friendly_message = 'Tuyệt vời! Cân nặng của bạn rất lý tưởng.' }
  else if (bmi < 30)   { bmi_category = 'Thừa cân';    friendly_message = 'Nên tăng cường vận động và điều chỉnh chế độ ăn.' }
  else                 { bmi_category = 'Béo phì';     friendly_message = 'Hãy tham khảo bác sĩ để có kế hoạch phù hợp.' }

  // Harris-Benedict BMR → TDEE (công thức riêng theo giới tính — xem ghi chú ở validate gender trên)
  const bmr = gender === 'male'
    ? 88.362 + 13.397 * weight_kg + 4.799 * height_cm - 5.677 * age
    : 447.593 + 9.247 * weight_kg + 3.098 * height_cm - 4.330 * age
  const activityMap: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 }
  const multiplier = activityMap[activity_level ?? 'sedentary'] ?? 1.2
  const tdee_kcal = Math.round(bmr * multiplier)

  res.json({ success: true, data: { bmi: parseFloat(bmi.toFixed(1)), bmi_category, tdee_kcal, friendly_message } })
})

const checkinLimiter = rateLimit({ windowMs: 30 * 60_000, max: 6, message: 'Báo trạng thái quá nhiều lần. Vui lòng đợi ít phút.' })

// POST /v1/health/checkin — ông bà báo trạng thái sức khỏe tới con cháu
// status: 'healthy' | 'tired' | 'call_me' — giá trị khác trả 400 (F-010)
router.post('/checkin', requireAuth, checkinLimiter, async (req: Request, res: Response): Promise<void> => {
  if (!req.user) { res.status(401).json({ success: false, error: 'Chưa đăng nhập' }); return }
  const { family_id, message, status } = req.body as { family_id?: string; message?: string; status?: string }
  if (!family_id || typeof family_id !== 'string') {
    res.status(400).json({ success: false, error: 'family_id là bắt buộc' }); return
  }
  // Từ chối status không hợp lệ thay vì im lặng chuyển về 'healthy' (F-010)
  const VALID_STATUSES = ['healthy', 'tired', 'call_me']
  if (!status || !VALID_STATUSES.includes(status)) {
    res.status(400).json({ success: false, error: `status không hợp lệ — phải là một trong: ${VALID_STATUSES.join(', ')}` }); return
  }
  const healthStatus = status as 'healthy' | 'tired' | 'call_me'

  const member = await queryOne<{ user_id: string; role: string }>(
    'SELECT user_id, role FROM family_members WHERE family_id=? AND user_id=?',
    [family_id, req.user.id],
  )
  if (!member) { res.status(403).json({ success: false, error: 'Không phải thành viên gia đình này' }); return }

  const userRow = await queryOne<{ name: string | null }>('SELECT name FROM users WHERE id=?', [req.user.id])
  const elderName = userRow?.name || 'Người thân'

  // Lưu trạng thái sức khỏe vào users (hiển thị Family Dashboard)
  await query('UPDATE users SET health_status=?, health_status_at=NOW() WHERE id=?', [healthStatus, req.user.id])
  // Lịch sử báo trạng thái (cho bản tin tuần) — chỉ phục vụ thống kê, không bao giờ làm hỏng việc báo cho con cháu.
  await query('INSERT INTO elder_checkins (user_id, family_id, status) VALUES (?, ?, ?)', [req.user.id, family_id, healthStatus]).catch(() => {})

  const statusLabel = healthStatus === 'tired' ? 'hơi mệt' : healthStatus === 'call_me' ? 'muốn được gọi lại' : 'khỏe'
  const defaultBody = healthStatus === 'call_me'
    ? `${elderName} muốn con cháu gọi lại!`
    : healthStatus === 'tired'
    ? `${elderName} báo: Tôi hơi mệt — có thể vào hỏi thăm nhé.`
    : 'Tôi đang khỏe, con cháu không phải lo nhé!'
  const body = typeof message === 'string' && message.trim() ? message.trim().slice(0, 200) : defaultBody

  const statusIcon = healthStatus === 'call_me' ? '📞' : healthStatus === 'tired' ? '🤒' : '💚'
  const recipients = await notifyOtherFamilyMembers({
    familyId: family_id,
    excludeUserId: req.user.id,
    caregiversOnly: true,
    type: 'inactive_elder',
    title: `${elderName} báo: Tôi ${statusLabel} ${statusIcon}`,
    body,
    data: { elder_id: req.user.id, family_id, health_status: healthStatus },
  })
  // Trả số người nhận thật — client không được hiển thị "con cháu đã nhận" khi recipients=0 (F-010)
  res.json({ success: true, data: { sent: recipients > 0, recipients, health_status: healthStatus } })
})


export default router
