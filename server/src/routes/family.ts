import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { randomInt } from 'crypto'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { pool, query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember, requireFamilyRole } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { PLAN_META, effectivePlanLimits } from './subscription'
import { todayISO } from '../utils/dateUtils'
import { unlinkIfNoGroupAccess } from '../services/familyTree/claims'

const router = Router()

// CSPRNG (randomInt) thay vì Math.random() — nhất quán với cách sinh mã OTP (routes/auth.ts).
// Math.random() không phải nguồn ngẫu nhiên an toàn cho 1 giá trị dùng như secret (đoán được
// nếu biết trạng thái PRNG của V8), và cũ hơn còn có thể sinh RA CHUỖI NGẮN HƠN 6 KÝ TỰ trong
// vài trường hợp (toString(36) của số ngẫu nhiên không phải lúc nào cũng đủ 8 ký tự để cắt).
const INVITE_CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
function randomInviteCode(): string {
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += INVITE_CODE_CHARS[randomInt(0, INVITE_CODE_CHARS.length)]
  }
  return code
}

// Ông bà không bao giờ được xem thanh toán/dung lượng (rule bất biến #2) — trước đây chỉ ẩn ở UI
// web (Layout.tsx/SettingsPage.tsx không hiện mục gói/dung lượng cho elder), còn API vẫn trả đủ
// storage_used_bytes/storage_limit_bytes/subscription_plan cho MỌI vai trò, kể cả khi chính người
// gọi là elder (vd ngay lúc join gia đình). Phát hiện khi test hồi quy invariant #2 qua API thật.
// Ẩn ở tầng dữ liệu khi role=elder (không chặn hẳn request — elder vẫn cần tên/mã mời gia đình).
function hideStorageIfElder<T extends { storage_used_bytes?: unknown; storage_limit_bytes?: unknown; subscription_plan?: unknown }>(
  family: T, role: string | undefined,
): T {
  if (role !== 'elder') return family
  const { storage_used_bytes: _s, storage_limit_bytes: _l, subscription_plan: _p, ...rest } = family
  return rest as T
}

// POST /v1/families — tạo 1 gia đình nhỏ ĐỘC LẬP (chưa thuộc dòng họ nào có sẵn). ADR-0011: mọi
// `families` bắt buộc có `family_group_id` (NOT NULL từ migration 026) — route này tự tạo kèm 1
// `family_groups` mới 1-1 (giống cách backfill xử lý dữ liệu cũ), người tạo thành group_admon của
// group đó luôn — sau này có thể mời thêm nhánh khác vào cùng dòng họ qua
// POST /v1/family-groups/:gid/families. Muốn tạo nhánh MỚI trong 1 dòng họ ĐÃ CÓ thì dùng route đó
// trực tiếp, không qua đây.
router.post('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { name } = req.body as { name?: string }
  if (!name?.trim()) { res.status(400).json({ success: false, error: 'Tên gia đình là bắt buộc' }); return }

  const fid = uuid()
  const gid = uuid()
  // Sinh mã trực tiếp → retry khi INSERT báo ER_DUP_ENTRY (loại bỏ race window của pattern SELECT→INSERT).
  let groupInserted = false
  for (let i = 0; i < 10 && !groupInserted; i++) {
    try {
      await query('INSERT INTO family_groups (id, name, invite_code, subscription_owner_id) VALUES (?, ?, ?, ?)', [gid, name.trim(), randomInviteCode(), req.user!.id])
      groupInserted = true
    } catch (e: any) { if (e.code !== 'ER_DUP_ENTRY') throw e }
  }
  if (!groupInserted) throw new Error('Không thể tạo mã mời dòng họ duy nhất')

  let familyInserted = false
  for (let i = 0; i < 10 && !familyInserted; i++) {
    try {
      await query('INSERT INTO families (id, name, invite_code, created_by, family_group_id) VALUES (?, ?, ?, ?, ?)', [fid, name.trim(), randomInviteCode(), req.user!.id, gid])
      familyInserted = true
    } catch (e: any) { if (e.code !== 'ER_DUP_ENTRY') throw e }
  }
  if (!familyInserted) throw new Error('Không thể tạo mã mời gia đình duy nhất')
  await query('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [uuid(), fid, req.user!.id, 'admin'])
  await query('INSERT INTO group_members (id, group_id, user_id, role) VALUES (?, ?, ?, ?)', [uuid(), gid, req.user!.id, 'group_admin'])
  await query("INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes) VALUES (?, ?, 'free', ?)", [uuid(), fid, PLAN_META.free.storage])

  // GET / và GET /:id đều ẩn storage/subscription_plan khi người xem là elder (hideStorageIfElder,
  // rule bất biến #2) nhưng route này trả thẳng _getFamilyWithStorage() không qua hideStorageIfElder
  // — nếu người TẠO gia đình là Ông/Bà (chưa có ai mời nên tự tạo, xem usePostLogin.ts điều hướng
  // '/create-family' khi chưa thuộc gia đình nào, kể cả role=elder), response vẫn lộ đủ
  // storage_used_bytes/storage_limit_bytes/subscription_plan. Dùng users.role (không phải
  // family_members.role — người tạo luôn được gán 'admin' ở DB để gia đình có người quản lý mời/xoá
  // thành viên) làm tín hiệu ẩn, đúng tín hiệu account thật của người gọi.
  const creator = await queryOne<{ role: string }>('SELECT role FROM users WHERE id=?', [req.user!.id])
  const family = await _getFamilyWithStorage(fid)
  res.status(201).json({ success: true, data: { family: family ? hideStorageIfElder(family, creator?.role) : family } })
})

