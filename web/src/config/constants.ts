// ─── BIẾN SỐ KINH DOANH TẬP TRUNG ───────────────────────────────────────────
// Thay đổi bất kỳ giá trị nào tại đây → toàn bộ ứng dụng cập nhật.
// ─────────────────────────────────────────────────────────────────────────────

import type { IconName } from '../components/iconData'

export const APP_NAME = 'Golden Memories'
// Email hỗ trợ/quyền riêng tư hiển thị trên trang Chính sách, Điều khoản, Hỗ trợ. Đặt qua biến build
// VITE_SUPPORT_EMAIL (docker-compose → web build arg) — KHÔNG hardcode địa chỉ chưa chắc tồn tại.
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || ''
// Số điện thoại hỗ trợ ở chân trang. Thiết kế có ghi một số, nhưng repo không có nguồn chính thức — đặt qua
// biến build VITE_SUPPORT_PHONE; để trống thì ẩn (giống SUPPORT_EMAIL).
export const SUPPORT_PHONE = (import.meta.env.VITE_SUPPORT_PHONE as string | undefined) || ''
export const APP_TAGLINE = 'Kết nối yêu thương nhiều thế hệ'
// Fanpage Facebook chính thức, hiển thị ở footer các trang công khai.
export const FACEBOOK_PAGE_URL = 'https://www.facebook.com/profile.php?id=61594396847139'
export const INSTAGRAM_PAGE_URL = 'https://www.instagram.com/golden.memories.vn68?xtok=ZzE2OG82Zmhid3k2&utm_source=qr'

// Gói đăng ký
// Đồng bộ với server/src/routes/subscription.ts (PLAN_META) — giá/dung lượng ở đây chỉ để HIỂN
// THỊ, số tiền thật tính ở server. Đổi giá/dung lượng gói PHẢI sửa đồng thời cả 2 nơi.
export const PLANS = {
  free: {
    id: 'free',
    label: 'Miễn phí',
    price: 0,
    storageGb: 3,
    storageBytes: 3 * 1024 ** 3,
    maxMembers: 4,
    description: 'Dùng thử cho 1 gia đình hạt nhân (bố mẹ & con)',
    features: ['3 GB lưu trữ', 'Tối đa 4 thành viên', 'Ảnh nén tiêu chuẩn, video ≤15 giây', 'Lịch & sự kiện cơ bản', 'Nhập chỉ số sức khỏe', 'Cây gia phả 2 thế hệ'],
  },
  basic: {
    id: 'basic',
    label: 'BASIC',
    price: 129_000,
    storageGb: 20,
    storageBytes: 20 * 1024 ** 3,
    maxMembers: 12,
    description: 'Gia đình đa thế hệ (ông bà, bố mẹ, con cái)',
    features: ['20 GB lưu trữ', 'Tối đa 12 thành viên', 'Ảnh chất lượng cao, video ≤3 phút', 'Nhắc hẹn & giao việc', 'Biểu đồ sức khỏe & nhắc thuốc', 'Cây gia phả chi tiết + ghi âm'],
  },
  premium: {
    id: 'premium',
    label: 'PREMIUM',
    price: 179_000,
    storageGb: 50,
    storageBytes: 50 * 1024 ** 3,
    maxMembers: 24,
    description: 'Gia đình lớn, nhiều nhánh (nhiều anh chị em)',
    features: ['50 GB lưu trữ', 'Tối đa 24 thành viên', 'Ảnh gốc, video HD ≤15 phút', 'Đồng bộ Google/Apple Calendar', 'Chia sẻ hồ sơ y tế & cảnh báo', 'Video kỷ niệm hàng tháng'],
  },
  family_plus: {
    id: 'family_plus',
    label: 'FAMILY+',
    price: 249_000,
    storageGb: 100,
    storageBytes: 100 * 1024 ** 3,
    maxMembers: 48,
    description: 'Đại gia đình, toàn bộ dòng họ',
    features: ['100 GB lưu trữ', 'Tối đa 48 thành viên', 'Ảnh gốc, video Full HD không giới hạn', 'AI gợi ý lịch trình thông minh', 'Đồng bộ thiết bị thông minh', 'Video kỷ niệm + in ảnh Photobook'],
  },
} as const

export type PlanId = keyof typeof PLANS

// Thanh toán
export const PAYMENT_METHODS = [
  { id: 'payos', label: 'Chuyển khoản MB Bank (QR)', icon: '🏦' },
] as const

// Giới hạn
export const LIMITS = {
  // Phải khớp MAX_UPLOAD_BYTES ở server/src/routes/upload.ts (15MB) — trước đây lệch (client cho
  // qua tới 20MB), khiến 1 ảnh gốc 16-20MB pass được validate phía client, đi hết vòng xin
  // presigned URL rồi mới bị server từ chối 413 ở bước PUT thật (dù hiếm gặp vì ảnh luôn được nén
  // lại trước khi upload, nhưng vẫn là 2 nguồn sự thật lệch nhau cho cùng 1 giới hạn).
  maxPhotoSizeMb: 15,
  thumbnailWidthPx: 200,
  fullWidthPx: 1080,
  otpLengthDigits: 6,
  otpResendCooldownSec: 60,
  // Phải khớp MAX_GREETING_CHARS ở server/src/routes/greetingChat.ts.
  greetingMaxChars: 2000,
  maxFamilyMembers: 20,
  paginationDefault: 20,
  calendarUpcomingDays: 30,
} as const

