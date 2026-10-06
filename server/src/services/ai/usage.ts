/**
 * Kiểm soát hạn mức & ghi nhận chi phí AI (bảng ai_usage, migration 040).
 * Thứ tự kiểm tra: cờ env → gia đình đã bật AI → trần ngân sách tháng toàn hệ thống → hạn mức ngày/gia đình.
 * Chỉ dùng hàm thời gian của MySQL (NOW/CURDATE) để cùng đồng hồ với `created_at DEFAULT CURRENT_TIMESTAMP`
 * (tránh lệch múi giờ giữa JS và MySQL, F-011).
 */
import { query, queryOne } from '../../config/db'
import { AiFeature, aiFeatureEnabled, dailyLimit, monthlyBudgetUsd } from '../../config/ai'
import { logger } from '../../utils/logger'

export type AiGuard = { ok: true } | { ok: false; status: number; error: string }

export async function checkAiAllowed(familyId: string, feature: AiFeature, units = 1): Promise<AiGuard> {
  if (!aiFeatureEnabled(feature)) {
    return { ok: false, status: 503, error: 'Tính năng AI chưa được bật trên hệ thống.' }
  }
  const fam = await queryOne<{ ai_enabled: number }>('SELECT ai_enabled FROM families WHERE id=?', [familyId])
  if (!fam || !fam.ai_enabled) {
    return { ok: false, status: 403, error: 'Gia đình chưa bật tính năng AI. Quản trị gia đình có thể bật trong Cài đặt.' }
  }
  const month = await queryOne<{ spent: number | string }>(
    "SELECT COALESCE(SUM(cost_usd),0) AS spent FROM ai_usage WHERE status='ok' AND created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')",
  )
  if (Number(month?.spent ?? 0) >= monthlyBudgetUsd()) {
    logger.warn('[AI] Đã chạm trần ngân sách tháng', monthlyBudgetUsd())
    return { ok: false, status: 429, error: 'Hạn mức AI của tháng này đã dùng hết. Tính năng sẽ hoạt động lại vào tháng sau.' }
  }
  const day = await queryOne<{ used: number | string }>(
    "SELECT COALESCE(SUM(units),0) AS used FROM ai_usage WHERE family_id=? AND feature=? AND status='ok' AND created_at >= CURDATE()",
    [familyId, feature],
  )
  if (Number(day?.used ?? 0) + units > dailyLimit(feature)) {
    return { ok: false, status: 429, error: 'Gia đình đã dùng hết lượt AI hôm nay. Vui lòng thử lại vào ngày mai.' }
  }
  return { ok: true }
}

export interface AiUsageRecord {
  familyId: string | null
  userId: string | null
  feature: AiFeature
  model: string | null
  status: 'ok' | 'error' | 'blocked'
  units: number
  /** Chi phí thực nếu nhà cung cấp trả; null → dùng `estimateUsd`. */
  costUsd: number | null
  estimateUsd?: number
}

/** Ghi nhận 1 lượt gọi. Không bao giờ throw (ghi nhận lỗi không được làm hỏng tính năng chính). */
export async function recordAiUsage(r: AiUsageRecord): Promise<void> {
  try {
    const cost = r.status === 'ok' ? (r.costUsd ?? r.estimateUsd ?? 0) : 0
    await query(
      'INSERT INTO ai_usage (family_id, user_id, feature, model, status, units, cost_usd) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [r.familyId, r.userId, r.feature, r.model, r.status, Math.max(0, Math.round(r.units)), cost],
    )
  } catch (e) {
    logger.warn('[AI] Không ghi được ai_usage', (e as Error).message)
  }
}