// Mỗi gói (PLAN_META.maxMembers) có quảng cáo "Tối đa N thành viên" ở UI (web/src/config/constants.ts
// PLANS[...].features) nhưng trước đây route join hoàn toàn không kiểm tra — 1 gia đình ở gói Basic
// (quảng cáo tối đa 3) vẫn nhận được số thành viên vô hạn qua mã mời, vô hiệu hoá hoàn toàn giá trị
// cốt lõi của việc phân biệt gói theo quy mô gia đình. Phát hiện khi test join 5 user liên tiếp vào
// 1 gia đình gói Basic qua API thật — cả 5 đều thành công (tổng 6 thành viên, vượt xa mức 3 quảng cáo).
/**
 * Kiểm tra hạn mức thành viên VÀ thêm thành viên trong MỘT giao dịch, khoá dòng `families` để hai yêu cầu cùng lúc
 * (bấm đúp, hai người quét/nhập mã cùng giây) không cùng thấy "còn chỗ" rồi cùng chèn — trước đây kiểm tra và chèn là
 * hai bước rời nhau nên gói Free/Basic vẫn có thể vượt hạn mức. `work` chạy trong giao dịch (dùng `conn.execute`).
 * Trả false (đã gửi 400) khi hết chỗ; ném lỗi nếu `work` lỗi (giao dịch tự hoàn tác).
 */
export async function addMemberWithinLimit(res: Response, familyId: string, work: (conn: PoolConnection) => Promise<void>): Promise<boolean> {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('SELECT id FROM families WHERE id=? FOR UPDATE', [familyId])
    const [subRows] = await conn.execute<RowDataPacket[]>('SELECT plan FROM subscriptions WHERE family_id=?', [familyId])
    const plan = (subRows[0]?.plan as string | undefined) ?? 'free'
    const limits = effectivePlanLimits(plan)
    const [cntRows] = await conn.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM family_members WHERE family_id=?', [familyId])
    const count = Number(cntRows[0]?.n ?? 0)
    if (count >= limits.maxMembers) {
      await conn.rollback()
      res.status(400).json({
        success: false,
        code: 'MEMBER_LIMIT',
        error: `Gói ${PLAN_META[plan]?.name ?? 'hiện tại'} chỉ cho tối đa ${limits.maxMembers} thành viên (gia đình đang có ${count}). Hãy nâng cấp gói để thêm.`,
      })
      return false
    }
    await work(conn)
    await conn.commit()
    return true
  } catch (err) {
    await conn.rollback().catch(() => undefined)
    throw err
  } finally {
    conn.release()
  }
}

