import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { randomInt } from 'crypto'
import { query, queryOne } from '../config/db'
import { PLAN_META } from './subscription'
import { requireAuth, requireGroupAccess, requireGroupRole } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { buildTodaySummary } from '../services/todaySummary'
import { todayISO } from '../utils/dateUtils'

const router = Router()

// Cùng bộ ký tự/độ dài với mã mời gia đình nhỏ (family.ts randomInviteCode) — CSPRNG (randomInt),
// không dùng Math.random() (không phải nguồn ngẫu nhiên an toàn cho 1 giá trị dùng như secret).
const INVITE_CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
function randomGroupInviteCode(): string {
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += INVITE_CODE_CHARS[randomInt(0, INVITE_CODE_CHARS.length)]
  }
  return code
}

// Rule bất biến #2 (Ông bà không bao giờ thấy thanh toán/dung lượng) — cùng lớp bug đã từng vá ở
// family.ts (hideStorageIfElder): route này trước đây trả thẳng SELECT * FROM family_groups, lộ đủ
// subscription_plan/storage_quota_bytes/subscription_owner_id cho MỌI vai trò kể cả elder. Web/mobile
// có tự ẩn ở tầng UI (FamilyGroupPage.tsx/FamilyGroupScreen.tsx) nhưng đó chỉ là lớp phòng thủ thứ 2 —
// API vẫn phải tự ẩn ở tầng dữ liệu, phát hiện khi test tay qua API thật (không chỉ tin UI đã ẩn).
// Dùng users.role (tín hiệu account thật của người gọi, giống hideStorageIfElder ở family.ts) chứ
// không phải group_role — 1 người có thể là group_elder chỉ ở PHẠM VI dòng họ đó, nhưng bản chất vẫn
// là elder thật nếu users.role='elder'.
function hideGroupBillingIfElder<T extends { subscription_plan?: unknown; storage_quota_bytes?: unknown; subscription_owner_id?: unknown }>(
  group: T, isElder: boolean,
): T {
  if (!isElder) return group
  const { subscription_plan: _p, storage_quota_bytes: _s, subscription_owner_id: _o, ...rest } = group
  return rest as T
}

async function _isElder(userId: string): Promise<boolean> {
  const row = await queryOne<{ role: string }>('SELECT role FROM users WHERE id=?', [userId])
  return row?.role === 'elder'
}

// POST /v1/family-groups — tạo 1 dòng họ mới. Người tạo trở thành group_admin (trưởng họ).
// Không tự tạo gia đình nhỏ nào — dòng họ có thể chưa có nhánh nào cho tới khi gọi
// POST /:gid/families (hoặc gộp các gia đình nhỏ đã tồn tại sau này, chưa hỗ trợ ở bản này).
router.post('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { name } = req.body as { name?: string }
  if (!name?.trim()) { res.status(400).json({ success: false, error: 'Tên dòng họ là bắt buộc' }); return }

  const gid = uuid()
  let groupInserted = false
  for (let i = 0; i < 10 && !groupInserted; i++) {
    try {
      await query(
        'INSERT INTO family_groups (id, name, invite_code, subscription_owner_id) VALUES (?, ?, ?, ?)',
        [gid, name.trim(), randomGroupInviteCode(), req.user!.id],
      )
      groupInserted = true
    } catch (e: any) { if (e.code !== 'ER_DUP_ENTRY') throw e }
  }
  if (!groupInserted) throw new Error('Không thể tạo mã mời dòng họ duy nhất')
  await query(
    'INSERT INTO group_members (id, group_id, user_id, role) VALUES (?, ?, ?, ?)',
    [uuid(), gid, req.user!.id, 'group_admin'],
  )

  const group = await queryOne('SELECT * FROM family_groups WHERE id=?', [gid])
  const isElder = await _isElder(req.user!.id)
  res.status(201).json({ success: true, data: { group_role: 'group_admin', family_group: group ? hideGroupBillingIfElder(group, isElder) : group } })
})

// Ẩn storage/plan cho elder — quy tắc bất biến #2, nhất quán với family.ts hideStorageIfElder.
function hideFamilyStorageIfElder<T extends { storage_used_bytes?: unknown; storage_limit_bytes?: unknown; subscription_plan?: unknown }>(
  family: T, isElder: boolean,
): T {
  if (!isElder) return family
  const { storage_used_bytes: _u, storage_limit_bytes: _l, subscription_plan: _p, ...rest } = family
  return rest as T
}

const joinGroupLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  bodyKeyField: 'invite_code',
  message: 'Bạn đã thử mã mời quá nhiều lần. Vui lòng thử lại sau ít phút.',
})

