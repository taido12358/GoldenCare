import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { getTemplate, type TemplateId } from '../templates'
import { drawShape, fitCanvas, pick, rand, type Shape } from './fx'

export interface BurstOpts {
  /** Hướng chính (radian; 0 = sang phải, -π/2 = lên trên). Bỏ trống = toả đều mọi hướng. */
  angle?: number
  /** Độ rộng của chùm quanh `angle` (radian). */
  spread?: number
  /** Trọng lực (mặc định 0.07–0.12); số nhỏ/âm = bay lên như bụi sáng. */
  gravity?: number
}

export interface BurstApi {
  /** Bắn một loạt hạt toả ra từ (x, y) theo toạ độ màn hình. */
  burst: (x: number, y: number, count: number, power: number, opts?: BurstOpts) => void
  clear: () => void
}

interface P {
  x: number; y: number; vx: number; vy: number; g: number
  age: number; max: number; size: number; rot: number; vr: number
  color: string; shape: Shape
}

/** Lớp pháo hoa nằm TRÊN nội dung (pointer-events: none): hạt sáng, tim, cánh hoa, giấy kim tuyến. */
export const BurstCanvas = forwardRef<BurstApi, { template: TemplateId }>(function BurstCanvas({ template }, ref) {
  const cvRef = useRef<HTMLCanvasElement>(null)
  const parts = useRef<P[]>([])
  const raf = useRef(0)
  const colors = useRef<string[]>(getTemplate(template).confetti)
  colors.current = getTemplate(template).confetti
  const dims = useRef({ w: 0, h: 0, dpr: 1 })
  const last = useRef(0)

  const loop = useRef((t: number) => {
    const cv = cvRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const dt = Math.min(2.5, last.current ? (t - last.current) / 16.67 : 1)
    last.current = t
    const { w, h, dpr } = dims.current
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    parts.current = parts.current.filter(p => p.age < p.max)
    for (const p of parts.current) {
      p.age += dt
      p.vx *= Math.pow(0.985, dt)
      p.vy = p.vy * Math.pow(0.985, dt) + p.g * dt
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt
      ctx.save()
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.max)
      ctx.fillStyle = p.color
      ctx.translate(p.x, p.y)
      if (p.shape === 'dot') ctx.globalCompositeOperation = 'lighter'
      else ctx.rotate(p.shape === 'heart' ? p.rot * 0.25 : p.rot)
      drawShape(ctx, p.shape, p.size)
      ctx.restore()
    }
    if (parts.current.length) raf.current = requestAnimationFrame(loop.current)
    else { raf.current = 0; last.current = 0; ctx.clearRect(0, 0, w, h) }
  })

  useEffect(() => {
    const cv = cvRef.current
    if (!cv) return
    const onResize = () => { dims.current = fitCanvas(cv) }
    onResize()
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(raf.current); raf.current = 0 }
  }, [])

  useImperativeHandle(ref, () => ({
    burst(x, y, count, power, opts) {
      for (let i = 0; i < count; i++) {
        const a = opts?.angle === undefined ? rand(0, Math.PI * 2) : opts.angle + rand(-0.5, 0.5) * (opts.spread ?? 1)
        const v = rand(0.35, 1) * power
        const k = Math.random()
        parts.current.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opts?.angle === undefined ? power * 0.25 : 0),
          g: opts?.gravity ?? rand(0.07, 0.12),
          age: 0, max: rand(70, 130), size: rand(3, 8), rot: rand(0, 6.28), vr: rand(-0.15, 0.15),
          color: pick(colors.current),
          shape: k < 0.28 ? 'heart' : k < 0.5 ? 'petal' : k < 0.78 ? 'dot' : k < 0.9 ? 'sparkle' : 'rect',
        })
      }
      if (!raf.current) raf.current = requestAnimationFrame(loop.current)
    },
    clear() {
      parts.current = []
      cancelAnimationFrame(raf.current); raf.current = 0; last.current = 0
      const cv = cvRef.current
      cv?.getContext('2d')?.clearRect(0, 0, cv.width, cv.height)
    },
  }), [])

  return <canvas ref={cvRef} className="gm-fx gm-fx-top" aria-hidden="true" />
})
