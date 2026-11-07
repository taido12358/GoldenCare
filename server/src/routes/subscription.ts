import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import type { ResultSetHeader } from 'mysql2'
import { query, queryOne, pool } from '../config/db'
import { PAYMENTS_ENABLED } from '../config/features'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { createPaymentLink, verifyWebhookData } from '../services/payosService'

// ── /v1/subscriptions ────────────────────────────────────────────────────────
export const subscriptionRouter = Router()

// Đồng bộ với web/src/config/constants.ts (PLANS) — 2 nơi này từng lệch nhau (web đổi giá ở
// commit "up goi" 2026-07-10 nhưng server không cập nhật theo, khiến giá hiển thị khác giá tính
// tiền thật). Đổi giá/dung lượng gói PHẢI sửa đồng thời cả 2 nơi.
// Export để services/subscriptionExpiry.ts tái sử dụng đúng dung lượng gói free khi downgrade.
export const PLAN_META: Record<string, { storage: number; price: number; name: string; maxMembers: number }> = {
  free:        { storage: 3   * 1024 ** 3, price: 0,       name: 'Miễn phí', maxMembers: 4  },
  basic:       { storage: 20  * 1024 ** 3, price: 129_000, name: 'BASIC',    maxMembers: 12 },
  premium:     { storage: 50  * 1024 ** 3, price: 179_000, name: 'PREMIUM',  maxMembers: 24 },
  family_plus: { storage: 100 * 1024 ** 3, price: 249_000, name: 'FAMILY+',  maxMembers: 48 },
}

// Giới hạn beta áp dụng khi PAYMENTS_ENABLED=false — mọi gia đình đều được hạn mức family_plus
// để không chặn tính năng cốt lõi trong thời gian chưa thu phí. Khi bật thanh toán trở lại,
// giới hạn thật của gói được khôi phục (gia đình vượt hạn mức chỉ bị chặn thêm, không bị xoá).
const BETA_LIMITS = PLAN_META.family_plus

// effectivePlanLimits: trả giới hạn thực tế của gia đình, tính đến chế độ beta.
// Dùng ở mọi nơi kiểm tra maxMembers/storage để không phải nhớ kiểm tra PAYMENTS_ENABLED riêng.
export function effectivePlanLimits(plan: string): { storage: number; maxMembers: number } {
  if (!PAYMENTS_ENABLED) return BETA_LIMITS
  return PLAN_META[plan] ?? PLAN_META.free
}

// GET /v1/subscriptions/plans
subscriptionRouter.get('/plans', requireAuth, (_req, res) => {
  const plans = Object.entries(PLAN_META).map(([id, m]) => ({
    id,
    name: m.name,
    storage_gb: m.storage / 1024 ** 3,
    price_vnd: m.price,
    max_members: PAYMENTS_ENABLED ? m.maxMembers : BETA_LIMITS.maxMembers,
  }))
  res.json({ success: true, data: { plans, payments_enabled: PAYMENTS_ENABLED } })
})

// POST /v1/subscriptions/checkout
// Bảo mật quan trọng (đã từng thiếu):
//  1. Người gọi phải là admin/member CỦA CHÍNH family_id được nâng cấp — không được nâng cấp gói
//     cho gia đình khác (trước đây bất kỳ user hợp lệ nào cũng gọi được cho family_id bất kỳ).
//  2. Ông bà (role='elder' trong gia đình đó) không bao giờ được thanh toán — chặn ở SERVER, không
//     chỉ ẩn UI (đúng rule bảo mật của dự án).
//  3. Ở chế độ PAYMENT_PROVIDER=mock (server), CHỈ cho phép chạy khi KHÔNG phải production — chặn
//     việc nâng cấp "miễn phí" xảy ra thật trên môi trường thật do quên đổi PAYMENT_PROVIDER.
// Trước đây route này không có rate limit lẫn chống ghi trùng — nếu client (web/app) gửi lại
// request do timeout mạng trong khi server đã xử lý xong request đầu, mỗi lần gửi lại tạo thêm
// 1 dòng transactions 'success' + reset lại expires_at, gây lệch sổ sách thanh toán thật.
// Thứ tự các gói — dùng để so sánh upgrade/downgrade/renewal khi tính expires_at
const PLAN_ORDER_LIST = ['free', 'basic', 'premium', 'family_plus']

