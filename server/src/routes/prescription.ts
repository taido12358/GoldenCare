import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { parsePrescriptionText } from '../services/prescriptionParser'
import { scanPrescriptionImage } from '../services/visionOcr'
import { todayISO, addDaysISO } from '../utils/dateUtils'
import { rateLimit } from '../middleware/rateLimit'
import { validateReminderTimes, YMD_RE } from '../utils/reminderTimes'
import { findOwnUpload } from '../utils/uploadedFile'
import { checkAiAllowed, recordAiUsage } from '../services/ai/usage'
import fs from 'fs'

const router = Router()

const scanImageLimiter = rateLimit({ windowMs: 60_000, max: 5, message: 'Quét ảnh quá nhanh, vui lòng chờ 1 phút.' })

/** Cùng 1 gia đình (hoặc chính mình) và userB đang bật share_health — đồng bộ với health.ts. */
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

// POST /v1/health/prescriptions/scan — nhận văn bản đã đọc được từ ảnh đơn thuốc (OCR chạy
// NGAY TRÊN ĐIỆN THOẠI qua Google ML Kit — miễn phí, xem src/services/ocrService.ts phía app),
// tách thành danh sách thuốc gợi ý để người dùng xem lại/sửa. KHÔNG lưu vào bảng `medications` ở bước này.
router.post('/prescriptions/scan', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { user_id, image_url, raw_text } = req.body as { user_id?: string; image_url?: string; raw_text?: string }
  if (!user_id) { res.status(400).json({ success: false, error: 'user_id là bắt buộc' }); return }
  if (!(await sameFamily(req.user!.id, user_id))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền quét đơn thuốc cho người này' }); return
  }
  if (!image_url) { res.status(400).json({ success: false, error: 'image_url là bắt buộc' }); return }
  if (!raw_text?.trim()) {
    res.status(422).json({ success: false, error: 'Không nhận dạng được chữ trong ảnh — hãy chụp rõ nét, đủ sáng rồi thử lại' })
    return
  }
  const rawText = raw_text.trim()

  const start_date = todayISO()
  const medications = parsePrescriptionText(rawText).map(c => ({
    medication_name: c.medication_name,
    dosage: c.dosage,
    reminder_times: c.reminder_times,
    start_date,
    end_date: c.duration_days ? addDaysISO(start_date, c.duration_days - 1) : null,
    notes: null as string | null,
    confidence: c.confidence,
  }))

  const scanId = uuid()
  await query(
    'INSERT INTO prescription_scans (id, user_id, scanned_by, image_url, raw_text, parsed_json, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [scanId, user_id, req.user!.id, image_url, rawText, JSON.stringify(medications), 'pending']
  )

  res.status(201).json({ success: true, data: { scan_id: scanId, raw_text: rawText, medications } })
})

// POST /v1/health/prescriptions/:scanId/confirm — người dùng đã xem/sửa xong ở màn hình review,
// tạo lịch uống thuốc thật (ghi vào bảng `medications`, dùng chung logic tạo thuốc thủ công).
router.post('/prescriptions/:scanId/confirm', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const scan = await queryOne<{ id: string; user_id: string; status: string }>(
    'SELECT id, user_id, status FROM prescription_scans WHERE id=?', [req.params.scanId]
  )
  if (!scan) { res.status(404).json({ success: false, error: 'Không tìm thấy lượt quét' }); return }
  if (!(await sameFamily(req.user!.id, scan.user_id))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền xác nhận lượt quét này' }); return
  }
  if (scan.status === 'confirmed') { res.status(409).json({ success: false, error: 'Lượt quét này đã được lưu trước đó' }); return }

  const { medications } = req.body as {
    medications?: Array<{
      medication_name?: string; dosage?: string | null; reminder_times?: string[]
      start_date?: string; end_date?: string | null; notes?: string | null
    }>
  }
  if (!medications?.length) { res.status(400).json({ success: false, error: 'Cần ít nhất 1 thuốc để lưu' }); return }

  const created: Array<{ id: string; medication_name: string }> = []
  for (const m of medications) {
    if (!m.medication_name?.trim() || !m.start_date) continue
    // Validate reminder_times và ngày — cùng logic với POST /health/medications (F-004)
    if (m.reminder_times !== undefined) {
      const rtErr = validateReminderTimes(m.reminder_times)
      if (rtErr) { res.status(400).json({ success: false, error: `Thuốc "${m.medication_name}": ${rtErr}` }); return }
    }
    if (!YMD_RE.test(m.start_date)) { res.status(400).json({ success: false, error: `Thuốc "${m.medication_name}": Ngày bắt đầu không hợp lệ` }); return }
    if (m.end_date && !YMD_RE.test(m.end_date)) { res.status(400).json({ success: false, error: `Thuốc "${m.medication_name}": Ngày kết thúc không hợp lệ` }); return }
    const mid = uuid()
    await query(
      'INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [mid, scan.user_id, req.user!.id, m.medication_name.trim(), m.dosage ?? null,
       JSON.stringify(m.reminder_times ?? []), m.start_date, m.end_date ?? null, m.notes ?? null]
    )
    created.push({ id: mid, medication_name: m.medication_name.trim() })
  }
  if (!created.length) { res.status(400).json({ success: false, error: 'Không có thuốc hợp lệ để lưu (thiếu tên hoặc ngày bắt đầu)' }); return }

  await query('UPDATE prescription_scans SET status=? WHERE id=?', ['confirmed', req.params.scanId])
  res.status(201).json({ success: true, data: { medications: created } })
})

