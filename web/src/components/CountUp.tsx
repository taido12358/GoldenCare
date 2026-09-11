import { useCountUp } from '../hooks/useCountUp'

/** Số nguyên hiển thị có animation đếm chạy tới giá trị mới, định dạng theo vi-VN. */
export function CountUp({ value, durationMs = 600 }: { value: number; durationMs?: number }) {
  const display = useCountUp(value, durationMs)
  return <>{display.toLocaleString('vi-VN')}</>
}
