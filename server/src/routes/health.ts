import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { todayISO } from '../utils/dateUtils'

const router = Router()

// GET /v1/health/records?user_id&from&to  — lịch sử theo khoảng (cho biểu đồ/xu hướng)
router.get('/records', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = String(req.query.user_id || req.user!.id)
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

// PUT /v1/health/records/:date
router.put('/records/:date', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm } = req.body as Record<string, number | null>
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
  // Mặc định theo GIỜ VN (todayISO) — máy chủ có thể đặt múi giờ UTC, toISOString sẽ lệch 1 ngày
  const date = String(req.query.date || todayISO())
  // Thuốc đang áp dụng trong ngày
  const meds = await query<Record<string, unknown>>(
    `SELECT id, reminder_times FROM medications
     WHERE user_id=? AND is_active=1 AND start_date<=? AND (end_date IS NULL OR end_date>=?)`,
    [uid, date, date]
  )
  // Sinh log còn thiếu (UNIQUE medication_id+log_date+scheduled_time → INSERT IGNORE)
  for (const m of meds) {
    const times: string[] = typeof m.reminder_times === 'string' ? JSON.parse(m.reminder_times) : ((m.reminder_times as string[]) ?? [])
    for (const t of times) {
      await query(
        'INSERT IGNORE INTO medication_logs (id, medication_id, user_id, scheduled_time, log_date, status) VALUES (?, ?, ?, ?, ?, ?)',
        [uuid(), m.id, uid, t, date, 'pending']
      )
    }
  }
  const logs = await query(
    `SELECT l.id, l.medication_id, l.scheduled_time, l.status, l.taken_at, m.medication_name, m.dosage
     FROM medication_logs l INNER JOIN medications m ON l.medication_id=m.id
     WHERE l.user_id=? AND l.log_date=? ORDER BY l.scheduled_time ASC`,
    [uid, date]
  )
  res.json({ success: true, data: { logs } })
})

