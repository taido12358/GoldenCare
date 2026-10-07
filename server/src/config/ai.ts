/**
 * Cờ và hạn mức cho các tính năng AI qua OpenRouter (docs/project/ai-integration-plan.md).
 * Mọi tính năng mặc định TẮT; đọc biến môi trường tại thời điểm gọi để dễ kiểm thử.
 *
 *   AI_ENABLED=1                     công tắc tổng (cần thêm OPENROUTER_API_KEY)
 *   AI_PHOTO_SUGGEST_ENABLED=1       gợi ý tiêu đề/mô tả cho ảnh kỷ niệm
 *   AI_GREETING_DRAFT_ENABLED=1      soạn nháp lời chúc
 *   AI_DIGEST_ENABLED=1              bản tin tuần (AI chỉ diễn đạt; luôn có bản mẫu không AI)
 *   AI_OCR_ENABLED=1                 quét ảnh đơn thuốc bằng AI (dữ liệu sức khoẻ — cũng cần gia đình đã bật AI)
 *   AI_MONTHLY_BUDGET_USD=10         trần chi phí cứng toàn hệ thống mỗi tháng
 *   AI_DAILY_LIMIT_<PHOTO|GREETING|DIGEST|OCR>=N   hạn mức/ngày/gia đình (lượt gọi)
 *   (AI chép lời cho "Kể chuyện" đã bị gỡ theo yêu cầu chủ dự án — bản ghi âm của ông bà không gửi cho AI)
 */
export type AiFeature = 'photo' | 'greeting' | 'digest' | 'ocr'

const FEATURE_ENV: Record<AiFeature, string> = {
  photo: 'AI_PHOTO_SUGGEST_ENABLED',
  greeting: 'AI_GREETING_DRAFT_ENABLED',
  digest: 'AI_DIGEST_ENABLED',
  ocr: 'AI_OCR_ENABLED',
}

// Mặc định thận trọng cho ngân sách nhỏ (10 USD/tháng): hạn mức tính theo lượt gọi/ngày/gia đình.
const DAILY_DEFAULTS: Record<AiFeature, number> = { photo: 20, greeting: 30, digest: 10, ocr: 10 }

export function aiGloballyEnabled(): boolean {
  return process.env.AI_ENABLED === '1' && !!process.env.OPENROUTER_API_KEY
}

export function aiFeatureEnabled(feature: AiFeature): boolean {
  return aiGloballyEnabled() && process.env[FEATURE_ENV[feature]] === '1'
}

export function monthlyBudgetUsd(): number {
  const v = parseFloat(process.env.AI_MONTHLY_BUDGET_USD ?? '10')
  return Number.isFinite(v) && v >= 0 ? v : 10
}

export function dailyLimit(feature: AiFeature): number {
  const raw = process.env[`AI_DAILY_LIMIT_${feature.toUpperCase()}`]
  const v = raw === undefined ? NaN : parseInt(raw, 10)
  return Number.isFinite(v) && v >= 0 ? v : DAILY_DEFAULTS[feature]
}

/** Cờ công khai cho web (GET /auth/config) — ẩn/hiện nút AI. Không lộ khoá hay hạn mức. */
export function publicAiFlags(): { photo_suggest: boolean; greeting_draft: boolean; digest: boolean; prescription_scan: boolean } {
  return {
    photo_suggest: aiFeatureEnabled('photo'),
    greeting_draft: aiFeatureEnabled('greeting'),
    digest: aiFeatureEnabled('digest'),
    prescription_scan: aiFeatureEnabled('ocr'),
  }
}
