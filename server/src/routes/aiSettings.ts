/**
 * Cài đặt AI của gia đình (mount dưới /v1/families).
 *  GET  /:fid/ai-settings           — thành viên con cháu xem trạng thái
 *  PUT  /:fid/ai-settings {ai_enabled} — CHỈ quản trị gia đình bật/tắt (đồng ý cho cả nhà)
 * Ông bà không thấy mục này (giống mục thanh toán/dung lượng — rule bất biến #2): ẩn ở server.
 */
import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember, requireFamilyRole } from '../middleware/auth'
import { aiGloballyEnabled, publicAiFlags } from '../config/ai'

const router = Router()

router.get('/:fid/ai-settings', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  if (req.familyRole === 'elder') { res.status(403).json({ success: false, error: 'Chỉ con cháu xem được mục này' }); return }
  const fam = await queryOne<{ ai_enabled: number; ai_enabled_at: string | null }>('SELECT ai_enabled, ai_enabled_at FROM families WHERE id=?', [req.params.fid])
  if (!fam) { res.status(404).json({ success: false, error: 'Không tìm thấy gia đình' }); return }
  res.json({
    success: true,
    data: {
      ai_enabled: !!fam.ai_enabled,
      ai_enabled_at: fam.ai_enabled_at,
      can_manage: req.familyRole === 'admin',
      available: aiGloballyEnabled(),
      features: publicAiFlags(),
    },
  })
})

router.put('/:fid/ai-settings', requireAuth, requireFamilyMember, requireFamilyRole('admin'), async (req: Request, res: Response): Promise<void> => {
  const v = (req.body as { ai_enabled?: unknown })?.ai_enabled
  if (typeof v !== 'boolean') { res.status(400).json({ success: false, error: 'ai_enabled phải là true hoặc false' }); return }
  await query('UPDATE families SET ai_enabled=?, ai_enabled_at=IF(?, NOW(), NULL) WHERE id=?', [v ? 1 : 0, v ? 1 : 0, req.params.fid])
  res.json({ success: true, data: { ai_enabled: v } })
})

export default router
