import { CSSProperties, KeyboardEvent, ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { getTemplate, templateVars, type TemplateId } from '../templates'
import { AmbientCanvas } from './AmbientCanvas'
import { BurstApi, BurstCanvas } from './BurstCanvas'
import { CornerOrnament, DiamondDivider, EnvBack, EnvFlapFaces, EnvPocket } from './EnvelopeArt'
import { SplitText, countUnits } from './SplitText'
import { TemplateGlyph } from './TemplateGlyph'

export interface SceneCard {
  recipient: string
  message: string
  sender: string
  template: TemplateId
}

/**
 * Các pha của cảnh mở thiệp:
 *  closed   — phong thư đóng, chờ chạm
 *  cracking — tem sáp vỡ đôi, nắp mở ra, ánh sáng toả lên
 *  rising   — tờ thiệp trượt dần ra khỏi miệng phong thư
 *  lift     — thiệp bung ra phía trước, phong thư chìm xuống
 *  revealed — thiệp đã yên vị, chữ hiện lần lượt, thiệp nghiêng nhẹ theo con trỏ
 */
type Phase = 'closed' | 'cracking' | 'rising' | 'lift' | 'revealed'

interface Props {
  card: SceneCard
  /** Hiện bên dưới thiệp sau khi chữ hiện xong (vd khung "Tạo thiệp của bạn"). */
  afterReveal?: ReactNode
  /** Tự mở sau khoảng này (ms); bỏ trống = chờ người dùng chạm. */
  autoOpenMs?: number
}

const LOGO = '/gm-logo.png'

function useDims(envRef: React.RefObject<HTMLElement>, cardRef: React.RefObject<HTMLElement>) {
  const [d, setD] = useState({ envH: 218, cardH: 440 })
  useLayoutEffect(() => {
    const measure = () => {
      const e = envRef.current?.offsetHeight
      const c = cardRef.current?.offsetHeight
      if (e && c) setD(p => (Math.abs(p.envH - e) > 0.5 || Math.abs(p.cardH - c) > 0.5 ? { envH: e, cardH: c } : p))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (envRef.current) ro.observe(envRef.current)
    if (cardRef.current) ro.observe(cardRef.current)
    return () => ro.disconnect()
  }, [envRef, cardRef])
  return d
}

function SealHalf({ side, open }: { side: 'l' | 'r'; open: boolean }) {
  const dir = side === 'l' ? -1 : 1
  return (
    <motion.div
      className={`gm-seal-half ${side}`}
      initial={false}
      animate={open ? { x: dir * 46, y: [0, -18, 130], rotate: dir * 38, opacity: [1, 1, 0] } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
      transition={open ? { duration: 0.95, ease: 'easeIn', times: [0, 0.25, 1] } : { duration: 0 }}
    >
      <span className="gm-seal-face"><img src={LOGO} alt={side === 'l' ? 'Golden Memories' : ''} /></span>
    </motion.div>
  )
}

/**
 * Cảnh mở thiệp: chạm phong thư → tem sáp vỡ đôi → nắp mở 3D, ánh sáng toả lên → tờ thiệp trượt ra khỏi phong thư →
 * bung ra phía trước, chữ hiện lần lượt, thiệp nghiêng nhẹ theo con trỏ. Tự chứa lớp nền động (AmbientCanvas) và
 * lớp pháo hoa (BurstCanvas). Người bật "giảm chuyển động" thấy thiệp mở ngay, không có hoạt ảnh.
 */
export function EnvelopeScene({ card, afterReveal, autoOpenMs }: Props) {
  const tpl = getTemplate(card.template)
  const reduce = useReducedMotion() ?? false
  const [phase, setPhase] = useState<Phase>('closed')
  const [flapBehind, setFlapBehind] = useState(false)
  const burst = useRef<BurstApi>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const envRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const timers = useRef<number[]>([])
  const { envH, cardH } = useDims(envRef, cardRef)

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  const opened = phase !== 'closed'
  const sunk = phase === 'lift' || phase === 'revealed'
  const settled = phase === 'revealed'
  const cardStage: 'in' | 'peek' | 'final' = sunk ? 'final' : phase === 'rising' ? 'peek' : 'in'
  const dur = (s: number) => (reduce ? 0 : s)

  // ── Điểm bắn pháo hoa ──────────────────────────────────────────────────────────────────────────
  const envTop = () => {
    const r = envRef.current?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top } : null
  }
  const stageCenter = () => {
    const r = stageRef.current?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null
  }

  const reset = useCallback(() => {
    clearTimers()
    burst.current?.clear()
    setFlapBehind(false)
    setPhase('closed')
  }, [])

  const open = useCallback(() => {
    if (phase !== 'closed') return
    if (reduce) { setFlapBehind(true); setPhase('revealed'); return }
    setPhase('cracking')
    const seal = stageRef.current?.querySelector('.gm-seal')?.getBoundingClientRect()
    if (seal) burst.current?.burst(seal.left + seal.width / 2, seal.top + seal.height / 2, 26, 3.4)
    later(() => setFlapBehind(true), 620)
    later(() => setPhase('rising'), 800)
    // Bụi sáng bay lên từ miệng phong thư trong lúc tờ thiệp trượt ra
    for (let k = 0; k < 9; k++) {
      later(() => {
        const t = envTop()
        if (t) burst.current?.burst(t.x, t.y + 30, 4, 2.2, { angle: -Math.PI / 2, spread: 1.3, gravity: -0.015 })
      }, 900 + k * 120)
    }
    later(() => {
      setPhase('lift')
      const c = stageCenter()
      if (c) burst.current?.burst(c.x, c.y, 64, 7)
    }, 1950)
    later(() => {
      setPhase('revealed')
      const c = stageCenter()
      if (!c) return
      burst.current?.burst(c.x - c.w * 0.32, c.y - c.h * 0.1, 28, 5)
      burst.current?.burst(c.x + c.w * 0.32, c.y - c.h * 0.1, 28, 5)
    }, 2450)
  }, [phase, reduce])

  useEffect(() => () => clearTimers(), [])
  useEffect(() => { reset() }, [card.template, card.recipient, card.message, reset])
  useEffect(() => {
    if (autoOpenMs == null) return
    const id = window.setTimeout(open, autoOpenMs)
    return () => clearTimeout(id)
  }, [autoOpenMs, open])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() }
  }

  // ── Thiệp nghiêng nhẹ theo con trỏ (và tự đung đưa khi không có con trỏ) ───────────────────────────
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const tiltX = useSpring(useTransform(py, v => -v * 6), { stiffness: 70, damping: 14 })
  const tiltY = useSpring(useTransform(px, v => v * 9), { stiffness: 70, damping: 14 })
  const glare = useTransform(tiltY, [-9, 9], ['-40%', '40%'])
  const lastPointer = useRef(0)
  useEffect(() => {
    if (!settled || reduce) return
    const onMove = (e: PointerEvent) => {
      lastPointer.current = performance.now()
      px.set((e.clientX / window.innerWidth - 0.5) * 2)
      py.set((e.clientY / window.innerHeight - 0.5) * 2)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [settled, reduce, px, py])
  useAnimationFrame(t => {
    if (!settled || reduce || performance.now() - lastPointer.current < 2500) return
    px.set(Math.sin(t / 2300) * 0.5)
    py.set(Math.cos(t / 3100) * 0.4)
  })

  // ── Thời gian hiện chữ (giây, tính từ lúc thiệp yên vị) ─────────────────────────────────────────────
  const timing = useMemo(() => {
    const k = reduce ? 0 : 1
    const nameLen = countUnits(card.recipient, 'chars')
    const nameStep = Math.min(0.05, 1.3 / Math.max(1, nameLen)) * k
    const words = countUnits(card.message, 'words')
    const msgStep = Math.min(0.06, 2.0 / Math.max(1, words)) * k
    const to = 0.1 * k
    const name = 0.35 * k
    const divider = name + nameLen * nameStep + 0.1 * k
    const msg = divider + 0.4 * k
    const from = msg + words * msgStep + 0.35 * k
    const hearts = from + 0.35 * k
    const brand = hearts + 0.3 * k
    return { nameStep, msgStep, to, name, divider, msg, from, hearts, brand, total: brand + 0.6 * k }
  }, [card.recipient, card.message, reduce])

  const fadeIn = (delay: number) => ({
    initial: false as const,
    animate: settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 },
    transition: settled ? { delay, duration: dur(0.6), ease: 'easeOut' as const } : { duration: 0.15 },
  })

  // ── Chuyển động chung của mọi lớp phong thư (nổi nhẹ khi đóng, chìm xuống khi thiệp bung ra) ─────────────
  const floating = phase === 'closed' && !reduce
  const layer = {
    initial: { opacity: 0 },
    animate: sunk
      ? { y: 90, scale: 0.85, opacity: 0, rotate: 0 }
      : floating
        ? { y: [0, -8, 0], rotate: [0, 0.5, 0], scale: 1, opacity: 1 }
        : { y: 0, rotate: 0, scale: 1, opacity: 1 },
    transition: sunk
      ? { duration: dur(0.9), ease: [0.5, 0, 0.3, 1] as [number, number, number, number] }
      : floating
        ? { duration: 4, repeat: Infinity, ease: 'easeInOut' as const, opacity: { duration: 0.6 } }
        : { duration: dur(0.3) },
  }

  // ── Vị trí tờ thiệp: nằm trong phong thư → trượt ra → bung ra giữa màn hình ─────────────────────────────
  // transform-origin là mép trên nên `y` chính là vị trí mép trên so với tâm khung.
  const radius = (n: number) => `round ${n}px`
  const pose = {
    in:    { y: -0.2 * envH + cardH / 2, scale: 0.8, rotate: 0, clipPath: `inset(0px 0px ${Math.max(0, cardH - 170)}px 0px ${radius(14)})` },
    peek:  { y: -0.86 * envH + cardH / 2, scale: 0.8, rotate: -2, clipPath: `inset(0px 0px ${cardH * 0.4}px 0px ${radius(14)})` },
    final: { y: 0, scale: 1, rotate: 0, clipPath: `inset(0px 0px 0px 0px ${radius(20)})` },
  }[cardStage]
  const poseTransition = {
    in: { duration: 0 },
    peek: { duration: dur(1.1), ease: [0.22, 0.8, 0.25, 1] as [number, number, number, number] },
    final: { type: 'spring' as const, stiffness: 62, damping: 14, mass: 1.15 },
  }[cardStage]

  const vars = useMemo(() => templateVars(tpl) as CSSProperties, [tpl])
  const sparks = useMemo(() => Array.from({ length: 16 }, () => ({
    x: Math.random() * 100, y: Math.random() * 100, s: 2 + Math.random() * 3, t: 1.6 + Math.random() * 3, d: -Math.random() * 4,
  })), [])

  return (
    <div className="gm-scene-root" style={vars}>
      <AmbientCanvas template={card.template} intensity={reduce ? 0 : settled ? 1 : sunk ? 0.8 : 0.25} />
      <BurstCanvas ref={burst} template={card.template} />

      <div className="gm-stage" ref={stageRef} data-phase={phase}>
        <div className="gm-glow" />
        <div className="gm-rays" />
        <div className="gm-sparks" aria-hidden="true">
          {sparks.map((s, i) => (
            <span key={i} className="gm-spark" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDuration: `${s.t}s`, animationDelay: `${s.d}s` }} />
          ))}
        </div>

        {/* ── Các lớp phong thư (cùng một ngữ cảnh xếp chồng để tờ thiệp chen vào giữa được) ── */}
        <motion.div className="gm-layer gm-floor" style={{ zIndex: 0 }} {...layer} aria-hidden="true" />

        <motion.div ref={envRef} className="gm-layer" style={{ zIndex: 1 }} {...layer} aria-hidden="true">
          <div className="gm-env-shadow" />
          <EnvBack />
        </motion.div>

        <motion.div className="gm-layer" style={{ zIndex: 2 }} {...layer} aria-hidden="true">
          <motion.div
            className="gm-beam"
            initial={false}
            animate={opened && !sunk ? { opacity: [0, 0.95, 0.55] } : { opacity: 0 }}
            transition={opened && !sunk ? { duration: dur(1.4), times: [0, 0.4, 1] } : { duration: dur(0.5) }}
          />
        </motion.div>

        <motion.div className="gm-layer" style={{ zIndex: flapBehind ? 2 : 6 }} {...layer} aria-hidden="true">
          <motion.div
            className="gm-flap"
            style={{ transformPerspective: 900, transformOrigin: '50% 0%' }}
            initial={false}
            animate={{ rotateX: opened ? 180 : 0 }}
            transition={{ duration: dur(0.95), delay: opened ? dur(0.15) : 0, ease: [0.3, 0.7, 0.2, 1] }}
          >
            <EnvFlapFaces />
          </motion.div>
        </motion.div>

        {/* Tờ thiệp */}
        <motion.div
          className="gm-card-halo"
          style={{ height: cardH }}
          initial={false}
          animate={{ opacity: settled ? 1 : 0 }}
          transition={{ duration: dur(1.2) }}
          aria-hidden="true"
        />
        <motion.article
          ref={cardRef}
          className="gm-card"
          aria-hidden={!settled}
          initial={false}
          animate={pose}
          transition={poseTransition}
          style={{ zIndex: sunk ? 8 : 3, transformOrigin: '50% 0%', transformPerspective: 1100, rotateX: tiltX, rotateY: tiltY, pointerEvents: settled ? 'auto' : 'none' }}
        >
          <div className="gm-card-bar" />
          {(['tl', 'tr', 'bl', 'br'] as const).map(c => <span key={c} className={`gm-corner ${c}`}><CornerOrnament /></span>)}
          <img src={LOGO} alt="" className="gm-card-watermark" aria-hidden="true" />
          <div className="gm-card-glyph"><TemplateGlyph id={card.template} color={tpl.accent} size={46} /></div>
          <div className="gm-card-body">
            <motion.p className="gm-card-to" {...fadeIn(timing.to)}>Kính gửi</motion.p>
            <h2 className="gm-card-recipient" aria-label={card.recipient}>
              <SplitText text={card.recipient} on={settled} start={timing.name} step={timing.nameStep} by="chars" blur />
            </h2>
            <motion.span
              className="gm-card-divider"
              initial={false}
              animate={settled ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0.2 }}
              transition={settled ? { delay: timing.divider, duration: dur(0.7) } : { duration: 0.15 }}
            ><DiamondDivider /></motion.span>
            <p className="gm-card-message" aria-label={card.message}>
              <SplitText text={card.message} on={settled} start={timing.msg} step={timing.msgStep} by="words" />
            </p>
            <motion.p className="gm-card-from" {...fadeIn(timing.from)}>— Từ <strong>{card.sender}</strong> —</motion.p>
            <motion.div className="gm-card-hearts" {...fadeIn(timing.hearts)}>
              <motion.svg
                viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"
                animate={settled && !reduce ? { scale: [1, 1.25, 1, 1.15, 1] } : { scale: 1 }}
                transition={{ duration: 1.5, repeat: settled && !reduce ? Infinity : 0, repeatDelay: 0.7, delay: timing.hearts + 0.8 }}
              >
                <path fill={tpl.accent} d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.6 6.6 4.6c2 0 3.5 1.1 5.4 3.2 1.9-2.1 3.4-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21Z" />
              </motion.svg>
            </motion.div>
          </div>
          <motion.div className="gm-card-brand" {...fadeIn(timing.brand)}>
            <img src={LOGO} alt="" /><span>Gửi qua Golden Memories</span>
          </motion.div>
          <motion.span className="gm-card-glare" aria-hidden="true" style={{ x: glare }} />
          <motion.span
            className="gm-card-shine"
            aria-hidden="true"
            initial={{ x: '-130%' }}
            animate={sunk && !reduce ? { x: '130%' } : { x: '-130%' }}
            transition={sunk ? { duration: 1.5, delay: 0.5, ease: 'easeOut' } : { duration: 0 }}
          />
        </motion.article>

        <motion.div className="gm-layer" style={{ zIndex: 4 }} {...layer} aria-hidden="true">
          <EnvPocket />
          <div className="gm-pocket-clip"><span className="gm-gleam" /></div>
          <div className="gm-env-to"><small>Dành tặng</small><span>{card.recipient}</span></div>
        </motion.div>

        <motion.div className="gm-layer" style={{ zIndex: 7 }} {...layer} aria-hidden="true">
          <div className="gm-seal-pos">
            <motion.div
              className="gm-seal"
              animate={phase === 'closed' && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
              transition={phase === 'closed' && !reduce ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
            >
              {phase === 'closed' && !reduce && <><span className="gm-ripple" /><span className="gm-ripple d2" /></>}
              <SealHalf side="l" open={opened} />
              <SealHalf side="r" open={opened} />
            </motion.div>
          </div>
        </motion.div>

        {/* Vùng bấm (đặt trên cùng của phong thư, dưới thiệp khi thiệp đã bung ra) */}
        <button
          type="button"
          className="gm-layer gm-hit"
          style={{ zIndex: 7 }}
          aria-label="Chạm để mở thiệp"
          tabIndex={opened ? -1 : 0}
          onClick={open}
          onKeyDown={onKey}
          disabled={opened}
        />
        <motion.p
          className="gm-hint"
          initial={false}
          animate={opened ? { opacity: 0 } : reduce ? { opacity: 1 } : { opacity: [1, 0.55, 1], y: [0, 4, 0] }}
          transition={opened ? { duration: 0.3 } : { duration: 2, repeat: reduce ? 0 : Infinity }}
        >
          ✧ <b>Chạm vào phong thư</b> để mở thiệp ✧
        </motion.p>
      </div>

      <motion.div
        className="gm-after"
        initial={false}
        animate={settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={{ duration: dur(0.6), delay: settled ? Math.min(timing.total, 7) : 0 }}
        style={{ pointerEvents: settled ? 'auto' : 'none' }}
        aria-hidden={!settled}
      >
        <button type="button" className="gm-replay" onClick={reset} tabIndex={settled ? 0 : -1}>↻ Mở lại phong thư</button>
        {afterReveal}
      </motion.div>
    </div>
  )
}