// Mã mời là 1 secret 6 ký tự (36^6 ≈ 2.2 tỷ khả năng) nhưng trước đây route này KHÔNG có bất
// kỳ giới hạn tốc độ nào — 1 script có thể thử hàng loạt mã liên tục để dò trúng gia đình của
// người khác. Giới hạn rộng hơn OTP (20 so với 5-10/10min) vì đây là hành động người dùng thật
// làm không thường xuyên nhưng có thể gõ sai vài lần.
const joinFamilyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  message: 'Bạn đã thử mã mời quá nhiều lần. Vui lòng thử lại sau ít phút.',
})

// GET /v1/families/lookup?code=XXXXXX — xem trước tên gia đình/dòng họ trước khi tham gia (không join)
router.get('/lookup', requireAuth, joinFamilyLimiter, async (req: Request, res: Response): Promise<void> => {
  const code = String(req.query.code ?? '').trim().toUpperCase()
  if (!code || code.length !== 6) { res.status(400).json({ success: false, error: 'Mã phải gồm 6 ký tự' }); return }
  const family = await queryOne<{ name: string; member_count: number }>(
    'SELECT f.name, (SELECT COUNT(*) FROM family_members WHERE family_id=f.id) AS member_count FROM families f WHERE f.invite_code=? AND f.status IS NULL',
    [code],
  )
  if (family) { res.json({ success: true, data: { type: 'family', name: family.name, member_count: family.member_count } }); return }
  const group = await queryOne<{ name: string; member_count: number }>(
    'SELECT fg.name, (SELECT COUNT(*) FROM group_members WHERE group_id=fg.id) AS member_count FROM family_groups fg WHERE fg.invite_code=?',
    [code],
  )
  if (group) { res.json({ success: true, data: { type: 'group', name: group.name, member_count: group.member_count } }); return }
  res.status(404).json({ success: false, error: 'Mã mời không hợp lệ hoặc đã hết hạn' })
})

// POST /v1/families/join
router.post('/join', requireAuth, joinFamilyLimiter, async (req: Request, res: Response): Promise<void> => {
  const { invite_code } = req.body as { invite_code?: string }
  if (!invite_code) { res.status(400).json({ success: false, error: 'invite_code là bắt buộc' }); return }

  const family = await queryOne<{ id: string }>('SELECT id FROM families WHERE invite_code=?', [invite_code.toUpperCase()])
  if (!family) { res.status(404).json({ success: false, error: 'Mã mời không hợp lệ hoặc đã hết hạn' }); return }

  const existing = await queryOne('SELECT id FROM family_members WHERE family_id=? AND user_id=?', [family.id, req.user!.id])
  if (existing) { res.status(400).json({ success: false, error: 'Bạn đã là thành viên của nhóm này rồi' }); return }


  // Vai trò trong gia đình theo vai trò cá nhân (users.role) — đọc thẳng DB thay vì role trong JWT,
  // vì token hiện tại có thể được cấp TRƯỚC khi người dùng chọn "Tôi là Ông/Bà" ở CompleteProfile
  // (PUT /auth/profile không cấp lại token mới) nên req.user.role có thể đã cũ.
  const person = await queryOne<{ role: string }>('SELECT role FROM users WHERE id=?', [req.user!.id])
  const myRole = person?.role === 'elder' ? 'elder' : 'member'

  const seated = await addMemberWithinLimit(res, family.id, async conn => {
    await conn.execute('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [uuid(), family.id, req.user!.id, myRole])
  })
  if (!seated) return

  const full = await _getFamilyWithStorage(family.id)
  res.json({ success: true, data: { family: full ? hideStorageIfElder(full, myRole) : full, member_role: myRole } })
})

// GET /v1/families
// Fallback storage_limit_bytes trước đây hardcode 1GB ở đây nhưng 2GB ở _getFamilyWithStorage()
// bên dưới — 2 route trả 2 con số khác nhau cho CÙNG 1 gia đình (chưa có bản ghi subscriptions)
// tuỳ gọi qua danh sách hay chi tiết. Dùng chung PLAN_META.free.storage (gói Free thật = 2GB).
router.get('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const rows = await query<{ id: string; name: string; invite_code: string; created_by: string; subscription_plan: string; my_role: string; storage_used_bytes: number; storage_limit_bytes: number; family_group_id: string; group_role: string | null }>(
    `SELECT f.id, f.name, f.invite_code, f.created_by, f.subscription_plan, f.family_group_id,
            fm.role AS my_role,
            gm.role AS group_role,
            COALESCE(s.storage_used_bytes,0) AS storage_used_bytes,
            COALESCE(s.storage_limit_bytes,?) AS storage_limit_bytes
     FROM families f
     INNER JOIN family_members fm ON f.id = fm.family_id AND fm.user_id = ?
     LEFT JOIN  subscriptions   s  ON f.id = s.family_id
     LEFT JOIN  group_members   gm ON f.family_group_id = gm.group_id AND gm.user_id = fm.user_id`, [PLAN_META.free.storage, req.user!.id]
  )
  res.json({ success: true, data: { families: rows.map(r => hideStorageIfElder(r, r.my_role)) } })
})

