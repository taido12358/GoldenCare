/**
 * Bản tin tuần cho con cháu.
 *  GET  /v1/families/:fid/digests?limit=   — các bản tin gần nhất của gia đình (chỉ con cháu; ông bà không thấy)
 *  GET  /v1/digest/settings                — người dùng có nhận bản tin không (mặc định BẬT)
 *  PUT  /v1/digest/settings { digest_opt_in } — bật/tắt nhận bản tin cho chính mình
 */
import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'

export const familyDigestRouter = Router()
export const digestSettingsRouter = Router()

familyDigestRouter.get('/:fid/digests', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Bản tin chứa số liệu sức khoẻ tổng hợp của ông bà → chỉ con cháu trong gia đình xem (ông bà không xem số liệu về chính mình ở đây).
  if (req.familyRole === 'elder') { res.status(403).json({ success: false, error: 'Chỉ con cháu xem được bản tin tuần' }); return }
  const limit = Math.min(12, Math.max(1, parseInt(String(req.query.limit ?? '8'), 10) || 8))
  const rows = await query<Record<string, unknown>>(
    `SELECT id, DATE_FORMAT(week_start,'%Y-%m-%d') AS week_start, stats, text, source, created_at
     FROM weekly_digests WHERE family_id=? ORDER BY week_start DESC LIMIT ${limit}`, [req.params.fid])
  const digests = rows.map(r => ({ ...r, stats: typeof r.stats === 'string' ? JSON.parse(r.stats) : r.stats }))
  res.json({ success: true, data: { digests } })
})

digestSettingsRouter.get('/settings', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const row = await queryOne<{ digest_opt_in: number }>('SELECT digest_opt_in FROM users WHERE id=?', [req.user!.id])
  res.json({ success: true, data: { digest_opt_in: row ? !!row.digest_opt_in : true } })
})

digestSettingsRouter.put('/settings', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const v = (req.body as { digest_opt_in?: unknown })?.digest_opt_in
  if (typeof v !== 'boolean') { res.status(400).json({ success: false, error: 'digest_opt_in phải là true hoặc false' }); return }
  await query('UPDATE users SET digest_opt_in=? WHERE id=?', [v ? 1 : 0, req.user!.id])
  res.json({ success: true, data: { digest_opt_in: v } })
})
