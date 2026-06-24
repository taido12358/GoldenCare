import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { query, queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'

// ── /v1/subscriptions ────────────────────────────────────────────────────────
export const subscriptionRouter = Router()

const PLAN_META: Record<string, { storage: number; price: number; name: string }> = {
  free:        { storage: 1  * 1024 ** 3, price: 0,      name: 'Free' },
  premium:     { storage: 10 * 1024 ** 3, price: 29_000, name: 'Premium' },
  family_plus: { storage: 50 * 1024 ** 3, price: 59_000, name: 'Family+' },
}

// GET /v1/subscriptions/plans
subscriptionRouter.get('/plans', requireAuth, (_req, res) => {
  const plans = Object.entries(PLAN_META).map(([id, m]) => ({
    id,
    name: m.name,
    storage_gb: m.storage / 1024 ** 3,
    price_vnd: m.price,
  }))
  res.json({ success: true, data: { plans } })
})

// POST /v1/subscriptions/checkout
subscriptionRouter.post('/checkout', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const { family_id, plan, payment_method } = req.body as { family_id?: string; plan?: string; payment_method?: string }
  if (!family_id || !plan) { res.status(400).json({ success: false, error: 'family_id và plan là bắt buộc' }); return }

  const meta = PLAN_META[plan]
  if (!meta) { res.status(400).json({ success: false, error: 'Gói không hợp lệ' }); return }

  const txId      = uuid()
  const expiresAt = new Date(Date.now() + 30 * 86400000)

  await query(
    'INSERT INTO transactions (id, family_id, plan, amount_vnd, payment_method, status, completed_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
    [txId, family_id, plan, meta.price, payment_method ?? 'mock', 'success']
  )
  await query(
    'UPDATE subscriptions SET plan=?, storage_limit_bytes=?, expires_at=? WHERE family_id=?',
    [plan, meta.storage, expiresAt, family_id]
  )
  await query('UPDATE families SET subscription_plan=? WHERE id=?', [plan, family_id])

  res.json({ success: true, data: { transaction_id: txId, payment_url: 'mock', expires_in_seconds: 1800 } })
})

// ── /v1/families/:fid — subscription & transactions ──────────────────────────
export const familySubRouter = Router()

// GET /v1/families/:fid/subscription
familySubRouter.get('/:fid/subscription', requireAuth, async (req: Request, res: Response): Promise<void> => {
  let sub = await queryOne<Record<string, unknown>>('SELECT * FROM subscriptions WHERE family_id=?', [req.params.fid])
  if (!sub) {
    const sid = uuid()
    await query('INSERT INTO subscriptions (id, family_id) VALUES (?, ?)', [sid, req.params.fid])
    sub = await queryOne('SELECT * FROM subscriptions WHERE id=?', [sid]) as Record<string, unknown>
  }
  const storagePercent = sub.storage_limit_bytes
    ? Math.round(((sub.storage_used_bytes as number) / (sub.storage_limit_bytes as number)) * 100)
    : 0
  res.json({ success: true, data: { ...sub, storage_percent: storagePercent } })
})

// GET /v1/families/:fid/transactions
familySubRouter.get('/:fid/transactions', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const transactions = await query('SELECT * FROM transactions WHERE family_id=? ORDER BY created_at DESC', [req.params.fid])
  res.json({ success: true, data: { transactions } })
})