// Tính expires_at mới sau khi thanh toán:
// - Upgrade/renewal (gói mới >= gói hiện tại): cộng 30 ngày vào expires_at hiện tại (nếu còn hạn) thay vì reset — người dùng không mất thời gian đã mua.
// - Downgrade (gói mới < gói hiện tại): reset về now + 30 ngày — 30 ngày mới, không cộng thời gian gói cũ.
async function calcExpiresAt(family_id: string, newPlan: string): Promise<Date> {
  const cur = await queryOne<{ plan: string; expires_at: Date | null }>(
    'SELECT plan, expires_at FROM subscriptions WHERE family_id=?', [family_id],
  )
  const isUpgradeOrRenewal = PLAN_ORDER_LIST.indexOf(newPlan) >= PLAN_ORDER_LIST.indexOf(cur?.plan ?? 'free')
  const curExpires = cur?.expires_at ? new Date(cur.expires_at) : null
  const base = isUpgradeOrRenewal && curExpires && curExpires > new Date() ? curExpires : new Date()
  return new Date(base.getTime() + 30 * 86400_000)
}

const checkoutLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  bodyKeyField: 'family_id',
  message: 'Bạn thao tác thanh toán quá nhanh. Vui lòng đợi ít phút rồi thử lại.',
})
const CHECKOUT_IDEMPOTENCY_WINDOW_SEC = 30