// GET /v1/families/:id — chỉ thành viên của chính gia đình đó mới xem được.
router.get('/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const member = await queryOne<{ id: string; role: string }>('SELECT id, role FROM family_members WHERE family_id=? AND user_id=?', [req.params.id, req.user!.id])
  if (!member) { res.status(403).json({ success: false, error: 'Bạn không thuộc gia đình này' }); return }
  const family = await _getFamilyWithStorage(req.params.id)
  if (!family) { res.status(404).json({ success: false, error: 'Không tìm thấy gia đình' }); return }
  const familyWithGroupId = family as unknown as { family_group_id: string }
  const groupMember = await queryOne<{ role: string }>(
    'SELECT role FROM group_members WHERE group_id=? AND user_id=?', [familyWithGroupId.family_group_id, req.user!.id]
  )
  res.json({ success: true, data: { family: { ...hideStorageIfElder(family, member.role), group_role: groupMember?.role ?? null } } })
})

// GET /v1/families/:id/members — chỉ thành viên của chính gia đình đó mới xem được (tên/SĐT/avatar
// của toàn bộ thành viên là dữ liệu cá nhân, không được lộ cho người ngoài gia đình).
router.get('/:id/members', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const viewer = await queryOne<{ id: string; role: string }>('SELECT id, role FROM family_members WHERE family_id=? AND user_id=?', [req.params.id, req.user!.id])
  if (!viewer) { res.status(403).json({ success: false, error: 'Bạn không thuộc gia đình này' }); return }
  const rows = await query<{ user_id: string; share_health: number; last_active_at: string | null } & Record<string, unknown>>(
    `SELECT fm.id, fm.family_id, fm.user_id, fm.role, fm.joined_at, u.name, u.phone, u.avatar_url, u.is_managed,
            u.contact_phone, u.last_active_at, u.share_health
     FROM family_members fm
     INNER JOIN users u ON fm.user_id = u.id
     WHERE fm.family_id = ?`, [req.params.id]
  )
  // "Lần hoạt động cuối" là thông tin theo dõi ông bà dành cho con cháu (ADR-0010): ông bà xem danh sách thì không thấy của
  // ai khác; và người đã tắt chia sẻ sức khỏe (share_health=0) thì không ai khác thấy được.
  const members = rows.map(m => {
    const self = m.user_id === req.user!.id
    const canSeeActivity = self || (viewer.role !== 'elder' && !!m.share_health)
    return { ...m, share_health: !!m.share_health, last_active_at: canSeeActivity ? m.last_active_at : null }
  })
  res.json({ success: true, data: { members } })
})

// POST /v1/families/:fid/invite-code/regenerate — chỉ admin. Mã mời trước đây vĩnh viễn và không
// thể thu hồi (rủi ro bảo mật tích luỹ theo thời gian nếu mã bị lộ) — cho phép admin tạo mã mới,
// mã cũ ngay lập tức mất hiệu lực (không còn khớp bản ghi nào trong `families`).
router.post('/:fid/invite-code/regenerate', requireAuth, requireFamilyMember, requireFamilyRole('admin'), async (req: Request, res: Response): Promise<void> => {
  let inviteCode: string | undefined
  for (let i = 0; i < 10; i++) {
    const candidate = randomInviteCode()
    try {
      await query('UPDATE families SET invite_code=? WHERE id=?', [candidate, req.params.fid])
      inviteCode = candidate
      break
    } catch (e: any) { if (e.code !== 'ER_DUP_ENTRY') throw e }
  }
  if (!inviteCode) throw new Error('Không thể tạo mã mời duy nhất')
  res.json({ success: true, data: { invite_code: inviteCode } })
})

