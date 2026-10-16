import { useId } from 'react'
import { motion, MotionValue } from 'framer-motion'

const stop = (offset: number, color: string, opacity?: number) => (
  <stop offset={offset} style={{ stopColor: color }} stopOpacity={opacity} />
)

/** Mặt sau phong thư (nhìn thấy khi nắp mở), tối dần về phía miệng thư để có chiều sâu. */
export function EnvBack() {
  return <div className="gm-env-back" aria-hidden="true" />
}

/** Phần trước của phong thư: 4 cánh clip-path tạo hình thoi + đường chỉ khâu vàng dạng SVG overlay.
 *  Chữ V ở miệng thư để thiệp nhô lên qua đó. */
export function EnvPocket() {
  const id = useId().replace(/:/g, '')
  return (
    <div className="gm-env-pocket" aria-hidden="true">
      <div className="gm-ep-side-l" />
      <div className="gm-ep-side-r" />
      <div className="gm-ep-bottom" />
      <div className="gm-ep-front" />
      <svg className="gm-svg" viewBox="0 0 320 218" aria-hidden="true" style={{ pointerEvents: 'none' }}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
            {stop(0, '#ffe7a8')}{stop(0.5, '#ffd36e')}{stop(1, '#ffe7a8')}
          </linearGradient>
        </defs>
        <path d="M0 13 L160 128 L320 13" stroke={`url(#${id}g)`} strokeWidth="1.1" strokeDasharray="3 3.5" opacity=".65" fill="none" />
        <path d="M14 218 L160 134 L306 218" stroke={`url(#${id}g)`} strokeWidth="1.1" strokeDasharray="3 3.5" opacity=".4" fill="none" />
      </svg>
    </div>
  )
}

/** Hai mặt của nắp: mặt ngoài (màu phong thư) và mặt trong (lót nhạt). Dùng clip-path thay SVG.
 *  Mỗi mặt có lớp tối để nắp sẫm dần khi xoay đi khỏi nguồn sáng. */
export function EnvFlapFaces({ outShade, inShade }: { outShade: MotionValue<number>; inShade: MotionValue<number> }) {
  return (
    <>
      <div className="gm-flap-side">
        <div className="gm-flap-face-out" />
        <motion.div className="gm-flap-shade out" style={{ opacity: outShade }} />
      </div>
      <div className="gm-flap-side gm-flap-back">
        <div className="gm-flap-face-in" />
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
