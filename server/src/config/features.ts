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
