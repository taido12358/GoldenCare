import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { getOccurrences } from './calendar'

// Router gắn vào /v1/families — "Năm nhìn lại" (Giai đoạn D, mục 13 của
// docs/project/ui-ux-upgrade-plan.md): tổng hợp 1 năm hoạt động của gia đình
// (số kỷ niệm/ảnh/lời chúc, người đóng góp nhiều nhất, vài kỷ niệm nổi bật).
const router = Router()

router.get('/:fid/year-in-review', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const year = parseInt(String(req.query.year || new Date().getFullYear()), 10)
  if (!Number.isInteger(year) || year < 2000 || year > 2200) {
    res.status(400).json({ success: false, error: 'year không hợp lệ' }); return
  }
  const fid = req.params.fid

  const [memoryCountRow, photoCountRow, greetingCountRow, topContributor, highlights] = await Promise.all([
    queryOne<{ total: number }>(
      'SELECT COUNT(*) AS total FROM memories WHERE family_id=? AND YEAR(event_date)=?', [fid, year],
    ),
    queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM photos p INNER JOIN memories m ON p.memory_id=m.id
       WHERE m.family_id=? AND YEAR(m.event_date)=?`, [fid, year],
    ),
    queryOne<{ total: number }>(
      'SELECT COUNT(*) AS total FROM greetings WHERE family_id=? AND YEAR(created_at)=?', [fid, year],
    ),
    queryOne<{ id: string; name: string | null; avatar_url: string | null; memory_count: number }>(
      `SELECT u.id, u.name, u.avatar_url, COUNT(*) AS memory_count
       FROM memories m INNER JOIN users u ON m.created_by = u.id
       WHERE m.family_id=? AND YEAR(m.event_date)=?
       GROUP BY u.id ORDER BY memory_count DESC LIMIT 1`, [fid, year],
    ),
    query<Record<string, unknown>>(
      `SELECT m.id, m.title, DATE_FORMAT(m.event_date,'%Y-%m-%d') AS event_date, m.cover_photo_url,
              (SELECT COUNT(*) FROM photos WHERE memory_id = m.id) AS photo_count
       FROM memories m
       WHERE m.family_id=? AND YEAR(m.event_date)=?
       ORDER BY photo_count DESC, m.event_date DESC
       LIMIT 6`, [fid, year],
    ),
  ])

  // Sự kiện gia đình đã "diễn ra" trong năm — tái dùng getOccurrences() đã lọc riêng tư sẵn,
  // đếm số lần xảy ra (không tính ngày lễ chung, chỉ tính sự kiện gia đình tự tạo).
  const occurrences = await getOccurrences(fid, req.user!.id, `${year}-01-01`, `${year}-12-31`, false)

  res.json({
    success: true,
    data: {
      year,
      total_memories: memoryCountRow?.total ?? 0,
      total_photos: photoCountRow?.total ?? 0,
      total_greetings: greetingCountRow?.total ?? 0,
      total_family_events: occurrences.length,
      top_contributor: topContributor && topContributor.memory_count > 0 ? topContributor : null,
      highlights,
    },
  })
})

export default router
