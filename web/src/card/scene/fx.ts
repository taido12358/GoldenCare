// Hình vẽ vector dùng cho hiệu ứng canvas — không phụ thuộc emoji/font của thiết bị nên mọi máy
// (kể cả Android cũ) đều thấy giống nhau. Tất cả vẽ quanh gốc (0,0) bằng màu `fillStyle` hiện tại.
export type Shape = 'petal' | 'heart' | 'sparkle' | 'dot' | 'rect' | 'butterfly'

export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape, s: number, flap = 1) {
  switch (shape) {
    case 'petal':
      ctx.beginPath()
      ctx.moveTo(0, -s)
      ctx.bezierCurveTo(s * 0.85, -s * 0.55, s * 0.8, s * 0.55, 0, s)
      ctx.bezierCurveTo(-s * 0.8, s * 0.55, -s * 0.85, -s * 0.55, 0, -s)
      ctx.fill()
      break
    case 'heart':
      ctx.beginPath()
      ctx.moveTo(0, s * 0.45)
      ctx.bezierCurveTo(-s * 1.1, -s * 0.2, -s * 0.55, -s * 0.95, 0, -s * 0.35)
      ctx.bezierCurveTo(s * 0.55, -s * 0.95, s * 1.1, -s * 0.2, 0, s * 0.45)
      ctx.fill()
      break
    case 'sparkle':
      ctx.beginPath()
      ctx.moveTo(0, -s)
      ctx.quadraticCurveTo(0, 0, s, 0)
      ctx.quadraticCurveTo(0, 0, 0, s)
      ctx.quadraticCurveTo(0, 0, -s, 0)
      ctx.quadraticCurveTo(0, 0, 0, -s)
      ctx.fill()
      break
    case 'dot':
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'rect':
      ctx.fillRect(-s / 2, -s / 4, s, s / 2)
      break
    case 'butterfly': {
      // Hai cánh đối xứng; `flap` (0..1) thu hẹp chiều ngang để giả động tác vỗ cánh.
      for (const side of [1, -1]) {
        ctx.save()
        ctx.scale(side * Math.max(0.15, flap), 1)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(s * 0.2, -s * 1.1, s * 1.5, -s * 0.95, s * 1.1, -s * 0.1)
        ctx.bezierCurveTo(s * 0.9, s * 0.2, s * 0.3, s * 0.1, 0, 0)
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(s * 0.9, s * 0.1, s * 1.1, s * 0.9, s * 0.45, s * 0.95)
        ctx.bezierCurveTo(s * 0.1, s * 0.9, 0, s * 0.4, 0, 0)
        ctx.fill()
        ctx.restore()
      }
      ctx.beginPath()
      ctx.ellipse(0, s * 0.1, s * 0.07, s * 0.55, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    }
  }
}

/** Đặt kích thước canvas theo màn hình (nét hơn trên màn hình retina nhưng giới hạn 2x cho nhẹ). */
export function fitCanvas(cv: HTMLCanvasElement): { w: number; h: number; dpr: number } {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth
  const h = window.innerHeight
  cv.width = Math.round(w * dpr)
  cv.height = Math.round(h * dpr)
  cv.style.width = w + 'px'
  cv.style.height = h + 'px'
  return { w, h, dpr }
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