// Phân tích điểm hòa vốn (BEA) — dùng cho màn hình admin/báo cáo
export const BEA = {
  fixedCostMonthly: 70_000_000,
  blendedPaidCm: 27_480,
  freeUserVc: 2_160,
  conversionRateBase: 0.10,
  conversionRateOptimistic: 0.15,
  conversionRatePessimistic: 0.05,
  bepPaidSubscribersBase: 8_706,
  bepTotalUsersBase: 87_060,
  addressableMarket: 5_000_000,
} as const

// Vai trò
export const ROLES = {
  grandchild: { id: 'grandchild', label: 'Con cháu', icon: '👨‍💼', description: 'Người thiết lập và quản lý gia đình' },
  parent: { id: 'parent', label: 'Bố mẹ', icon: '👨‍👩‍👧', description: 'Chăm lo cho bố mẹ mình, giữ kết nối với con cháu' },
  elder: { id: 'elder', label: 'Người thân lớn tuổi', icon: '👴', description: 'Người dùng 55+ — giao diện tối giản' },
} as const

export function roleLabel(role: string | null | undefined): string {
  return role && role in ROLES ? ROLES[role as keyof typeof ROLES].label : ''
}

// Loại sự kiện Âm lịch
// `icon` (emoji) giữ lại cho NỘI DUNG người dùng chọn/hiển thị trong form; `iconName` là icon giao diện
// (Phosphor, cùng bộ với Figma) dùng ở danh sách/thẻ — xem components/Icon.tsx.
export const EVENT_TYPES = {
  death_anniversary: { label: 'Ngày giỗ', icon: '🕯️', iconName: 'flame', color: 'text-ink-soft' },
  birthday: { label: 'Sinh nhật', icon: '🎂', iconName: 'gift', color: 'text-secondary' },
  anniversary: { label: 'Kỷ niệm', icon: '💍', iconName: 'heart', color: 'text-danger' },
  holiday: { label: 'Lễ truyền thống', icon: '🎉', iconName: 'confetti', color: 'text-success' },
  other: { label: 'Sự kiện khác', icon: '📅', iconName: 'calendar', color: 'text-primary' },
} as const satisfies Record<string, { label: string; icon: string; iconName: IconName; color: string }>

// Kích thước font cho chế độ Ông bà
export const FONT_SIZES = {
  // Nhãn theo thiết kế (Hoàn thiện hồ sơ): Vừa · Lớn · Rất lớn · Cực lớn.
  normal: { label: 'Vừa', base: '14px', body: 'text-sm' },
  large: { label: 'Lớn', base: '16px', body: 'text-base' },
  'x-large': { label: 'Rất lớn', base: '18px', body: 'text-lg' },
  'xx-large': { label: 'Cực lớn', base: '20px', body: 'text-xl' },
} as const

// Reaction lời chúc
export const REACTIONS = {
  heart: { label: 'Yêu thích', icon: '❤️' },
  smile: { label: 'Vui', icon: '😊' },
  thanks: { label: 'Cảm ơn', icon: '🙏' },
} as const

// Chỉ dùng riêng cho công thức tính TDEE (Harris-Benedict khác nhau giữa nam/nữ — chênh lệch vài
// trăm kcal/ngày) — không lưu vào hồ sơ người dùng, không dùng ở đâu khác ngoài màn tính BMI/TDEE.
export const GENDERS_FOR_TDEE = [
  { id: 'male', label: 'Nam' },
  { id: 'female', label: 'Nữ' },
] as const

// Mức độ hoạt động (cho BMI/TDEE)
export const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'Ít vận động', multiplier: 1.2 },
  { id: 'light', label: 'Nhẹ nhàng (1–3 ngày/tuần)', multiplier: 1.375 },
  { id: 'moderate', label: 'Vừa phải (3–5 ngày/tuần)', multiplier: 1.55 },
  { id: 'active', label: 'Tích cực (6–7 ngày/tuần)', multiplier: 1.725 },
  { id: 'very_active', label: 'Rất tích cực (vận động viên)', multiplier: 1.9 },
] as const

// Mục tiêu mặc định sức khỏe
export const HEALTH_DEFAULTS = {
  stepGoal: 8_000,
  waterGoalMl: 2_000,
  waterPortionMl: 250,
} as const

// Occasion lời chúc
export const GREETING_OCCASIONS = [
  'Sinh nhật', 'Tết Nguyên Đán', 'Trung Thu', 'Ngày Ông Bà', 'Ngày lễ tình nhân',
  'Ngày Quốc Tế Phụ Nữ', 'Ngày Nhà Giáo', 'Chúc mừng', 'Sức khỏe', 'Khác',
] as const

// Style lời chúc
export const GREETING_STYLES = [
  { id: 'warm', label: 'Ấm áp' },
  { id: 'formal', label: 'Trang trọng' },
  { id: 'humorous', label: 'Hài hước' },
  { id: 'poetry', label: 'Thơ văn' },
] as const
