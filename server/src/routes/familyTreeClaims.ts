import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth, requireGroupAccess } from '../middleware/auth'
import { treeGate, loadTreeViewer, treeWriteLimit, withinLimit, canEditBranch, TreeViewer } from '../services/familyTree/access'
import { validatePersonInput, PersonColumns } from '../services/familyTree/persons'
import { getPerson, buildInsertPerson, connRunner, withGroupLock } from '../services/familyTree/store'
import { claimApprovers, hasGroupAccess, notifyInGroup } from '../services/familyTree/claims'
import { syncPersonEventsSafe } from '../services/familyTree/calendarSync'

/**
 * Liên kết người trên cây ↔ tài khoản (ADR-0016, TASK-042). Một tài khoản liên kết tối đa MỘT nút trong một dòng họ
 * (UNIQUE (family_group_id, user_id) ở migration 044). Mọi thao tác ghi chạy trong giao dịch có khoá dòng họ.
 */
const router = Router()
const guard = [treeGate, requireAuth, requireGroupAccess, loadTreeViewer, treeWriteLimit]

const MAX_PENDING_PER_USER = 3
const BOOTSTRAP_LIMIT = 500

interface Reply { code: number; body: Record<string, unknown>; after?: () => Promise<void> }
const fail = (code: number, error: string): Reply => ({ code, body: { success: false, error } })
const ok = (data: unknown, code = 200, after?: () => Promise<void>): Reply => ({ code, body: { success: true, data }, after })
async function send(res: Response, r: Reply): Promise<void> {
  res.status(r.code).json(r.body)
  if (r.after) { try { await r.after() } catch { /* thông báo là phụ */ } }
}
const isDup = (e: unknown): boolean => (e as { code?: string })?.code === 'ER_DUP_ENTRY'

async function linkedPersonOf(gid: string, userId: string): Promise<{ id: string; display_name: string } | null> {
  return queryOne<{ id: string; display_name: string }>('SELECT id, display_name FROM persons WHERE family_group_id=? AND user_id=?', [gid, userId])
}

// GET /:gid/me/person — nút của chính mình trên cây (nếu đã liên kết) + yêu cầu đang chờ
router.get('/:gid/me/person', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const linked = await linkedPersonOf(gid, v.userId)
  const pending = await query<{ person_id: string }>(
    `SELECT pc.person_id FROM person_claims pc INNER JOIN persons p ON p.id = pc.person_id
     WHERE p.family_group_id=? AND pc.user_id=? AND pc.status='pending'`, [gid, v.userId])
  res.json({ success: true, data: { person_id: linked?.id ?? null, display_name: linked?.display_name ?? null, pending_claims: pending.map(p => p.person_id) } })
})

// GET /:gid/claims?status=pending|all — yêu cầu mình duyệt được + yêu cầu của chính mình
router.get('/:gid/claims', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const onlyPending = req.query.status !== 'all'
  const rows = await query<{ id: string; person_id: string; user_id: string; status: string; message: string | null; created_at: unknown; decided_at: unknown; person_name: string; family_id: string | null; user_name: string | null }>(
    `SELECT pc.id, pc.person_id, pc.user_id, pc.status, pc.message, pc.created_at, pc.decided_at, p.display_name AS person_name, p.family_id, u.name AS user_name
     FROM person_claims pc INNER JOIN persons p ON p.id = pc.person_id LEFT JOIN users u ON u.id = pc.user_id
     WHERE p.family_group_id=?${onlyPending ? " AND pc.status='pending'" : ''} ORDER BY pc.created_at DESC LIMIT 200`, [gid])
  const claims = rows
    .map(r => ({ ...r, can_decide: canEditBranch(v, r.family_id), mine: r.user_id === v.userId }))
    .filter(r => r.can_decide || r.mine)
    .map(r => ({ id: r.id, person_id: r.person_id, person_name: r.person_name, user_id: r.can_decide ? r.user_id : undefined, user_name: r.can_decide ? r.user_name : undefined, status: r.status, message: r.message, created_at: r.created_at, decided_at: r.decided_at, can_decide: r.can_decide && r.status === 'pending', mine: r.mine }))
  res.json({ success: true, data: { claims } })
})

