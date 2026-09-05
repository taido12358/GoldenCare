import {Easing} from 'react-native';

/**
 * Token chuyển động — chuẩn hoá thời lượng/độ nảy dùng lại ở mọi animation
 * (`Animated.timing`/`Animated.spring`) thay vì mỗi màn hình tự đặt số riêng.
 * Xem docs/project/ui-ux-upgrade-plan.md mục 3.1 "Mở rộng token, không thay
 * token cũ: thêm motion.ts".
 *
 * Không đổi hành vi animation hiện có — các giá trị dưới đây khớp với số đã
 * dùng thủ công ở `Button.tsx`/`Toast.tsx` trước khi có file này.
 */

/** Thời lượng (ms) cho `Animated.timing` — chọn theo mức độ thay đổi trên màn hình. */
export const Duration = {
  /** Đổi trạng thái nhỏ tại chỗ: nhấn nút, bật/tắt. */
  fast: 150,
  /** Xuất hiện/biến mất thông thường: fade-in card, mở modal. */
  base: 250,
  /** Chuyển cảnh lớn: chuyển màn hình, mở ảnh toàn màn. */
  slow: 400,
} as const;

/** Easing cho `Animated.timing` — dùng khi KHÔNG cần độ nảy vật lý (spring). */
export const Curve = {
  /** Chuẩn Material — tăng tốc rồi giảm tốc, dùng cho hầu hết transition. */
  standard: Easing.bezier(0.4, 0.0, 0.2, 1),
  /** Vào chậm, ra nhanh — phần tử MỚI xuất hiện (card, toast). */
  decelerate: Easing.out(Easing.cubic),
  /** Vào nhanh, ra chậm — phần tử SẮP biến mất. */
  accelerate: Easing.in(Easing.cubic),
} as const;

/**
 * Cấu hình `Animated.spring` — dùng cho phản hồi chạm (nảy vật lý tự nhiên
 * hơn `timing`). `speed`/`bounciness` theo API spring kiểu cũ của RN
 * (không phải `react-native-reanimated`).
 */
export const Spring = {
  /** Nhấn xuống — dứt khoát, gần như không nảy. */
  press: {speed: 50, bounciness: 0},
  /** Nhả ra sau khi nhấn — nảy nhẹ về đúng kích thước. */
  release: {speed: 30, bounciness: 4},
  /** Xuất hiện mềm mại: toast, bottom sheet, badge mới. */
  gentle: {speed: 20, bounciness: 6},
} as const;