// POST /v1/family-groups/join — tham gia dòng họ bằng mã mời dòng họ.
// Tạo gia đình mới cho người dùng trong dòng họ đó; người dùng trở thành admin của gia đình mới
// và group_member của dòng họ. Phân biệt với POST /v1/families/join (tham gia nhánh cụ thể).
router.post('/join', requireAuth, joinGroupLimiter, async (req: Request, res: Response): Promise<void> => {
  const { invite_code } = req.body as { invite_code?: string }
  if (!invite_code) { res.status(400).json({ success: false, error: 'invite_code là bắt buộc' }); return }

  const group = await queryOne<{ id: string; name: string }>('SELECT id, name FROM family_groups WHERE invite_code=?', [invite_code.toUpperCase()])
  if (!group) { res.status(404).json({ success: false, error: 'Mã mời không hợp lệ hoặc đã hết hạn' }); return }

  const existing = await queryOne('SELECT id FROM group_members WHERE group_id=? AND user_id=?', [group.id, req.user!.id])
  if (existing) { res.status(400).json({ success: false, error: 'Bạn đã là thành viên của dòng họ này rồi' }); return }

  const person = await queryOne<{ role: string; name: string | null }>('SELECT role, name FROM users WHERE id=?', [req.user!.id])
  const familyName = person?.name?.trim() || 'Gia đình của tôi'
  const isElder = person?.role === 'elder'

  const fid = uuid()
  let familyInserted = false
  for (let i = 0; i < 10 && !familyInserted; i++) {
    try {
      await query(
        'INSERT INTO families (id, name, invite_code, created_by, family_group_id) VALUES (?, ?, ?, ?, ?)',
        [fid, familyName, randomGroupInviteCode(), req.user!.id, group.id],
      )
      familyInserted = true
    } catch (e: any) { if (e.code !== 'ER_DUP_ENTRY') throw e }
  }
  if (!familyInserted) { res.status(500).json({ success: false, error: 'Không thể tạo mã mời duy nhất' }); return }

  await query("INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes) VALUES (?, ?, 'free', ?)", [uuid(), fid, PLAN_META.free.storage])
  await query('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [uuid(), fid, req.user!.id, 'admin'])
  await query('INSERT INTO group_members (id, group_id, user_id, role) VALUES (?, ?, ?, ?)', [uuid(), group.id, req.user!.id, 'group_member'])

  const family = await queryOne<Record<string, unknown>>(
    `SELECT f.*, COALESCE(s.storage_used_bytes,0) AS storage_used_bytes, COALESCE(s.storage_limit_bytes,?) AS storage_limit_bytes
     FROM families f LEFT JOIN subscriptions s ON f.id = s.family_id WHERE f.id=?`,
    [PLAN_META.free.storage, fid],
  )
  res.status(201).json({ success: true, data: { family: family ? hideFamilyStorageIfElder(family, isElder) : family, member_role: 'admin' } })
})

// GET /v1/family-groups/:gid — thông tin dòng họ + tóm tắt (số nhánh, số thành viên). Danh sách đầy
// đủ các nhánh (có phân trang/search) ở GET /:gid/families bên dưới — dòng họ lớn không load hết ở đây.
router.get('/:gid', requireAuth, requireGroupAccess, async (req: Request, res: Response): Promise<void> => {
  const group = await queryOne('SELECT * FROM family_groups WHERE id=?', [req.params.gid])
  if (!group) { res.status(404).json({ success: false, error: 'Không tìm thấy dòng họ' }); return }

  const counts = await queryOne<{ family_count: number; member_count: number }>(
    `SELECT COUNT(DISTINCT f.id) AS family_count, COUNT(DISTINCT fm.user_id) AS member_count
     FROM families f LEFT JOIN family_members fm ON fm.family_id = f.id
     WHERE f.family_group_id=? AND f.status='active'`,
    [req.params.gid],
  )
  const isElder = await _isElder(req.user!.id)

  res.json({
    success: true,
    data: {
      family_group: hideGroupBillingIfElder(group, isElder),
      group_role: req.groupRole,
      family_count: counts?.family_count ?? 0,
      member_count: counts?.member_count ?? 0,
    },
  })
})

// GET /v1/family-groups/:gid/families?page=&limit=&search= — liệt kê các gia đình nhỏ trong dòng
// họ. BẮT BUỘC phân trang (ADR-0011: dòng họ lớn có thể vài trăm người) — không load hết 1 lần.
router.get('/:gid/families', requireAuth, requireGroupAccess, async (req: Request, res: Response): Promise<void> => {
  // Cùng cách chặn biên page/limit như memory.ts (GET /:fid/memories) — page cực lớn nội suy thẳng
  // vào LIMIT/OFFSET có thể in ra dạng khoa học (vd "1e+26") và làm câu SQL sai cú pháp.
  const pageNum  = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  ?? '1'),  10) || 1))
  const limitNum = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? '20'), 10) || 20))
  const offset   = (pageNum - 1) * limitNum
  const { search } = req.query as { search?: string }

  const params: unknown[] = [req.params.gid]
  let where = "WHERE f.family_group_id=? AND f.status='active'"
  if (search?.trim()) {
    where += ' AND f.name LIKE ?'
    params.push(`%${search.trim()}%`)
  }

  // Số liệu mỗi nhánh (ADR-0013) — correlated subquery đơn giản, không thêm bảng thống kê riêng vì
  // quy mô dòng họ trong đồ án nhỏ (tối đa vài chục nhánh).
  // invite_code chỉ trả về cho group_admin hoặc admin của chính nhánh đó —
  // mã mời là secret 6 ký tự, không nên lộ ra cho thành viên nhánh khác (F-003).
  const isGroupAdmin = req.groupRole === 'group_admin'
  const families = await query(
    `SELECT f.id, f.name,
            CASE WHEN ? OR EXISTS(
              SELECT 1 FROM family_members fm2
              WHERE fm2.family_id=f.id AND fm2.user_id=? AND fm2.role='admin'
            ) THEN f.invite_code ELSE NULL END AS invite_code,
            f.created_by, f.created_at,
            (SELECT COUNT(*) FROM family_members WHERE family_id=f.id AND status='active') AS member_count,
            (SELECT COUNT(*) FROM family_members WHERE family_id=f.id AND status='active' AND role='elder') AS elder_count,
            (SELECT COUNT(*) FROM memories WHERE family_id=f.id) AS memory_count,
            (SELECT COUNT(*) FROM calendar_events WHERE family_id=f.id) AS event_count
     FROM families f
     ${where}
     ORDER BY f.created_at ASC
     LIMIT ${limitNum} OFFSET ${offset}`,
    [isGroupAdmin, req.user!.id, ...params],
  )
  const countRows = await query<{ total: number }>(`SELECT COUNT(*) AS total FROM families f ${where}`, params)
  const total = countRows[0]?.total ?? 0

  res.json({ success: true, data: { families, pagination: { page: pageNum, limit: limitNum, total } } })
})

