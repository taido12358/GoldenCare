import { SVGProps } from 'react'
import { ICON_DATA, IconName, IconWeight } from './iconData'

/**
 * Bộ icon dùng chung — Phosphor Icons (MIT), cùng bộ với thiết kế Figma (tên layer: Lightbulb,
 * DeviceMobileCamera, CaretDoubleUp, Check...). Dữ liệu SVG được nhúng cục bộ trong `iconData.ts`
 * (không thêm dependency). Tô màu bằng `currentColor`; kích thước `size` (px); độ đậm `weight`:
 * 'regular' (mặc định) | 'bold' | 'fill'. Emoji vẫn giữ ở NỘI DUNG văn hoá do người dùng chọn
 * (EVENT_TYPES...), không dùng làm icon giao diện.
 */
export type { IconName, IconWeight }

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name' | 'weight'> {
  name: IconName
  size?: number
  weight?: IconWeight
}

// Mặc định 24×24 — ràng buộc (vi): điều hướng và nút hành động chính dùng icon SVG line 24×24.
export function Icon({ name, size = 24, weight = 'regular', ...props }: IconProps) {
  const data = ICON_DATA[name]
  const inner = data?.[weight] ?? data?.regular ?? ''
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
      // Nội dung là hằng số vendored trong iconData.ts (không có dữ liệu người dùng) — an toàn.
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  )
}
