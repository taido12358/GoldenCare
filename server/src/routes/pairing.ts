import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember, requireFamilyRole } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { addMemberWithinLimit } from './family'
import { issueSessionForUserId } from './auth'
import { hashPairToken, issuePairing } from '../services/pairing'
import { logger } from '../utils/logger'

/**
 * Ghép ông bà bằng link/QR: con cháu (admin gia đình) tạo hộ tài khoản ông bà — không cần email/SĐT/OTP —
 * rồi đưa link/QR cho ông bà mở 1 lần trên máy của họ. Xem ADR-0010 (kế hoạch elder-first).
 *  - familyRouter  : gắn ở /v1/families  (tạo ông bà, cấp lại link)
 *  - authRouter    : gắn ở /v1/auth      (đổi link lấy phiên — công khai)
 */
export const familyRouter = Router()
export const authRouter = Router()

const PHONE_RE = /^\+?\d{8,15}$/

// Tạo/cấp lại link là thao tác hiếm; giới hạn chặt để 1 tài khoản bị chiếm không spam ra hàng loạt tài khoản ông bà.
const createElderLimiter = rateLimit({ windowMs: 60 * 60_000, max: 20, message: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.' })
// Token 32 byte không thể dò, nhưng vẫn giới hạn để chặn spam/DoS vào endpoint công khai này.
const redeemLimiter = rateLimit({ windowMs: 10 * 60_000, max: 10, message: 'Bạn thử quá nhiều lần. Vui lòng thử lại sau ít phút.' })

// POST /v1/families/:fid/elders — tạo tài khoản ông bà (do con cháu quản lý) + link ghép đầu tiên.
familyRouter.post('/:fid/elders', requireAuth, requireFamilyMember, requireFamilyRole('admin'), createElderLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const b = req.body as { name?: unknown; contact_phone?: unknown }
    const name = typeof b.name === 'string' ? b.name.trim() : ''
    if (!name || name.length > 100) { res.status(400).json({ success: false, error: 'Tên người thân là bắt buộc (tối đa 100 ký tự)' }); return }
    let contactPhone: string | null = null
    if (b.contact_phone !== undefined && b.contact_phone !== null && b.contact_phone !== '') {
      const p = typeof b.contact_phone === 'string' ? b.contact_phone.replace(/[\s.-]/g, '') : ''
      if (!PHONE_RE.test(p)) { res.status(400).json({ success: false, error: 'Số điện thoại liên hệ không hợp lệ' }); return }
      contactPhone = p
    }

    const elderId = uuid()
    const memberId = uuid()
    // Hạn mức thành viên + tạo tài khoản ông bà + gắn vào gia đình trong MỘT giao dịch (chống vượt hạn mức khi bấm đúp).
    const created = await addMemberWithinLimit(res, req.params.fid, async conn => {
      await conn.execute(
        "INSERT INTO users (id, name, role, font_size, is_managed, contact_phone) VALUES (?, ?, 'elder', 'large', 1, ?)",
        [elderId, name, contactPhone])
      await conn.execute('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [memberId, req.params.fid, elderId, 'elder'])
    })
    if (!created) return
    const pairing = await issuePairing({ familyId: req.params.fid, elderUserId: elderId, createdBy: req.user!.id })
    logger.info(`[pairing] ${req.user!.id} tạo tài khoản người thân ${elderId} trong gia đình ${req.params.fid}`)

    res.status(201).json({ success: true, data: { elder: { id: elderId, member_id: memberId, name, contact_phone: contactPhone }, pairing } })
  })

// POST /v1/families/:fid/elders/:uid/pairing — cấp LẠI link (mất máy, link hết hạn). Link cũ chưa dùng bị thu hồi;
// revoke_sessions=true còn đăng xuất ông bà khỏi mọi máy đang dùng.
familyRouter.post('/:fid/elders/:uid/pairing', requireAuth, requireFamilyMember, requireFamilyRole('admin'), createElderLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const elder = await queryOne<{ id: string }>(
      `SELECT u.id FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
       WHERE fm.family_id=? AND fm.user_id=? AND u.is_managed=1`,
      [req.params.fid, req.params.uid])
    if (!elder) { res.status(404).json({ success: false, error: 'Không tìm thấy tài khoản người thân do bạn quản lý trong gia đình này' }); return }

    if ((req.body as { revoke_sessions?: unknown })?.revoke_sessions === true) {
      await query('DELETE FROM refresh_tokens WHERE user_id=?', [elder.id])
    }
    const pairing = await issuePairing({ familyId: req.params.fid, elderUserId: elder.id, createdBy: req.user!.id })
    logger.info(`[pairing] ${req.user!.id} cấp lại link cho ${elder.id}`)
    res.json({ success: true, data: { pairing } })
  })

// POST /v1/auth/pair/redeem { token } — đổi link 1 lần lấy phiên đăng nhập. Công khai (ông bà chưa đăng nhập).
authRouter.post('/pair/redeem', redeemLimiter, async (req: Request, res: Response): Promise<void> => {
  const token = (req.body as { token?: unknown })?.token
  const invalid = (): void => { res.status(401).json({ success: false, error: 'Mã không hợp lệ hoặc đã hết hạn. Nhờ con cháu tạo mã mới nhé.' }) }
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) { invalid(); return }

  // MỘT câu UPDATE có điều kiện (chưa dùng + chưa hết hạn) — atomic: 2 request đồng thời với cùng token
  // thì chỉ 1 request có affectedRows=1. Thời điểm truyền từ JS (cùng múi giờ pool) thay vì NOW() của MySQL.
  const now = new Date()
  const hash = hashPairToken(token)
  const result = await query(
    'UPDATE pairing_tokens SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at > ?',
    [now, hash, now]) as unknown as { affectedRows: number }
  if (!result.affectedRows) { invalid(); return }

  const row = await queryOne<{ elder_user_id: string }>('SELECT elder_user_id FROM pairing_tokens WHERE token_hash=?', [hash])
  if (!row) { invalid(); return }
  const out = await issueSessionForUserId(row.elder_user_id)
  if ('error' in out) {
    if (out.error === 'locked') { res.status(403).json({ success: false, error: 'Tài khoản đã bị khóa. Vui lòng liên hệ con cháu.' }); return }
    invalid(); return
  }
  logger.info(`[pairing] người thân ${row.elder_user_id} đã ghép thiết bị`)
  res.json({ success: true, data: out.session })
})