// GET /v1/family-groups/:gid/stats — thống kê so sánh các nhánh trong dòng họ (ADR-0013). Chỉ
// group_admin (Trưởng họ) xem — cùng gate `requireGroupRole('group_admin')` đã dùng ở
// POST /:gid/families. KHÔNG phân trang (khác GET /:gid/families) vì trang thống kê cần xem hết để
// so sánh — cap LIMIT 200 làm giới hạn an toàn, dư sức cho quy mô đồ án.
router.get('/:gid/stats', requireAuth, requireGroupAccess, requireGroupRole('group_admin'), async (req: Request, res: Response): Promise<void> => {
  const branches = await query(
    `SELECT f.id, f.name,
            (SELECT COUNT(*) FROM family_members WHERE family_id=f.id AND status='active') AS member_count,
            (SELECT COUNT(*) FROM family_members WHERE family_id=f.id AND status='active' AND role='elder') AS elder_count,
            (SELECT COUNT(*) FROM memories WHERE family_id=f.id) AS memory_count,
            (SELECT COUNT(*) FROM calendar_events WHERE family_id=f.id) AS event_count
     FROM families f
     WHERE f.family_group_id=? AND f.status='active'
     ORDER BY f.created_at ASC
     LIMIT 200`,
    [req.params.gid],
  )

  const totals = await queryOne<{ family_count: number; member_count: number; elder_count: number; memory_count: number; event_count: number }>(
    `SELECT COUNT(DISTINCT f.id) AS family_count,
            COUNT(DISTINCT CASE WHEN fm.status='active' THEN fm.user_id END) AS member_count,
            COUNT(DISTINCT CASE WHEN fm.status='active' AND fm.role='elder' THEN fm.user_id END) AS elder_count,
            (SELECT COUNT(*) FROM memories m INNER JOIN families ff ON m.family_id=ff.id WHERE ff.family_group_id=? AND ff.status='active') AS memory_count,
            (SELECT COUNT(*) FROM calendar_events e INNER JOIN families ff ON e.family_id=ff.id WHERE ff.family_group_id=? AND ff.status='active') AS event_count
     FROM families f LEFT JOIN family_members fm ON fm.family_id=f.id
     WHERE f.family_group_id=? AND f.status='active'`,
    [req.params.gid, req.params.gid, req.params.gid],
  )

  res.json({
    success: true,
    data: {
      totals: {
        family_count: totals?.family_count ?? 0,
        member_count: totals?.member_count ?? 0,
        elder_count: totals?.elder_count ?? 0,
        memory_count: totals?.memory_count ?? 0,
        event_count: totals?.event_count ?? 0,
      },
      branches,
    },
  })
})

