import { query, pool } from '../config/db'
import { PLAN_META } from '../routes/subscription'
import { createNotification } from '../utils/notify'

/**
 * Downgrade các gia đình đã hết hạn gói trả phí về Free — trước đây `expires_at` được ghi khi
 * checkout nhưng KHÔNG CÓ BẤT KỲ nơi nào đọc lại để hạ gói khi hết hạn, nên gói trả phí (dung
 * lượng + trạng thái) tồn tại vĩnh viễn dù `expires_at` đã qua từ lâu — vi phạm rule "hết hạn
 * downgrade Free ngay, không grace period" (docs/project/requirements.md). Không xoá ảnh cũ khi
 * downgrade (rule bất biến #3) — chỉ hạ storage_limit_bytes, ảnh cũ vẫn giữ nguyên trong DB.
 * Gọi định kỳ từ cron (server/src/index.ts). Trả về số gia đình vừa bị downgrade.
 */
export async function downgradeExpiredSubscriptions(): Promise<number> {
  const expired = await query<{ family_id: string }>(
    `SELECT family_id FROM subscriptions WHERE plan<>'free' AND expires_at IS NOT NULL AND expires_at < NOW()`,
  )
  if (expired.length === 0) return 0

  const freeStorage = PLAN_META.free.storage
  // families TRƯỚC subscriptions — điều kiện dựa vào s.plan<>'free' nên phải chạy khi subscriptions
  // chưa bị đổi. Dùng transaction để 2 UPDATE là atomic: nếu một trong hai fail, cả hai được rollback
  // tránh state không nhất quán (families downgrade nhưng subscriptions vẫn còn gói cũ hoặc ngược lại).
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute(
      `UPDATE families f INNER JOIN subscriptions s ON f.id=s.family_id
       SET f.subscription_plan='free'
       WHERE s.plan<>'free' AND s.expires_at IS NOT NULL AND s.expires_at < NOW()`,
    )
    await conn.execute(
      `UPDATE subscriptions SET plan='free', storage_limit_bytes=?, expires_at=NULL
       WHERE plan<>'free' AND expires_at IS NOT NULL AND expires_at < NOW()`,
      [freeStorage],
    )
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }

  // Chỉ báo admin (người quản lý gói) — Ông bà không bao giờ được thấy thông báo thanh toán/dung
  // lượng (rule bất biến #2), và 'member' thường không phải người trả phí/gia hạn. Lọc thêm
  // u.role<>'elder': người tạo gia đình luôn được gán family_members.role='admin' (xem family.ts
  // POST /) kể cả khi chính họ là Ông/Bà tự tạo gia đình lúc chưa có ai mời — nếu chỉ lọc theo
  // family_members.role='admin' thì elder đó vẫn lọt vào danh sách nhận thông báo hết hạn gói.
  for (const { family_id } of expired) {
    const admins = await query<{ user_id: string }>(
      `SELECT fm.user_id FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
       WHERE fm.family_id=? AND fm.role='admin' AND u.role<>'elder'`, [family_id],
    )
    for (const a of admins) {
      await createNotification({
        userId: a.user_id,
        familyId: family_id,
        type: 'subscription_expired',
        title: 'Gói đăng ký đã hết hạn',
        body: 'Gia đình bạn đã được chuyển về gói Free. Ảnh cũ vẫn được giữ nguyên, chỉ tạm khoá tải ảnh mới nếu vượt dung lượng.',
      })
    }
  }

  return expired.length
}