// POST /:gid/persons/:pid/claim {message?} — "đây là tôi"
router.post('/:gid/persons/:pid/claim', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const message = (req.body as { message?: unknown } | undefined)?.message
  if (message !== undefined && message !== null && (typeof message !== 'string' || message.length > 500)) { res.status(400).json({ success: false, error: 'Lời nhắn tối đa 500 ký tự' }); return }
  await send(res, await withGroupLock(gid, async conn => {
    const run = connRunner(conn)
    const [person] = await run<{ id: string; user_id: string | null; family_id: string | null; display_name: string }>(
      'SELECT id, user_id, family_id, display_name FROM persons WHERE id=? AND family_group_id=? AND deleted_at IS NULL', [req.params.pid, gid])
    if (!person) return fail(404, 'Không tìm thấy người này')
    if (person.user_id) return fail(409, person.user_id === v.userId ? 'Bạn đã được liên kết với người này' : 'Người này đã được liên kết với một tài khoản khác')
    const [mine] = await run<{ id: string }>('SELECT id FROM persons WHERE family_group_id=? AND user_id=?', [gid, v.userId])
    if (mine) return fail(409, 'Bạn đã được liên kết với một người trên cây của dòng họ này')
    const pend = await run<{ person_id: string }>(
      `SELECT pc.person_id FROM person_claims pc INNER JOIN persons p ON p.id = pc.person_id WHERE p.family_group_id=? AND pc.user_id=? AND pc.status='pending'`, [gid, v.userId])
    if (pend.some(p => p.person_id === person.id)) return fail(409, 'Bạn đã gửi yêu cầu nhận người này, đang chờ duyệt')
    if (pend.length >= MAX_PENDING_PER_USER) return fail(429, `Bạn đang có ${MAX_PENDING_PER_USER} yêu cầu chờ duyệt — hãy chờ quản trị xử lý trước`)
    const id = uuid()
    await conn.execute('INSERT INTO person_claims (id, person_id, user_id, message) VALUES (?, ?, ?, ?)', [id, person.id, v.userId, (message as string | null | undefined)?.trim() || null])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, person.id, v.userId, 'claim.create', JSON.stringify({ claim_id: id })])
    return ok({ id, person_id: person.id, status: 'pending' }, 201, async () => {
      const approvers = (await claimApprovers(gid, person.family_id)).filter(u => u !== v.userId)
      await notifyInGroup(approvers, gid, 'Có yêu cầu nhận người trên cây dòng họ', `Một thành viên xin nhận “${person.display_name}” là mình. Hãy xem và duyệt.`, { kind: 'tree_claim', claim_id: id, person_id: person.id, group_id: gid })
    })
  }))
})