// POST /v1/family-groups/:gid/families — tạo 1 gia đình nhỏ (nhánh) mới trong dòng họ. Chỉ
// group_admin (trưởng họ) — con cháu muốn lập gia đình riêng nhưng chưa có dòng họ thì vẫn dùng
// POST /v1/families như cũ (route đó tự tạo 1 dòng họ 1-1 mới cho họ, xem family.ts).
router.post('/:gid/families', requireAuth, requireGroupAccess, requireGroupRole('group_admin'), async (req: Request, res: Response): Promise<void> => {
  const { name } = req.body as { name?: string }
  if (!name?.trim()) { res.status(400).json({ success: false, error: 'Tên gia đình là bắt buộc' }); return }

  const group = await queryOne<{ id: string }>('SELECT id FROM family_groups WHERE id=?', [req.params.gid])
  if (!group) { res.status(404).json({ success: false, error: 'Không tìm thấy dòng họ' }); return }

  const fid = uuid()
  let familyInserted = false
  for (let i = 0; i < 10 && !familyInserted; i++) {
    try {
      await query(
        'INSERT INTO families (id, name, invite_code, created_by, family_group_id) VALUES (?, ?, ?, ?, ?)',
        [fid, name.trim(), randomGroupInviteCode(), req.user!.id, req.params.gid],
      )
      familyInserted = true
    } catch (e: any) { if (e.code !== 'ER_DUP_ENTRY') throw e }
  }
  if (!familyInserted) throw new Error('Không thể tạo mã mời gia đình duy nhất')
  await query('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [uuid(), fid, req.user!.id, 'admin'])
  await query("INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes) VALUES (?, ?, 'free', ?)", [uuid(), fid, PLAN_META.free.storage])

  const family = await queryOne<{ subscription_plan?: unknown }>('SELECT * FROM families WHERE id=?', [fid])
  // Cùng rule bất biến #2 — families.subscription_plan không hiện với elder (dù hiếm khi 1 elder là
  // group_admin, vẫn phải đúng: không suy diễn "group_admin thì chắc không phải elder").
  const isElder = await _isElder(req.user!.id)
  const { subscription_plan: _sp, ...familySafe } = family ?? {}
  res.status(201).json({ success: true, data: { family: family ? (isElder ? familySafe : family) : family } })
})

const YMD_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

// GET /v1/family-groups/:gid/elders/today?date=YYYY-MM-DD — "Ông bà cả họ hôm nay thế nào" (ADR-0012,
// TASK-018). Gom TẤT CẢ ông bà trong dòng họ (kể cả nhánh của chính người gọi, không chỉ nhánh khác —
// 1 màn duy nhất, không bắt người dùng xem 2 chỗ). Ông bà nhánh khác chỉ xuất hiện nếu ĐÃ CHỦ ĐỘNG
// bật health_share_scope='group' (mặc định 'family' — không tự động mở rộng). Gate bằng
// requireGroupAccess (đúng ngữ nghĩa "thành viên bất kỳ nhánh nào trong dòng họ").
router.get('/:gid/elders/today', requireAuth, requireGroupAccess, async (req: Request, res: Response): Promise<void> => {
  const rawDate = req.query.date
  if (rawDate !== undefined && (typeof rawDate !== 'string' || !YMD_RE.test(rawDate))) {
    res.status(400).json({ success: false, error: 'date không hợp lệ — dùng định dạng YYYY-MM-DD' }); return
  }
  const date = typeof rawDate === 'string' ? rawDate : todayISO()

  const elders = await query<{ family_id: string; elder_id: string; elder_name: string | null; family_name: string }>(
    `SELECT fm.family_id, fm.user_id AS elder_id, u.name AS elder_name, f.name AS family_name
     FROM family_members fm
     INNER JOIN families f ON f.id = fm.family_id
     INNER JOIN users u ON u.id = fm.user_id
     LEFT JOIN family_members viewer_fm ON viewer_fm.family_id = fm.family_id AND viewer_fm.user_id = ? AND viewer_fm.status='active'
     WHERE f.family_group_id=? AND f.status='active' AND fm.role='elder' AND fm.status='active'
       AND u.share_health=1
       AND (viewer_fm.user_id IS NOT NULL OR u.health_share_scope='group')`,
    [req.user!.id, req.params.gid],
  )

  const results = await Promise.all(elders.map(async e => ({
    family_id: e.family_id,
    family_name: e.family_name,
    ...(await buildTodaySummary(e.family_id, e.elder_id, date, req.user!.id, { id: e.elder_id, name: e.elder_name, role: 'elder' })),
  })))

  res.json({ success: true, data: { date, elders: results } })
})

export default router
