/**
 * Cờ tính năng theo môi trường.
 *
 * PAYMENTS_ENABLED: bản ra mắt đầu tiên MIỄN PHÍ (chưa nối cổng thanh toán thật — xem kế hoạch giai
 * đoạn 3). Production: mặc định TẮT, chỉ bật khi đặt PAYMENTS_ENABLED=1. Dev/test: mặc định BẬT
 * (dùng PAYMENT_PROVIDER=mock), tắt bằng PAYMENTS_ENABLED=0.
 */
const explicit = process.env.PAYMENTS_ENABLED
export const PAYMENTS_ENABLED: boolean =
  explicit === '1' ? true : explicit === '0' ? false : process.env.NODE_ENV !== 'production'

/**
 * FAMILY_TREE_ENABLED: cây dòng họ (ADR-0016). Mặc định TẮT ở production (bật tường minh bằng =1 khi beta);
 * dev/test mặc định BẬT, tắt bằng =0. Khi tắt: route /v1/family-groups/:gid/tree|persons trả 404.
 */
export function familyTreeEnabled(): boolean {
  const v = process.env.FAMILY_TREE_ENABLED // đọc env tại thời điểm gọi (test đổi cờ được)
  return v === '1' ? true : v === '0' ? false : process.env.NODE_ENV !== 'production'
}
export const FAMILY_TREE_ENABLED: boolean = familyTreeEnabled()