type Decision = 'approve' | 'reject'
async function decide(req: Request, decision: Decision): Promise<Reply> {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  return withGroupLock(gid, async conn => {
    const run = connRunner(conn)
    const [claim] = await run<{ id: string; person_id: string; user_id: string; status: string; person_family_id: string | null; person_user_id: string | null; display_name: string; deleted_at: unknown }>(
      `SELECT pc.id, pc.person_id, pc.user_id, pc.status, p.family_id AS person_family_id, p.user_id AS person_user_id, p.display_name, p.deleted_at
       FROM person_claims pc INNER JOIN persons p ON p.id = pc.person_id WHERE pc.id=? AND p.family_group_id=? FOR UPDATE`, [req.params.cid, gid])
    if (!claim) return fail(404, 'Không tìm thấy yêu cầu này')
    if (!canEditBranch(v, claim.person_family_id)) return fail(403, 'Bạn không có quyền duyệt yêu cầu này')
    if (claim.status !== 'pending') return fail(409, 'Yêu cầu này đã được xử lý')
    const notifyClaimant = (approved: boolean) => async (): Promise<void> => {
      await notifyInGroup([claim.user_id], gid, approved ? 'Yêu cầu nhận người trên cây đã được duyệt' : 'Yêu cầu nhận người trên cây bị từ chối',
        approved ? `Bạn đã được liên kết với “${claim.display_name}” trên cây dòng họ.` : `Quản trị chưa đồng ý liên kết bạn với “${claim.display_name}”.`,
        { kind: 'tree_claim', claim_id: claim.id, person_id: claim.person_id, group_id: gid, approved })
    }
    if (decision === 'reject') {
      await conn.execute("UPDATE person_claims SET status='rejected', decided_by=?, decided_at=NOW() WHERE id=? AND status='pending'", [v.userId, claim.id])
      await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, claim.person_id, v.userId, 'claim.reject', JSON.stringify({ claim_id: claim.id })])
      return ok({ id: claim.id, status: 'rejected' }, 200, notifyClaimant(false))
    }
    // approve
    if (claim.deleted_at) return fail(409, 'Người này đã bị xoá khỏi cây')
    if (claim.person_user_id) return fail(409, 'Người này đã được liên kết với một tài khoản')
    const [already] = await run<{ id: string }>('SELECT id FROM persons WHERE family_group_id=? AND user_id=?', [gid, claim.user_id])
    if (already) return fail(409, 'Tài khoản này đã được liên kết với một người khác trên cây')
    if (!(await hasGroupAccess(claim.user_id, gid))) return fail(409, 'Người xin không còn thuộc dòng họ này')
    let linked: number
    try {
      const [h] = await conn.execute('UPDATE persons SET user_id=? WHERE id=? AND family_group_id=? AND user_id IS NULL AND deleted_at IS NULL', [claim.user_id, claim.person_id, gid])
      linked = (h as unknown as { affectedRows: number }).affectedRows
    } catch (e) { if (isDup(e)) return fail(409, 'Tài khoản này đã được liên kết với một người khác trên cây'); throw e }
    if (!linked) return fail(409, 'Người này vừa được liên kết với tài khoản khác')
    await conn.execute("UPDATE person_claims SET status='approved', decided_by=?, decided_at=NOW() WHERE id=?", [v.userId, claim.id])
    // Hai người xin cùng một nút → chỉ một được duyệt; một tài khoản xin nhiều nút → các yêu cầu còn lại tự đóng.
    await conn.execute("UPDATE person_claims SET status='rejected', decided_by=?, decided_at=NOW() WHERE status='pending' AND id<>? AND (person_id=? OR user_id=?)", [v.userId, claim.id, claim.person_id, claim.user_id])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, claim.person_id, v.userId, 'claim.approve', JSON.stringify({ claim_id: claim.id, linked_user_id: claim.user_id })])
    return ok({ id: claim.id, status: 'approved', person_id: claim.person_id }, 200, notifyClaimant(true))
  })
}
router.post('/:gid/claims/:cid/approve', ...guard, async (req: Request, res: Response): Promise<void> => { await send(res, await decide(req, 'approve')) })
router.post('/:gid/claims/:cid/reject', ...guard, async (req: Request, res: Response): Promise<void> => { await send(res, await decide(req, 'reject')) })