const VALID_MEMBER_ROLES = ['admin', 'member', 'elder']

// Trước đây admin duy nhất có thể tự hạ cấp hoặc bị xoá (kể cả tự xoá chính mình) mà không có bất
// kỳ cảnh báo/chặn nào — để lại gia đình KHÔNG CÒN ADMIN NÀO, vĩnh viễn không ai mời được thành
// viên mới, đổi vai trò, xoá thành viên, hay tạo lại mã mời (mọi route đó đều yêu cầu
// requireFamilyRole('admin')) trừ khi can thiệp thẳng vào DB. Phát hiện khi test biên qua API thật
// (tự hạ admin duy nhất xuống 'member' vẫn trả 200 bình thường).
async function isLastAdmin(familyId: string, memberId: string): Promise<boolean> {
  const target = await queryOne<{ role: string }>('SELECT role FROM family_members WHERE id=? AND family_id=?', [memberId, familyId])
  if (!target || target.role !== 'admin') return false
  const others = await queryOne<{ n: number }>(
    "SELECT COUNT(*) AS n FROM family_members WHERE family_id=? AND role='admin' AND id<>?", [familyId, memberId]
  )
  return (others?.n ?? 0) === 0
}

// PUT /v1/families/:fid/members/:mid — chỉ admin của CHÍNH gia đình đó mới đổi được vai trò.
router.put('/:fid/members/:mid', requireAuth, requireFamilyMember, requireFamilyRole('admin'), async (req: Request, res: Response): Promise<void> => {
  const { role } = req.body as { role?: string }
  if (!role || !VALID_MEMBER_ROLES.includes(role)) {
    res.status(400).json({ success: false, error: 'Vai trò không hợp lệ' }); return
  }
  if (role !== 'admin' && (await isLastAdmin(req.params.fid, req.params.mid))) {
    res.status(400).json({ success: false, error: 'Đây là quản trị viên duy nhất — hãy chỉ định người khác làm quản trị trước khi đổi vai trò này' }); return
  }
  const result = await query('UPDATE family_members SET role=? WHERE id=? AND family_id=?', [role, req.params.mid, req.params.fid]) as unknown as { affectedRows: number }
  if (!result.affectedRows) {
    res.status(404).json({ success: false, error: 'Không tìm thấy thành viên' }); return
  }
  res.json({ success: true, data: { message: 'Cập nhật vai trò thành công' } })
})

// DELETE /v1/families/:fid/members/me — tự rời gia đình.
// - Non-admin (member/elder): luôn được rời.
// - Admin mà còn thành viên khác: phải chỉ định admin mới trước.
// - Admin mà là người duy nhất: rời = xoá gia đình (family orphan tránh được bằng cách xoá luôn).
router.delete('/:fid/members/me', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const me = await queryOne<{ id: string; role: string }>(
    'SELECT id, role FROM family_members WHERE family_id=? AND user_id=?', [req.params.fid, req.user!.id])
  if (!me) { res.status(404).json({ success: false, error: 'Bạn không thuộc gia đình này' }); return }

  if (me.role === 'admin') {
    const otherMembers = await queryOne<{ n: number }>(
      'SELECT COUNT(*) AS n FROM family_members WHERE family_id=? AND id<>?', [req.params.fid, me.id])
    const hasOthers = (otherMembers?.n ?? 0) > 0
    if (hasOthers) {
      // Còn thành viên khác — kiểm tra xem có admin nào khác chưa
      const otherAdmins = await queryOne<{ n: number }>(
        "SELECT COUNT(*) AS n FROM family_members WHERE family_id=? AND role='admin' AND id<>?", [req.params.fid, me.id])
      if ((otherAdmins?.n ?? 0) === 0) {
        res.status(400).json({ success: false, error: 'Bạn là quản trị viên duy nhất — hãy chỉ định người khác làm quản trị trước khi rời gia đình' }); return
      }
    }
  }

  await query('DELETE FROM family_members WHERE id=?', [me.id])

  // F-014: nếu gia đình không còn thành viên nào → vô hiệu (archived) ngay
  // để không tồn tại gia đình "mồ côi" có invite_code còn dùng được
  const remaining = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM family_members WHERE family_id=?', [req.params.fid])
  if ((remaining?.n ?? 0) === 0) {
    await query("UPDATE families SET status='archived', invite_code=NULL WHERE id=?", [req.params.fid])
    // F-015: thu hồi group_members của gia đình này trong mọi dòng họ
    const fam = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
    if (fam?.family_group_id) {
      await query('DELETE FROM group_members WHERE group_id=? AND user_id=?', [fam.family_group_id, req.user!.id])
    }
  }

  await unlinkIfNoGroupAccess(req.user!.id, req.params.fid) // cây dòng họ: gỡ liên kết nút nếu không còn quyền vào dòng họ (giữ nút)
  res.json({ success: true, data: { message: 'Đã rời gia đình' } })
})

