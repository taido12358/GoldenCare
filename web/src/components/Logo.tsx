import { useState } from 'react'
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
 * NGUỒN DUY NHẤT: đặt ảnh PNG tại `web/public/logo.png`.
 * Đổi logo toàn web (sidebar, đăng nhập…) + favicon + thẻ chia sẻ chỉ bằng cách
 * thay đúng file đó. Nếu file chưa có, tự hiển thị emoji 🏡 để UI không vỡ.
 * Muốn đồng bộ sang app + icon Android: chạy `npm run apply-brand` ở thư mục gốc.
 * Web hiển thị bản rút gọn `logo-256.webp` (7KB thay vì 659KB) — tạo lại khi đổi logo:
 *   ffmpeg -i web/public/logo.png -vf scale=256:256 -c:v libwebp -quality 85 web/public/logo-256.webp
 */
export function Logo({ sizeClass = 'w-10 h-10', boxClass = '', rounded = 'rounded-2xl' }: LogoProps) {
  const [broken, setBroken] = useState(false)
  return (
    <div
      className={`${sizeClass} ${rounded} overflow-hidden flex items-center justify-center bg-gradient-to-tr from-primary to-primary-mid text-white font-extrabold shadow-md shadow-primary/20 ${boxClass}`}
    >
      {broken ? (
        <span className="text-[0.9em]">🏡</span>
      ) : (
        <img
          src="/logo-256.webp"
          alt={`${APP_NAME} logo`}
          className="w-full h-full object-cover"
          onError={() => setBroken(true)}
        />
      )}
    </div>
  )
}