// PUT /:gid/persons/:pid/link-user {user_id} — quản trị liên kết trực tiếp
router.put('/:gid/persons/:pid/link-user', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const userId = (req.body as { user_id?: unknown } | undefined)?.user_id
  if (typeof userId !== 'string' || !userId) { res.status(400).json({ success: false, error: 'Thiếu user_id' }); return }
  await send(res, await withGroupLock(gid, async conn => {
    const run = connRunner(conn)
    const [person] = await run<{ id: string; user_id: string | null; family_id: string | null }>('SELECT id, user_id, family_id FROM persons WHERE id=? AND family_group_id=? AND deleted_at IS NULL', [req.params.pid, gid])
    if (!person) return fail(404, 'Không tìm thấy người này')
    if (!canEditBranch(v, person.family_id)) return fail(403, 'Bạn không có quyền liên kết người này')
    if (!(await hasGroupAccess(userId, gid))) return fail(400, 'Chỉ liên kết được với thành viên của dòng họ này')
    if (person.user_id === userId) return ok({ person_id: person.id, user_id: userId, linked: true })
    if (person.user_id) return fail(409, 'Người này đã liên kết với một tài khoản khác — hãy gỡ liên kết trước')
    const [other] = await run<{ id: string }>('SELECT id FROM persons WHERE family_group_id=? AND user_id=?', [gid, userId])
    if (other) return fail(409, 'Tài khoản này đã được liên kết với một người khác trên cây')
    try { await conn.execute('UPDATE persons SET user_id=? WHERE id=? AND user_id IS NULL', [userId, person.id]) } catch (e) { if (isDup(e)) return fail(409, 'Tài khoản này đã được liên kết với một người khác trên cây'); throw e }
    await conn.execute("UPDATE person_claims SET status='rejected', decided_by=?, decided_at=NOW() WHERE status='pending' AND (person_id=? OR user_id=?)", [v.userId, person.id, userId])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, person.id, v.userId, 'person.link', JSON.stringify({ linked_user_id: userId })])
    return ok({ person_id: person.id, user_id: userId, linked: true })
  }))
})

// DELETE /:gid/persons/:pid/link-user — gỡ liên kết (GIỮ nút trên cây)
router.delete('/:gid/persons/:pid/link-user', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  await send(res, await withGroupLock(gid, async conn => {
    const [person] = await connRunner(conn)<{ id: string; user_id: string | null; family_id: string | null }>('SELECT id, user_id, family_id FROM persons WHERE id=? AND family_group_id=? AND deleted_at IS NULL', [req.params.pid, gid])
    if (!person) return fail(404, 'Không tìm thấy người này')
    if (!canEditBranch(v, person.family_id)) return fail(403, 'Bạn không có quyền gỡ liên kết người này')
    if (!person.user_id) return fail(409, 'Người này chưa liên kết với tài khoản nào')
    await conn.execute('UPDATE persons SET user_id=NULL WHERE id=?', [person.id])
    await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, person.id, v.userId, 'person.unlink', JSON.stringify({ unlinked_user_id: person.user_id })])
    return ok({ person_id: person.id, linked: false })
  }))
})

// GET /:gid/persons/:pid/invite — mã/đường dẫn mời cho người CHƯA có tài khoản (dùng mã mời của nhánh)
router.get('/:gid/persons/:pid/invite', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  const person = await getPerson(gid, req.params.pid)
  if (!person) { res.status(404).json({ success: false, error: 'Không tìm thấy người này' }); return }
  if (!canEditBranch(v, person.family_id)) { res.status(403).json({ success: false, error: 'Bạn không có quyền mời cho người này' }); return }
  if (person.user_id) { res.status(409).json({ success: false, error: 'Người này đã có tài khoản' }); return }
  if (person.is_deceased) { res.status(409).json({ success: false, error: 'Không thể mời người đã mất' }); return }
  if (!person.family_id) { res.status(422).json({ success: false, error: 'Hãy gắn người này vào một nhánh (gia đình) trước khi mời' }); return }
  const fam = await queryOne<{ id: string; name: string; invite_code: string | null; status: string }>('SELECT id, name, invite_code, status FROM families WHERE id=? AND family_group_id=?', [person.family_id, gid])
  if (!fam || fam.status !== 'active' || !fam.invite_code) { res.status(409).json({ success: false, error: 'Nhánh này hiện không có mã mời' }); return }
  res.json({ success: true, data: { family_id: fam.id, family_name: fam.name, invite_code: fam.invite_code, join_path: `/join-family?code=${fam.invite_code}`, person_id: person.id, hint: 'Sau khi người này vào gia đình, hãy liên kết tài khoản với nút trên cây (PUT link-user) hoặc để họ tự nhận nút.' } })
})

