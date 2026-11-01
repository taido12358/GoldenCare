import { useState } from 'react'
import { Icon } from './Icon'
import { APP_NAME } from '../config/constants'

interface LogoProps {
  /** Tailwind size classes for the badge box, e.g. "w-10 h-10". */
  sizeClass?: string
  /** Extra classes on the badge box (animation, shadow…). */
  boxClass?: string
  /** Rounding class. */
  rounded?: string
}

/**
 * Nhãn hiệu (logo) dùng chung của web.
 *
 * Logo "Gm" (chữ cam phẳng, trong suốt) — gốc `gm-logo.png`. Huy hiệu hiển thị `logo-gm-256.webp`: chữ Gm đặt sẵn
 * trên nền kem nên nhìn rõ cả trên thanh bên màu cam. Thẻ chia sẻ dùng `logo-gm.png` (1024×1024 cùng kiểu).
 * Đổi logo: tạo lại bộ logo.png, logo-256.webp, favicon-16/32, apple-touch-icon, icon-192/512, icon-maskable-512
 * (xem chú thích đầu index.html). Đồng bộ sang app: npm run apply-brand (không bắt buộc cho web).
 */
export function Logo({ sizeClass = 'w-10 h-10', boxClass = '', rounded = 'rounded-2xl' }: LogoProps) {
  const [broken, setBroken] = useState(false)
  return (
    <div
      className={`${sizeClass} ${rounded} overflow-hidden flex items-center justify-center bg-primary text-white font-extrabold ${boxClass}`}
    >
      {broken ? (
        <Icon name="home" size={20} />
      ) : (
        <img
          src="/logo-gm-256.webp"
          alt={`${APP_NAME} logo`}
          className="w-full h-full object-cover"
          onError={() => setBroken(true)}
        />
      )}
    </div>
  )
}
