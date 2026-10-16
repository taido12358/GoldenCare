import { useEffect, useRef } from 'react'
import { getTemplate, type TemplateId } from '../templates'
import { drawShape, fitCanvas, pick, rand, type Shape } from './fx'

interface Props {
  template: TemplateId
  /** 0 → chỉ lấp lánh nhẹ (phong thư còn đóng); 1 → đầy đủ (sau khi thiệp mở). */
  intensity: number
}

interface A {
  x: number; y: number; vx: number; vy: number; size: number
  rot: number; vr: number; ph: number; phs: number; amp: number
  color: string; shape: Shape; alpha: number
  /** Hạt "chính" chỉ hiện khi intensity cao; hạt "nền" (sparkle) luôn hiện. */
  major: boolean
}
interface Shoot { x: number; y: number; vx: number; vy: number; life: number }

/** Lớp hiệu ứng nền nằm DƯỚI nội dung: mỗi mẫu một chuyển động riêng (cánh hoa rơi, bướm bay, sao băng...). */
export function AmbientCanvas({ template, intensity }: Props) {
  const cvRef = useRef<HTMLCanvasElement>(null)
  const level = useRef(intensity)
  level.current = intensity

  useEffect(() => {
    const cv = cvRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const tpl = getTemplate(template)
    let dims = fitCanvas(cv)
    const onResize = () => { dims = fitCanvas(cv) }
    window.addEventListener('resize', onResize)

    const W = () => dims.w, H = () => dims.h
    const make = (initial: boolean): A[] => {
      const out: A[] = []
      const spark = (n: number) => {
        for (let i = 0; i < n; i++) out.push({
          x: rand(0, W()), y: rand(0, H()), vx: 0, vy: 0, size: rand(3, 7), rot: 0, vr: 0,
          ph: rand(0, 6.28), phs: rand(0.02, 0.06), amp: 0, color: '#fff3c4', shape: 'sparkle', alpha: 1, major: false,
        })
      }
      if (template === 'lotus' || template === 'rose') {
        const fast = template === 'rose'
        for (let i = 0; i < (fast ? 24 : 28); i++) out.push({
          x: rand(0, W()), y: initial ? rand(-H(), H()) : -20, vx: rand(-0.3, 0.3),
          vy: fast ? rand(0.9, 1.9) : rand(0.5, 1.2), size: fast ? rand(7, 13) : rand(6, 12),
          rot: rand(0, 6.28), vr: rand(-0.04, 0.04), ph: rand(0, 6.28), phs: rand(0.015, 0.035), amp: rand(0.2, 0.8),
          color: pick(tpl.ambient), shape: i % 7 === 0 ? 'heart' : 'petal', alpha: rand(0.5, 0.95), major: true,
        })
        spark(12)
      } else if (template === 'butterfly') {
        for (let i = 0; i < 11; i++) {
          const dir = Math.random() < 0.5 ? 1 : -1
          out.push({
            x: dir === 1 ? rand(-W() * 0.3, W()) : rand(0, W() * 1.3), y: rand(H() * 0.1, H() * 0.95),
            vx: dir * rand(0.5, 1.1), vy: 0, size: rand(9, 16), rot: 0, vr: 0,
            ph: rand(0, 6.28), phs: rand(0.025, 0.05), amp: rand(18, 42),
            color: pick(tpl.ambient), shape: 'butterfly', alpha: rand(0.7, 1), major: true,
          })
        }
        spark(14)
      } else {
        spark(34)
        for (let i = 0; i < 10; i++) out.push({
          x: rand(0, W()), y: rand(0, H()), vx: 0, vy: 0, size: rand(5, 11), rot: 0, vr: 0,
          ph: rand(0, 6.28), phs: rand(0.02, 0.05), amp: 0, color: pick(tpl.ambient), shape: 'sparkle', alpha: 1, major: true,
        })
      }
      return out
    }

    const parts = make(true)
    const shoots: Shoot[] = []
    let raf = 0
    let last = 0
    let nextShoot = 60
    let shown = 0 // mức hiển thị hiện tại, tiến dần về `level.current` cho mượt

    const tick = (t: number) => {
      const dt = Math.min(2.5, last ? (t - last) / 16.67 : 1)
      last = t
      shown += (level.current - shown) * Math.min(1, 0.04 * dt)
      const { w, h, dpr } = dims
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      for (const p of parts) {
        p.ph += p.phs * dt
        let a = p.alpha
        if (p.shape === 'sparkle') {
          a = (0.15 + Math.abs(Math.sin(p.ph)) * 0.85) * (p.major ? shown : 0.55 + shown * 0.45)
        } else {
          a = p.alpha * shown
          if (template === 'butterfly') {
            p.x += p.vx * dt
            p.y += Math.sin(p.ph) * 0.8 * dt
            if (p.vx > 0 && p.x > w + 50) { p.x = -50; p.y = rand(h * 0.1, h * 0.95) }
            if (p.vx < 0 && p.x < -50) { p.x = w + 50; p.y = rand(h * 0.1, h * 0.95) }
          } else {
            p.y += p.vy * dt
            p.x += (p.vx + Math.sin(p.ph) * p.amp) * dt
            p.rot += p.vr * dt
            if (p.y > h + 30) { p.y = -20; p.x = rand(0, w) }
          }
        }
        if (a <= 0.01) continue
        ctx.save()
        ctx.globalAlpha = Math.min(1, a)
        ctx.fillStyle = p.color
        ctx.translate(p.x, p.y)
        if (p.shape === 'butterfly') {
          ctx.scale(p.vx > 0 ? 1 : -1, 1)
          ctx.rotate(Math.sin(p.ph) * 0.25)
          drawShape(ctx, 'butterfly', p.size, 0.35 + 0.65 * Math.abs(Math.sin(p.ph * 4.5)))
        } else if (p.shape === 'sparkle') {
          drawShape(ctx, 'sparkle', p.size * (0.6 + 0.4 * Math.abs(Math.sin(p.ph))))
        } else {
          // Xoay quanh trục dọc: cánh hoa lật nghiêng khi rơi.
          ctx.rotate(p.rot)
          ctx.scale(0.55 + 0.45 * Math.abs(Math.cos(p.ph * 0.8)), 1)
          drawShape(ctx, p.shape, p.size)
        }
        ctx.restore()
      }

      // Sao băng (chỉ mẫu "Ngôi sao", khi thiệp đã mở)
      if (template === 'star' && shown > 0.5) {
        nextShoot -= dt
        if (nextShoot <= 0) {
          shoots.push({ x: rand(w * 0.2, w), y: rand(0, h * 0.4), vx: -rand(5, 8), vy: rand(2.5, 4), life: 1 })
          nextShoot = rand(70, 150)
        }
      }
      for (let i = shoots.length - 1; i >= 0; i--) {
        const s = shoots[i]
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= 0.022 * dt
        if (s.life <= 0) { shoots.splice(i, 1); continue }
        const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 9, s.y - s.vy * 9)
        g.addColorStop(0, `rgba(255,244,196,${s.life})`)
        g.addColorStop(1, 'rgba(255,244,196,0)')
        ctx.strokeStyle = g
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 9, s.y - s.vy * 9); ctx.stroke()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize) }
  }, [template])

  return <canvas ref={cvRef} className="gm-fx gm-fx-back" aria-hidden="true" />
}