// POST /:gid/persons/bootstrap — tạo nút từ thành viên chưa có nút (chỉ group_admin; chạy lại không tạo trùng)
router.post('/:gid/persons/bootstrap', ...guard, async (req: Request, res: Response): Promise<void> => {
  const gid = req.params.gid; const v = req.treeViewer as TreeViewer
  if (!v.isGroupAdmin) { res.status(403).json({ success: false, error: 'Chỉ quản trị dòng họ mới tạo cây từ danh sách thành viên' }); return }
  if (!withinLimit(`bootstrap:${v.userId}:${gid}`, 60 * 60_000, 5)) { res.status(429).json({ success: false, error: 'Bạn đã tạo cây từ danh sách thành viên nhiều lần. Vui lòng thử lại sau.' }); return }
  await send(res, await withGroupLock(gid, async conn => {
    const run = connRunner(conn)
    const members = await run<{ id: string; name: string; birth_date: string | null; gender: string | null; avatar_url: string | null; family_id: string | null }>(
      `SELECT u.id, u.name, DATE_FORMAT(u.birth_date,'%Y-%m-%d') AS birth_date, u.gender, u.avatar_url,
         (SELECT fm2.family_id FROM family_members fm2 INNER JOIN families f2 ON f2.id = fm2.family_id
           WHERE f2.family_group_id = ? AND fm2.user_id = u.id ORDER BY fm2.joined_at LIMIT 1) AS family_id
       FROM users u
       WHERE u.is_locked = 0 AND u.name IS NOT NULL AND u.name <> ''
         AND (u.id IN (SELECT fm.user_id FROM family_members fm INNER JOIN families f ON f.id = fm.family_id WHERE f.family_group_id = ?)
              OR u.id IN (SELECT gm.user_id FROM group_members gm WHERE gm.group_id = ?))
         AND NOT EXISTS (SELECT 1 FROM persons p WHERE p.family_group_id = ? AND p.user_id = u.id)
       ORDER BY u.created_at LIMIT ${BOOTSTRAP_LIMIT}`, [gid, gid, gid, gid])
    const created: Array<{ id: string; display_name: string; user_id: string }> = []
    for (const m of members) {
      const name = m.name.trim().replace(/\s+/g, ' ').slice(0, 160)
      const parts = name.split(' ')
      const body: Record<string, unknown> = { display_name: name, family_name: parts.length > 1 ? parts[0].slice(0, 60) : '', given_name: (parts.length > 1 ? parts.slice(1).join(' ') : name).slice(0, 100), gender: m.gender === 'male' || m.gender === 'female' ? m.gender : 'unknown', family_id: m.family_id }
      if (m.birth_date) body.birth_date = m.birth_date
      if (m.avatar_url) body.avatar_url = m.avatar_url // ảnh đã nằm sẵn trong hồ sơ tài khoản — không cần kiểm quyền tải lên
      let { errors, columns } = validatePersonInput(body, 'create')
      if (errors.length && m.birth_date) { delete body.birth_date; ({ errors, columns } = validatePersonInput(body, 'create')) } // ngày sinh trong hồ sơ không hợp lệ → bỏ qua ngày, vẫn tạo nút
      if (errors.length) continue
      const id = uuid()
      const ins = buildInsertPerson(id, gid, v.userId, columns as PersonColumns, { userId: m.id, ignore: true })
      const [h] = await conn.execute(ins.sql, ins.params as never)
      if ((h as unknown as { affectedRows: number }).affectedRows > 0) created.push({ id, display_name: name, user_id: m.id })
    }
    if (created.length) await conn.execute('INSERT INTO person_audit_log (family_group_id, person_id, actor_user_id, action, detail) VALUES (?, ?, ?, ?, ?)', [gid, null, v.userId, 'person.bootstrap', JSON.stringify({ created: created.length })])
    const [{ n }] = await run<{ n: number }>('SELECT COUNT(*) AS n FROM persons WHERE family_group_id=? AND user_id IS NOT NULL', [gid])
    return ok({ created: created.length, candidates: members.length, skipped: members.length - created.length, linked_total: Number(n), persons: created.map(c => ({ id: c.id, display_name: c.display_name })), limit_reached: members.length >= BOOTSTRAP_LIMIT }, created.length ? 201 : 200, async () => { for (const c of created) await syncPersonEventsSafe(gid, c.id, v.userId) })
  }))
})


export default router