// DELETE /v1/families/:fid/members/:mid — chỉ admin của CHÍNH gia đình đó mới xoá được thành viên.
router.delete('/:fid/members/:mid', requireAuth, requireFamilyMember, requireFamilyRole('admin'), async (req: Request, res: Response): Promise<void> => {
  if (await isLastAdmin(req.params.fid, req.params.mid)) {
    res.status(400).json({ success: false, error: 'Đây là quản trị viên duy nhất — hãy chỉ định người khác làm quản trị trước khi xoá' }); return
  }
  // Ông bà do con cháu tạo hộ (ghép link/QR): thu hồi link chưa dùng + đăng xuất khỏi mọi máy khi bị xoá khỏi gia đình.
  const gone = await queryOne<{ user_id: string; is_managed: number }>(
    'SELECT fm.user_id, u.is_managed FROM family_members fm INNER JOIN users u ON u.id = fm.user_id WHERE fm.id=? AND fm.family_id=?',
    [req.params.mid, req.params.fid])
  await query('DELETE FROM family_members WHERE id=? AND family_id=?', [req.params.mid, req.params.fid])
  if (gone) {
    await unlinkIfNoGroupAccess(gone.user_id, req.params.fid) // cây dòng họ: gỡ liên kết nút (giữ nút)
    await query('DELETE FROM pairing_tokens WHERE family_id=? AND elder_user_id=?', [req.params.fid, gone.user_id])
    if (gone.is_managed) await query('DELETE FROM refresh_tokens WHERE user_id=?', [gone.user_id])
  }
  res.json({ success: true, data: { message: 'Đã xoá thành viên' } })
})

// GET /v1/families/:fid/engagement-insight — nhắc nhẹ admin gia đình "cháu nào lâu chưa
// gửi lời chúc/ghé thăm" (Giai đoạn D, mục 13 của docs/project/ui-ux-upgrade-plan.md).
// Chỉ admin xem được (không phải thông tin ai cũng cần thấy); chỉ tính con cháu
// (admin/member) — Ông bà không phải đối tượng "cần nhắc gửi lời chúc".
router.get('/:fid/engagement-insight', requireAuth, requireFamilyMember, requireFamilyRole('admin'), async (req: Request, res: Response): Promise<void> => {
  const INACTIVE_DAYS = 14
  const NO_GREETING_DAYS = 30

  const rows = await query<{
    user_id: string; name: string | null; avatar_url: string | null
    last_active_at: string | null; last_greeting_sent_at: string | null
  }>(
    `SELECT fm.user_id, u.name, u.avatar_url, u.last_active_at,
            (SELECT MAX(g.created_at) FROM greetings g WHERE g.sender_id = fm.user_id AND g.family_id = fm.family_id) AS last_greeting_sent_at
     FROM family_members fm
     INNER JOIN users u ON fm.user_id = u.id
     WHERE fm.family_id=? AND fm.role IN ('admin','member')`,
    [req.params.fid],
  )

  const daysSince = (ts: string | null): number | null =>
    ts ? Math.floor((Date.now() - new Date(ts).getTime()) / 86_400_000) : null

  const members = rows.map(r => {
    const daysSinceActive = daysSince(r.last_active_at)
    const daysSinceGreeting = daysSince(r.last_greeting_sent_at)
    const needsAttention = daysSinceActive === null || daysSinceActive > INACTIVE_DAYS
      || daysSinceGreeting === null || daysSinceGreeting > NO_GREETING_DAYS
    return {
      user_id: r.user_id,
      name: r.name,
      avatar_url: r.avatar_url,
      days_since_active: daysSinceActive,
      days_since_greeting: daysSinceGreeting,
      needs_attention: needsAttention,
    }
  }).sort((a, b) => Number(b.needs_attention) - Number(a.needs_attention))

  res.json({ success: true, data: { members } })
})

