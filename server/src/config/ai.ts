/**
 * Cờ và hạn mức cho các tính năng AI qua OpenRouter (docs/project/ai-integration-plan.md).
 * Mọi tính năng mặc định TẮT; đọc biến môi trường tại thời điểm gọi để dễ kiểm thử.
 *
 *   AI_ENABLED=1                     công tắc tổng (cần thêm OPENROUTER_API_KEY)
 *   AI_STT_ENABLED=1                 chữ cho bản ghi "Kể chuyện"
 *   AI_PHOTO_SUGGEST_ENABLED=1       gợi ý tiêu đề/mô tả cho ảnh kỷ niệm
 *   AI_GREETING_DRAFT_ENABLED=1      soạn nháp lời chúc
 *   AI_DIGEST_ENABLED=1              bản tin tuần (AI chỉ diễn đạt; luôn có bản mẫu không AI)
 *   AI_OCR_ENABLED=1                 quét ảnh đơn thuốc bằng AI (dữ liệu sức khoẻ — cũng cần gia đình đã bật AI)
 *   AI_MONTHLY_BUDGET_USD=10         trần chi phí cứng toàn hệ thống mỗi tháng
 *   AI_DAILY_LIMIT_<STT|PHOTO|GREETING|DIGEST>=N   hạn mức/ngày/gia đình (STT tính bằng GIÂY âm thanh)
 */
export type AiFeature = 'stt' | 'photo' | 'greeting' | 'digest' | 'ocr'

const FEATURE_ENV: Record<AiFeature, string> = {
  stt: 'AI_STT_ENABLED',
  photo: 'AI_PHOTO_SUGGEST_ENABLED',
  greeting: 'AI_GREETING_DRAFT_ENABLED',
  digest: 'AI_DIGEST_ENABLED',
  ocr: 'AI_OCR_ENABLED',
}

// Mặc định thận trọng cho ngân sách nhỏ (10 USD/tháng): STT 10 phút âm thanh/ngày/gia đình, còn lại tính theo lượt gọi.
const DAILY_DEFAULTS: Record<AiFeature, number> = { stt: 10 * 60, photo: 20, greeting: 30, digest: 10, ocr: 10 }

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
export function publicAiFlags(): { stt: boolean; photo_suggest: boolean; greeting_draft: boolean; digest: boolean; prescription_scan: boolean } {
  return {
    stt: aiFeatureEnabled('stt'),
    photo_suggest: aiFeatureEnabled('photo'),
    greeting_draft: aiFeatureEnabled('greeting'),
    digest: aiFeatureEnabled('digest'),
    prescription_scan: aiFeatureEnabled('ocr'),
  }
}