subscriptionRouter.post('/checkout', requireAuth, checkoutLimiter, async (req: Request, res: Response): Promise<void> => {
  const { family_id, plan, payment_method } = req.body as { family_id?: string; plan?: string; payment_method?: string }
  if (!family_id || !plan) { res.status(400).json({ success: false, error: 'family_id và plan là bắt buộc' }); return }

  const meta = PLAN_META[plan]
  if (!meta) { res.status(400).json({ success: false, error: 'Gói không hợp lệ' }); return }
  if (plan === 'free') { res.status(400).json({ success: false, error: 'Gói Miễn phí không cần thanh toán' }); return }

  const member = await queryOne<{ role: 'admin' | 'member' | 'elder' }>(
    'SELECT role FROM family_members WHERE family_id=? AND user_id=?', [family_id, req.user!.id]
  )
  if (!member) { res.status(403).json({ success: false, error: 'Bạn không thuộc gia đình này' }); return }
  if (member.role === 'elder') {
    res.status(403).json({ success: false, error: 'Chỉ con cháu mới có thể nâng cấp gói' }); return
  }

  // Chặn hạ cấp khi số thành viên vượt giới hạn gói mới
  const memberCountRow = await queryOne<{ n: number }>(
    'SELECT COUNT(*) n FROM family_members WHERE family_id=?', [family_id],
  )
  const memberCount = memberCountRow?.n ?? 0
  if (memberCount > meta.maxMembers) {
    const diff = memberCount - meta.maxMembers
    res.status(400).json({
      success: false,
      error: `Gia đình bạn có ${memberCount} thành viên, gói ${meta.name} chỉ cho phép ${meta.maxMembers}. Vui lòng xóa bớt ${diff} thành viên trước.`,
    })
    return
  }

  // Bản ra mắt miễn phí: thanh toán tắt (PAYMENTS_ENABLED, config/features.ts) — chặn TRƯỚC mọi xử lý.
  if (!PAYMENTS_ENABLED) {
    res.status(503).json({ success: false, error: 'Tính năng nâng cấp gói sẽ sớm ra mắt. Hiện tại bạn đang dùng miễn phí.' })
    return
  }

  // Cổng thanh toán dùng theo CẤU HÌNH SERVER (PAYMENT_PROVIDER), không theo `payment_method` client
  // gửi lên — trước đây so payment_method (vd 'momo', 'zalopay'... do PaymentPage web luôn gửi, xem
  // config/constants.ts PAYMENT_METHODS) trực tiếp với chuỗi cứng 'mock', nên bất kỳ lựa chọn nào ở
  // UI cũng luôn rơi vào nhánh "chưa hỗ trợ" (501) — checkout không thể hoàn tất qua UI thật ở BẤT
  // KỲ môi trường nào, kể cả dev/test dù PAYMENT_PROVIDER=mock. Phát hiện khi test nâng cấp gói thật
  // qua Claude in Chrome. payment_method vẫn lưu vào transactions để biết người dùng chọn cổng nào.
  const provider = process.env.PAYMENT_PROVIDER || 'mock'
  const method = payment_method || provider
  if (provider === 'mock' && process.env.NODE_ENV === 'production' && !process.env.MINIPC_ALLOW_MOCK) {
    res.status(503).json({ success: false, error: 'Thanh toán tạm thời không khả dụng. Vui lòng thử lại sau.' })
    return
  }
  // Chống ghi trùng: nếu đã có giao dịch 'success' gần đây cho gia đình + gói này → trả về tx cũ
  // (áp dụng cho cả mock và payos — webhook payos có thể khiến tx thành 'success' trước khi client
  // gửi request thứ hai do mạng chậm).
  const recentTx = await queryOne<{ id: string }>(
    `SELECT id FROM transactions
     WHERE family_id=? AND plan=? AND status='success' AND completed_at >= (NOW() - INTERVAL ? SECOND)
     ORDER BY completed_at DESC LIMIT 1`,
    [family_id, plan, CHECKOUT_IDEMPOTENCY_WINDOW_SEC],
  )
  if (recentTx) {
    res.json({ success: true, data: { transaction_id: recentTx.id, payment_url: 'mock', expires_in_seconds: 1800 } })
    return
  }

  // ── PayOS: tạo pending transaction → gọi PayOS API → trả checkoutUrl ────────
  if (provider === 'payos') {
    const orderCode = Date.now() * 1000 + Math.floor(Math.random() * 999)
    const txId      = uuid()
    await query(
      'INSERT INTO transactions (id, family_id, plan, amount_vnd, payment_method, status, gateway_tx_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [txId, family_id, plan, meta.price, 'payos', 'pending', String(orderCode)]
    )
    try {
      const returnUrl = process.env.PAYOS_RETURN_URL || 'https://goldenmemories.vn/subscription/result'
      const cancelUrl = process.env.PAYOS_CANCEL_URL || 'https://goldenmemories.vn/subscription/result?cancel=true'
      const link = await createPaymentLink({
        orderCode,
        amount: meta.price,
        description: `Nang cap ${meta.name}`.slice(0, 25),
        returnUrl,
        cancelUrl,
      })
      // payos: dữ liệu VietQR để web hiện mã QR ngay trên trang thay vì mở tab PayOS.
      res.json({
        success: true,
        data: {
          transaction_id: txId,
          payment_url: link.checkoutUrl,
          expires_in_seconds: 900,
          payos: {
            qr_code: link.qrCode,
            checkout_url: link.checkoutUrl,
            account_number: link.accountNumber,
            account_name: link.accountName,
            amount: link.amount,
            description: link.description,
          },
        },
      })
    } catch (err) {
      await query("UPDATE transactions SET status='failed' WHERE id=?", [txId])
      throw err
    }
    return
  }

  // ── Cổng khác chưa hỗ trợ ───────────────────────────────────────────────────
  if (provider !== 'mock') {
    res.status(501).json({ success: false, error: 'Cổng thanh toán này chưa được hỗ trợ' })
    return
  }

  // ── Mock: xác nhận thành công ngay (chỉ dev/test) ───────────────────────────
  const txId      = uuid()
  const expiresAt = await calcExpiresAt(family_id, plan)

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute(
      'INSERT INTO transactions (id, family_id, plan, amount_vnd, payment_method, status, completed_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
      [txId, family_id, plan, meta.price, method, 'success']
    )
    await conn.execute(
      'UPDATE subscriptions SET plan=?, storage_limit_bytes=?, expires_at=? WHERE family_id=?',
      [plan, meta.storage, expiresAt, family_id]
    )
    await conn.execute('UPDATE families SET subscription_plan=? WHERE id=?', [plan, family_id])
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }

  res.json({ success: true, data: { transaction_id: txId, payment_url: 'mock', expires_in_seconds: 1800 } })
})

// POST /v1/subscriptions/payos/webhook — PUBLIC (không cần auth, PayOS gọi trực tiếp)
subscriptionRouter.post('/payos/webhook', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = verifyWebhookData(req.body as object)
    const orderCode = String(data.orderCode)

    if (data.code === '00' || data.status === 'PAID') {
      const tx = await queryOne<{ id: string; family_id: string; plan: string }>(
        "SELECT id, family_id, plan FROM transactions WHERE gateway_tx_id=? AND status='pending'",
        [orderCode]
      )
      if (tx) {
        const m = PLAN_META[tx.plan]
        if (m) {
          const expiresAt = await calcExpiresAt(tx.family_id, tx.plan)
          const conn = await pool.getConnection()
          try {
            await conn.beginTransaction()
            // Điều kiện status='pending' + khoá hàng: webhook trùng (PayOS retry song song) chờ tới khi
            // request đầu commit rồi thấy 0 dòng → bỏ qua, không gia hạn thêm 30 ngày lần nữa.
            const [claim] = await conn.execute<ResultSetHeader>(
              "UPDATE transactions SET status='success', completed_at=NOW() WHERE id=? AND status='pending'", [tx.id])
            if (claim.affectedRows !== 1) {
              await conn.rollback()
              res.json({ error: 0 })
              return
            }
            await conn.execute(
              'UPDATE subscriptions SET plan=?, storage_limit_bytes=?, expires_at=? WHERE family_id=?',
              [tx.plan, m.storage, expiresAt, tx.family_id]
            )
            await conn.execute('UPDATE families SET subscription_plan=? WHERE id=?', [tx.plan, tx.family_id])
            await conn.commit()
          } catch (err) {
            await conn.rollback()
            throw err
          } finally {
            conn.release()
          }
        }
      }
    } else if (data.status === 'CANCELLED') {
      await query("UPDATE transactions SET status='failed' WHERE gateway_tx_id=? AND status='pending'", [orderCode])
    }

    res.json({ error: 0 })
  } catch (_e) {
    res.json({ error: -1, message: 'Invalid signature' })
  }
})

