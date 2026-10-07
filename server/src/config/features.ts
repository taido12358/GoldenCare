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
 * Cây dòng họ (ADR-0016) — bật theo 3 mức, đọc env tại thời điểm gọi (test đổi cờ được):
 *   FAMILY_TREE_ENABLED=1 → bật cho MỌI dòng họ;  =0 → TẮT hoàn toàn (công tắc khẩn: bỏ qua cả danh sách cho phép);
 *   không đặt → production: chỉ các dòng họ trong FAMILY_TREE_GROUP_ALLOWLIST (id, cách nhau dấu phẩy; trống = không ai) — dùng cho beta;
 *   dev/test: bật cho mọi dòng họ.
 * Dòng họ không được bật: route /v1/family-groups/:gid/tree|persons… trả 404.
 */
export function familyTreeAllowlist(): Set<string> {
  return new Set((process.env.FAMILY_TREE_GROUP_ALLOWLIST ?? '').split(',').map(x => x.trim()).filter(Boolean))
}
/** 'all' = mọi dòng họ; 'beta' = chỉ dòng họ trong danh sách cho phép; 'off' = tắt. */
export function familyTreeMode(): 'all' | 'beta' | 'off' {
  const v = process.env.FAMILY_TREE_ENABLED
  if (v === '1') return 'all'
  if (v === '0') return 'off'
  if (process.env.NODE_ENV !== 'production') return 'all'
  return familyTreeAllowlist().size ? 'beta' : 'off'
}
/** Có dòng họ nào dùng được không (cờ công khai cho giao diện: hiện/ẩn mục menu). */
export function familyTreeEnabled(): boolean { return familyTreeMode() !== 'off' }
/** Dòng họ `gid` có được dùng cây không. */
export function familyTreeEnabledFor(gid: string | undefined): boolean {
  const m = familyTreeMode()
  return m === 'all' || (m === 'beta' && !!gid && familyTreeAllowlist().has(gid))
}
export const FAMILY_TREE_ENABLED: boolean = familyTreeEnabled()