/**
 * Gia đình dùng để tính hạn mức AI cho lượt quét: gia đình CHUNG của người gọi và người được quét.
 * Ưu tiên `hint` (web gửi gia đình đang chọn) nếu hợp lệ, rồi tới gia đình đã bật AI, rồi bất kỳ.
 */
async function sharedFamilyForScan(caller: string, target: string, hint?: string): Promise<string | null> {
  const rows = await query<{ family_id: string; ai_enabled: number }>(
    `SELECT a.family_id, f.ai_enabled FROM family_members a
     INNER JOIN family_members b ON a.family_id = b.family_id
     INNER JOIN families f ON f.id = a.family_id
     WHERE a.user_id=? AND b.user_id=? AND a.status='active' AND b.status='active'`,
    [caller, target],
  )
  if (!rows.length) return null
  if (hint && rows.some(r => r.family_id === hint)) return hint
  return (rows.find(r => r.ai_enabled) ?? rows[0]).family_id
}

// POST /v1/health/prescriptions/scan-image — quét ảnh đơn thuốc bằng AI vision (web app).
// Khác /scan: không cần raw_text client-side; server tự gọi AI để nhận dạng + tách thuốc.
// Ảnh đơn thuốc là dữ liệu SỨC KHOẺ gửi tới bên thứ ba → cần: AI_OCR_ENABLED, gia đình đã bật AI, còn hạn mức (ngày/gia đình + trần tháng).
router.post('/prescriptions/scan-image', requireAuth, scanImageLimiter, async (req: Request, res: Response): Promise<void> => {
  const { user_id, image_url, family_id } = req.body as { user_id?: string; image_url?: string; family_id?: string }
  if (!user_id) { res.status(400).json({ success: false, error: 'user_id là bắt buộc' }); return }
  if (!image_url) { res.status(400).json({ success: false, error: 'image_url là bắt buộc' }); return }
  if (!(await sameFamily(req.user!.id, user_id))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền quét đơn thuốc cho người này' }); return
  }
  const fid = await sharedFamilyForScan(req.user!.id, user_id, typeof family_id === 'string' ? family_id : undefined)
  if (!fid) { res.status(403).json({ success: false, error: 'Bạn không có quyền quét đơn thuốc cho người này' }); return }
  const guard = await checkAiAllowed(fid, 'ocr', 1)
  if (!guard.ok) { res.status(guard.status).json({ success: false, error: guard.error }); return }

  // F-017/F-018: chỉ nhận ảnh do CHÍNH người gọi vừa upload lên máy chủ này; không bao giờ fetch URL ngoài.
  const file = await findOwnUpload(image_url, req.user!.id, 'image')
  if (!file) {
    res.status(400).json({ success: false, error: 'Ảnh không hợp lệ hoặc đã hết hạn. Hãy tải ảnh đơn thuốc lên lại.' }); return
  }

  const start_date = todayISO()
  const result = await scanPrescriptionImage(file)
  if (!result.ok) {
    if (result.called) await recordAiUsage({ familyId: fid, userId: req.user!.id, feature: 'ocr', model: result.model, status: 'error', units: 1, costUsd: 0 })
    res.status(422).json({ success: false, error: result.error }); return
  }
  await recordAiUsage({ familyId: fid, userId: req.user!.id, feature: 'ocr', model: result.model, status: 'ok', units: 1, costUsd: result.costUsd, estimateUsd: 0.001 })
  // D5: ảnh đơn thuốc là dữ liệu sức khoẻ — đã trích xong thì xoá file (kết quả thuốc đã nằm trong DB);
  // giữ lại khi lỗi để người dùng bấm thử lại không phải tải lại.
  fs.unlink(file.fullPath, () => {})

  const medications = result.medications.map(m => ({
    ...m,
    start_date,
    end_date: m.duration_days ? addDaysISO(start_date, m.duration_days - 1) : null,
    notes: null as string | null,
  }))

  const scanId = uuid()
  await query(
    'INSERT INTO prescription_scans (id, user_id, scanned_by, image_url, raw_text, parsed_json, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [scanId, user_id, req.user!.id, image_url, result.raw_text ?? null, JSON.stringify(medications), 'pending']
  )
  res.status(201).json({ success: true, data: { scan_id: scanId, medications } })
})

// DELETE /v1/health/prescriptions/:scanId — bỏ qua kết quả quét (không tạo lịch thuốc nào)
router.delete('/prescriptions/:scanId', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const scan = await queryOne<{ user_id: string }>('SELECT user_id FROM prescription_scans WHERE id=?', [req.params.scanId])
  if (!scan) { res.status(404).json({ success: false, error: 'Không tìm thấy lượt quét' }); return }
  if (!(await sameFamily(req.user!.id, scan.user_id))) {
    res.status(403).json({ success: false, error: 'Bạn không có quyền bỏ qua lượt quét này' }); return
  }
  await query('UPDATE prescription_scans SET status=? WHERE id=?', ['discarded', req.params.scanId])
  res.json({ success: true, data: { message: 'Đã bỏ qua lượt quét' } })
})

export default router