// ── /v1/families/:fid — subscription & transactions ──────────────────────────
export const familySubRouter = Router()

// Ông bà không bao giờ được xem thanh toán/dung lượng (rule bất biến #2, docs/project/overview.md) —
// route POST /subscriptions/checkout đã chặn elder THANH TOÁN ở server từ trước, nhưng 2 route GET
// dưới đây (xem gói/dung lượng, xem lịch sử giao dịch) trước đó không có bất kỳ kiểm tra vai trò nào,
// chỉ bị ẩn ở UI web (SettingsPage.tsx không render mục này cho elder) — 1 elder gọi thẳng API vẫn
// đọc được đầy đủ plan/storage/giá tiền/lịch sử giao dịch. Phát hiện khi test hồi quy invariant #2
// qua API thật sau hàng loạt thay đổi trong phiên. Chặn ở SERVER, đúng triết lý đã áp dụng cho checkout.
function blockElder(req: Request, res: Response): boolean {
  if (req.familyRole === 'elder') {
    res.status(403).json({ success: false, error: 'Chỉ con cháu mới xem được thông tin gói và thanh toán' })
    return true
  }
  return false
}

// GET /v1/families/:fid/subscription
familySubRouter.get('/:fid/subscription', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  if (blockElder(req, res)) return
  let sub = await queryOne<Record<string, unknown>>('SELECT * FROM subscriptions WHERE family_id=?', [req.params.fid])
  if (!sub) {
    const sid = uuid()
    await query("INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes) VALUES (?, ?, 'free', ?)", [sid, req.params.fid, PLAN_META.free.storage])
    sub = await queryOne('SELECT * FROM subscriptions WHERE id=?', [sid]) as Record<string, unknown>
  }
  // Luôn dùng storage_limit_bytes từ PLAN_META hiện tại thay vì giá trị lưu trong DB (có thể lỗi thời
  // khi plan được điều chỉnh sau khi gia đình đã đăng ký — DB lưu giá trị tại thời điểm thanh toán).
  const currentPlanMeta = PLAN_META[sub.plan as string] ?? PLAN_META.free
  const storage_limit_bytes = currentPlanMeta.storage
  const storagePercent = Math.round(((sub.storage_used_bytes as number ?? 0) / storage_limit_bytes) * 100)
  res.json({ success: true, data: { ...sub, storage_limit_bytes, storage_percent: storagePercent } })
})

// GET /v1/families/:fid/transactions
familySubRouter.get('/:fid/transactions', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  if (blockElder(req, res)) return
  const transactions = await query('SELECT * FROM transactions WHERE family_id=? ORDER BY created_at DESC', [req.params.fid])
  res.json({ success: true, data: { transactions } })
})

// GET /v1/families/:fid/transactions/:txid — trạng thái 1 giao dịch, web dùng để chờ thanh toán QR.
// Theo dõi theo giao dịch thay vì so plan hiện tại: gia hạn đúng gói đang dùng thì plan đã trùng
// sẵn, so plan sẽ báo "thành công" trước khi người dùng trả tiền.
familySubRouter.get('/:fid/transactions/:txid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  if (blockElder(req, res)) return
  const tx = await queryOne<{ id: string; plan: string; status: string }>(
    'SELECT id, plan, status FROM transactions WHERE id=? AND family_id=?', [req.params.txid, req.params.fid],
  )
  if (!tx) { res.status(404).json({ success: false, error: 'Không tìm thấy giao dịch' }); return }
  res.json({ success: true, data: { transaction: tx } })
})