// GET /v1/health/medications
router.get('/medications', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = String(req.query.user_id || req.user!.id)
  const meds = await query<Record<string, unknown>>(
    `SELECT id, user_id, created_by, medication_name, dosage, reminder_times,
            DATE_FORMAT(start_date,'%Y-%m-%d') AS start_date, DATE_FORMAT(end_date,'%Y-%m-%d') AS end_date,
            is_active, notes, created_at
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
  const { user_id, medication_name, dosage, reminder_times, start_date, end_date, notes } = req.body as {
    user_id?: string; medication_name?: string; dosage?: string
    reminder_times?: string[]; start_date?: string; end_date?: string; notes?: string
  }
  if (!medication_name?.trim()) { res.status(400).json({ success: false, error: 'medication_name là bắt buộc' }); return }
  if (!start_date) { res.status(400).json({ success: false, error: 'start_date là bắt buộc' }); return }

  const mid = uuid()
  const targetUser = user_id || req.user!.id
  await query(
    'INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [mid, targetUser, req.user!.id, medication_name.trim(), dosage ?? null, JSON.stringify(reminder_times ?? []), start_date, end_date ?? null, notes ?? null]
  )
  const med = await queryOne<Record<string, unknown>>(
    `SELECT id, user_id, created_by, medication_name, dosage, reminder_times,
            DATE_FORMAT(start_date,'%Y-%m-%d') AS start_date, DATE_FORMAT(end_date,'%Y-%m-%d') AS end_date,
            is_active, notes, created_at
     FROM medications WHERE id=?`, [mid]
  )
  if (med) med.reminder_times = typeof med.reminder_times === 'string' ? JSON.parse(med.reminder_times) : (med.reminder_times ?? [])
  res.status(201).json({ success: true, data: { medication: med } })
})

// PUT /v1/health/medications/:id
router.put('/medications/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { medication_name, dosage, reminder_times, start_date, end_date, notes, is_active } = req.body as Record<string, unknown>
  await query(
    `UPDATE medications SET
       medication_name=COALESCE(?,medication_name), dosage=COALESCE(?,dosage),
       reminder_times=COALESCE(?,reminder_times), start_date=COALESCE(?,start_date),
       end_date=COALESCE(?,end_date), notes=COALESCE(?,notes),
       is_active=COALESCE(?,is_active)
     WHERE id=?`,
    [medication_name ?? null, dosage ?? null,
     reminder_times ? JSON.stringify(reminder_times) : null,
     start_date ?? null, end_date ?? null, notes ?? null,
     is_active !== undefined ? (is_active ? 1 : 0) : null,
     req.params.id]
  )
  res.json({ success: true, data: { message: 'Đã cập nhật thuốc' } })
})

// DELETE /v1/health/medications/:id
router.delete('/medications/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  await query('DELETE FROM medications WHERE id=?', [req.params.id])
  res.json({ success: true, data: { message: 'Đã xoá thuốc' } })
})

// GET /v1/health/medications/logs
router.get('/medications/logs', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { user_id, date } = req.query as { user_id?: string; date?: string }
  const uid = user_id || req.user!.id
  const logs = await query(
    `SELECT id, medication_id, user_id, scheduled_time, DATE_FORMAT(log_date,'%Y-%m-%d') AS log_date, taken_at, status, created_at
     FROM medication_logs WHERE user_id=? AND log_date=? ORDER BY scheduled_time ASC`,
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
  const log = await queryOne<{ user_id: string }>('SELECT user_id FROM medication_logs WHERE id=?', [req.params.logId])
  if (!log) { res.status(404).json({ success: false, error: 'Không tìm thấy nhật ký thuốc' }); return }
  if (log.user_id !== req.user!.id) {
    res.status(403).json({ success: false, error: 'Chỉ có thể cập nhật lịch uống thuốc của chính mình' }); return
  }
  const takenAt = status === 'taken' ? new Date() : null
  await query('UPDATE medication_logs SET status=?, taken_at=? WHERE id=?', [status, takenAt, req.params.logId])
  res.json({ success: true, data: { message: 'Đã cập nhật nhật ký thuốc' } })
})

// POST /v1/health/calculate  (BMI + TDEE — không cần DB)
router.post('/calculate', requireAuth, (req: Request, res: Response): void => {
  const { weight_kg, height_cm, age, activity_level } = req.body as {
    weight_kg?: number; height_cm?: number; age?: number; activity_level?: string
  }
  if (!weight_kg || !height_cm || !age) { res.status(400).json({ success: false, error: 'weight_kg, height_cm, age là bắt buộc' }); return }

  const heightM = height_cm / 100
  const bmi = weight_kg / (heightM * heightM)
  let bmi_category = '', friendly_message = ''
  if (bmi < 18.5)      { bmi_category = 'Thiếu cân';   friendly_message = 'Bạn nên ăn thêm để bổ sung dinh dưỡng.' }
  else if (bmi < 25)   { bmi_category = 'Bình thường'; friendly_message = 'Tuyệt vời! Cân nặng của bạn rất lý tưởng.' }
  else if (bmi < 30)   { bmi_category = 'Thừa cân';    friendly_message = 'Nên tăng cường vận động và điều chỉnh chế độ ăn.' }
  else                 { bmi_category = 'Béo phì';     friendly_message = 'Hãy tham khảo bác sĩ để có kế hoạch phù hợp.' }

  // Harris-Benedict BMR → TDEE
  const bmr = 88.362 + 13.397 * weight_kg + 4.799 * height_cm - 5.677 * age
  const activityMap: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 }
  const multiplier = activityMap[activity_level ?? 'sedentary'] ?? 1.2
  const tdee_kcal = Math.round(bmr * multiplier)

  res.json({ success: true, data: { bmi: parseFloat(bmi.toFixed(1)), bmi_category, tdee_kcal, friendly_message } })
})

export default router
