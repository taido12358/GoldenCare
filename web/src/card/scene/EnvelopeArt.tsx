import { useId } from 'react'
import { motion, MotionValue } from 'framer-motion'

// Phong thư vẽ bằng SVG (viewBox 320×218) thay cho clip-path CSS để có ánh sáng, vân giấy và đường chỉ vàng.
// Màu lấy từ CSS custom properties của mẫu thiệp (--env-1/2/3) nên đổi mẫu là đổi màu, không cần render lại SVG.
const stop = (offset: number, color: string, opacity?: number) => (
  <stop offset={offset} style={{ stopColor: color }} stopOpacity={opacity} />
)

/** Mặt sau phong thư (nhìn thấy khi nắp mở), tối dần về phía miệng thư để có chiều sâu. */
export function EnvBack() {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 320 218" className="gm-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">{stop(0, 'var(--env-3)')}{stop(1, 'var(--env-2)')}</linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">{stop(0, '#000', 0.45)}{stop(0.55, '#000', 0)}</linearGradient>
      </defs>
      <rect width="320" height="218" rx="10" fill={`url(#${id}b)`} />
      <rect width="320" height="218" rx="10" fill={`url(#${id}s)`} />
    </svg>
  )
}

/** Phần trước của phong thư: hai cánh bên + cánh dưới, có nếp gấp sáng/tối, vân giấy và đường chỉ khâu vàng. */
export function EnvPocket() {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 320 218" className="gm-svg" aria-hidden="true">
      <defs>
        <clipPath id={`${id}c`}><rect width="320" height="218" rx="10" /></clipPath>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1">{stop(0, 'var(--env-1)')}{stop(1, 'var(--env-2)')}</linearGradient>
        <linearGradient id={`${id}r`} x1="1" y1="0" x2="0" y2="1">{stop(0, 'var(--env-1)')}{stop(1, 'var(--env-3)')}</linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="1" x2="0" y2="0">{stop(0, 'var(--env-3)')}{stop(1, 'var(--env-2)')}</linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">{stop(0, '#ffe7a8')}{stop(0.5, '#ffd36e')}{stop(1, '#ffe7a8')}</linearGradient>
        <filter id={`${id}k`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={`${id}n`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0" />
        </filter>
      </defs>
      {/* bóng đổ mềm dọc mép chữ V của miệng thư, rơi lên tờ thiệp nằm phía sau (vẽ trước các cánh nên nằm dưới chúng) */}
      <path d="M-4 -4 L160 114 L324 -4" stroke="#000" strokeOpacity=".5" strokeWidth="12" fill="none" filter={`url(#${id}k)`} />
      <g clipPath={`url(#${id}c)`}>
        <path d="M0 0 L160 118 L0 218 Z" fill={`url(#${id}l)`} />
        <path d="M320 0 L160 118 L320 218 Z" fill={`url(#${id}r)`} />
        <path d="M0 218 L160 118 L320 218 Z" fill={`url(#${id}d)`} />
        {/* nếp gấp: cạnh sáng ở trên, bóng đổ ở dưới */}
        <path d="M0 0 L160 118 M320 0 L160 118" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" fill="none" />
        <path d="M0 218 L160 118 L320 218" stroke="#fff" strokeOpacity=".28" strokeWidth="1" fill="none" />
        <path d="M0 220 L160 120 L320 220" stroke="#000" strokeOpacity=".16" strokeWidth="2" fill="none" />
        <rect width="320" height="218" filter={`url(#${id}n)`} opacity=".16" style={{ mixBlendMode: 'soft-light' }} />
        {/* đường chỉ khâu vàng chạy theo nếp chữ V */}
        <path d="M0 13 L160 128 L320 13" stroke={`url(#${id}g)`} strokeWidth="1.1" strokeDasharray="3 3.5" opacity=".7" fill="none" />
        <path d="M14 218 L160 134 L306 218" stroke={`url(#${id}g)`} strokeWidth="1.1" strokeDasharray="3 3.5" opacity=".45" fill="none" />
      </g>
    </svg>
  )
}

/** Hai mặt của nắp: mặt ngoài (màu phong thư) và mặt trong (lót hoa văn sao nhỏ). Mỗi mặt có lớp tối để nắp
 *  sẫm dần khi xoay đi khỏi nguồn sáng và sáng lên khi lật ra mặt trong. */
export function EnvFlapFaces({ outShade, inShade }: { outShade: MotionValue<number>; inShade: MotionValue<number> }) {
  const id = useId().replace(/:/g, '')
  return (
    <>
      <div className="gm-flap-side">
        <svg viewBox="0 0 320 122" className="gm-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">{stop(0, 'var(--env-1)')}{stop(1, 'var(--env-2)')}</linearGradient>
          </defs>
          <path d="M0 0 H320 L160 122 Z" fill={`url(#${id}o)`} />
          <path d="M0 0 L160 122 L320 0" stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" fill="none" />
          <path d="M0 0 L160 122 L320 0" stroke="#000" strokeOpacity=".08" strokeWidth="3" fill="none" transform="translate(0 2)" />
        </svg>
        <motion.div className="gm-flap-shade out" style={{ opacity: outShade }} />
      </div>
      <div className="gm-flap-side gm-flap-back">
        <svg viewBox="0 0 320 122" className="gm-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1">{stop(0, 'var(--env-1)', 0.55)}{stop(1, '#fff7ef')}</linearGradient>
            <pattern id={`${id}p`} width="15" height="15" patternUnits="userSpaceOnUse">
              <path d="M7.5 3 l1.3 2.6 2.9 .4 -2.1 2 .5 2.9 -2.6 -1.4 -2.6 1.4 .5 -2.9 -2.1 -2 2.9 -.4z" style={{ fill: 'var(--env-2)' }} opacity=".28" />
            </pattern>
          </defs>
          <path d="M0 122 H320 L160 0 Z" fill={`url(#${id}i)`} />
          <path d="M0 122 H320 L160 0 Z" fill={`url(#${id}p)`} />
          <path d="M0 122 L160 0 L320 122" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" fill="none" />
        </svg>
        <motion.div className="gm-flap-shade in" style={{ opacity: inShade }} />
      </div>
    </>
  )
}

/** Góc trang trí của thiệp (đường cong vàng); xoay bằng CSS cho 4 góc. */
export function CornerOrnament() {
  return (
    <svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      <path d="M2 30 C2 14 14 2 30 2" />
      <path d="M2 22 C2 12 10 5 20 5" opacity=".55" />
      <circle cx="30" cy="2" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Đường kẻ ngăn có hình thoi ở giữa. */
export function DiamondDivider() {
  return (
    <svg viewBox="0 0 140 12" width="140" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round">
      <path d="M0 6 H56" opacity=".7" /><path d="M84 6 H140" opacity=".7" />
      <path d="M70 1 L75 6 L70 11 L65 6 Z" fill="currentColor" stroke="none" />
      <circle cx="60" cy="6" r="1.2" fill="currentColor" stroke="none" /><circle cx="80" cy="6" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}