async function _getFamilyWithStorage(fid: string) {
  return queryOne(
    `SELECT f.*, COALESCE(s.storage_used_bytes,0) AS storage_used_bytes, COALESCE(s.storage_limit_bytes,?) AS storage_limit_bytes
     FROM families f LEFT JOIN subscriptions s ON f.id = s.family_id WHERE f.id=?`, [PLAN_META.free.storage, fid]
  )
}

// GET /v1/families/:fid/dashboard — Family Dashboard: tổng hợp trạng thái gia đình
// Trả về: trạng thái sức khỏe ông bà, thời gian hoạt động cuối, thuốc hôm nay, sự kiện 7 ngày tới
router.get('/:fid/dashboard', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const fid = req.params.fid
  const memberRow = await queryOne<{ role: string }>(
    'SELECT role FROM family_members WHERE family_id=? AND user_id=?',
    [fid, req.user!.id],
  )
  if (!memberRow) { res.status(403).json({ success: false, error: 'Không phải thành viên' }); return }

  // F-009: lấy TẤT CẢ ông bà thay vì LIMIT 1; F-007: kiểm tra share_health trước khi lộ sức khỏe
  const elders = await query<{ user_id: string; name: string; last_active_at: string | null; health_status: string | null; health_status_at: string | null; share_health: number }>(
    `SELECT fm.user_id, u.name, u.last_active_at,
            CASE WHEN u.share_health=1 THEN u.health_status ELSE NULL END AS health_status,
            CASE WHEN u.share_health=1 THEN u.health_status_at ELSE NULL END AS health_status_at,
            u.share_health
     FROM family_members fm LEFT JOIN users u ON fm.user_id=u.id
     WHERE fm.family_id=? AND fm.role='elder'`,
    [fid],
  )
  // elder (singular) cho backwards-compat với frontend hiện tại — lấy ông bà đầu tiên
  const elder = elders[0] ?? null

  // F-008: dùng todayISO() (múi giờ VN +07:00) thay vì toISOString() (UTC, lệch 7 giờ)
  let medicationToday: { total: number; taken: number; pending: number; missed: number } = { total: 0, taken: 0, pending: 0, missed: 0 }
  if (elder) {
    const today = todayISO()
    const medRows = await query<{ status: string; cnt: number }>(
      'SELECT status, COUNT(*) AS cnt FROM medication_logs WHERE user_id=? AND log_date=? GROUP BY status',
      [elder.user_id, today],
    )
    const sm = Object.fromEntries((medRows as Array<{ status: string; cnt: number }>).map(r => [r.status, Number(r.cnt)]))
    medicationToday = { total: Object.values(sm).reduce((a, b) => a + b, 0), taken: sm['taken'] ?? 0, pending: sm['pending'] ?? 0, missed: sm['missed'] ?? 0 }
  }

  // F-007: lọc sự kiện riêng tư (is_private=1) khỏi dashboard
  const upcomingEvent = await queryOne<{ title: string; solar_date: string; days_until: number }>(
    `SELECT title, DATE_FORMAT(solar_date,'%Y-%m-%d') AS solar_date, DATEDIFF(solar_date, CURDATE()) AS days_until
     FROM calendar_events WHERE family_id=? AND is_private=0 AND solar_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
     ORDER BY solar_date ASC LIMIT 1`,
    [fid],
  )

  res.json({
    success: true,
    data: {
      elder: elder
        ? { user_id: elder.user_id, name: elder.name, last_active_at: elder.last_active_at, health_status: elder.health_status as 'healthy'|'tired'|'call_me'|null, health_status_at: elder.health_status_at }
        : null,
      elders: elders.map(e => ({ user_id: e.user_id, name: e.name, last_active_at: e.last_active_at, health_status: e.health_status as 'healthy'|'tired'|'call_me'|null, health_status_at: e.health_status_at })),
      medication_today: medicationToday,
      upcoming_event: upcomingEvent ?? null,
    },
  })
})

export default router
