import { CSSProperties, KeyboardEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { getTemplate, templateVars, type TemplateId } from '../templates'
import { AmbientCanvas } from './AmbientCanvas'
import { BurstApi, BurstCanvas } from './BurstCanvas'
import { TemplateGlyph } from './TemplateGlyph'

export interface SceneCard {
  recipient: string
  message: string
  sender: string
  template: TemplateId
}

type Phase = 'closed' | 'opening' | 'peek' | 'revealed'

interface Props {
  card: SceneCard
  /** Hiện bên dưới thiệp sau khi mở xong (vd khung "Tạo thiệp của bạn"). */
  afterReveal?: ReactNode
  /** Tự mở sau khoảng này (ms) — dùng cho bản xem thử; bỏ trống = chờ người dùng chạm. */
  autoOpenMs?: number
}

const LOGO = '/gm-logo.png'

// Thiệp bung ra rồi các dòng chữ hiện lần lượt (variants lan xuống mọi motion con).
const cardVariants: Variants = {
  hide: { opacity: 0, y: '-6%', scale: 0.5, rotate: -3, transition: { duration: 0.35 } },
  show: {
    opacity: 1, y: 0, scale: 1, rotate: 0,
    transition: { type: 'spring', stiffness: 85, damping: 14, mass: 1.1, when: 'beforeChildren', delayChildren: 0.5, staggerChildren: 0.28 },
  },
}
const itemVariants: Variants = {
  hide: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } },
}

/**
 * Cảnh mở thiệp: chạm phong thư → tem (logo) bật ra → nắp mở 3D → tờ thư trồi lên → thiệp bung ra kèm pháo hoa.
 * Tự chứa: có lớp nền động (AmbientCanvas) và lớp pháo hoa (BurstCanvas) riêng. Người bật "giảm chuyển động"
 * thấy thiệp mở ngay, không có hoạt ảnh.
 */
export function EnvelopeScene({ card, afterReveal, autoOpenMs }: Props) {
  const tpl = getTemplate(card.template)
  const reduce = useReducedMotion() ?? false
  const [phase, setPhase] = useState<Phase>('closed')
  const [flapBehind, setFlapBehind] = useState(false)
  const burst = useRef<BurstApi>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sealRef = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  const reset = useCallback(() => {
    clearTimers()
    burst.current?.clear()
    setFlapBehind(false)
    setPhase('closed')
  }, [])

  const open = useCallback(() => {
    if (phase !== 'closed') return
    if (reduce) { setFlapBehind(true); setPhase('revealed'); return }
    setPhase('opening')
    const seal = sealRef.current?.getBoundingClientRect()
    if (seal) burst.current?.burst(seal.left + seal.width / 2, seal.top + seal.height / 2, 22, 3.2)
    later(() => setFlapBehind(true), 400)
    later(() => setPhase('peek'), 650)
    later(() => {
      setPhase('revealed')
      const r = stageRef.current?.getBoundingClientRect()
      if (r) burst.current?.burst(r.left + r.width / 2, r.top + r.height / 2, 64, 7)
    }, 1650)
    later(() => {
      const r = stageRef.current?.getBoundingClientRect()
      if (!r) return
      burst.current?.burst(r.left + r.width * 0.2, r.top + r.height * 0.45, 30, 5)
      burst.current?.burst(r.left + r.width * 0.8, r.top + r.height * 0.45, 30, 5)
    }, 2300)
  }, [phase, reduce])

  useEffect(() => () => clearTimers(), [])
  // Đổi thiệp (vd chuyển từ thiệp này sang thiệp khác) → quay về trạng thái đóng.
  useEffect(() => { reset() }, [card.template, card.recipient, card.message, reset])
  useEffect(() => {
    if (autoOpenMs == null) return
    const id = window.setTimeout(open, autoOpenMs)
    return () => clearTimeout(id)
  }, [autoOpenMs, open])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() }
  }

  const vars = useMemo(() => templateVars(tpl) as CSSProperties, [tpl])
  const sparks = useMemo(() => Array.from({ length: 16 }, () => ({
    x: Math.random() * 100, y: Math.random() * 100, s: 2 + Math.random() * 3, t: 1.6 + Math.random() * 3, d: -Math.random() * 4,
  })), [])
  const opened = phase !== 'closed'
  const revealed = phase === 'revealed'
  const dur = (s: number) => (reduce ? 0 : s)

  return (
    <div className="gm-scene-root" style={vars}>
      <AmbientCanvas template={card.template} intensity={reduce ? 0 : revealed ? 1 : 0.25} />
      <BurstCanvas ref={burst} template={card.template} />

      <div className="gm-stage" ref={stageRef} data-phase={phase}>
        <div className="gm-glow" />
        <div className="gm-rays" />
        <div className="gm-sparks" aria-hidden="true">
          {sparks.map((s, i) => (
            <span key={i} className="gm-spark" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDuration: `${s.t}s`, animationDelay: `${s.d}s` }} />
          ))}
        </div>

        {/* PHONG THƯ */}
        <motion.div
          className="gm-env-btn"
          role="button"
          tabIndex={revealed ? -1 : 0}
          aria-label="Chạm để mở thiệp"
          aria-hidden={revealed}
          onClick={open}
          onKeyDown={onKey}
          animate={revealed ? { y: 70, scale: 0.8, opacity: 0 } : { y: 0, scale: 1, opacity: 1 }}
          transition={{ duration: dur(0.8), ease: [0.5, 0, 0.3, 1] }}
          style={{ pointerEvents: phase === 'closed' ? 'auto' : 'none' }}
        >
          <motion.div
            className="gm-env"
            animate={phase === 'closed' && !reduce ? { y: [0, -8, 0], rotate: [0, 0.5, 0] } : { y: 0, rotate: 0 }}
            transition={phase === 'closed' && !reduce ? { duration: 4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
          >
            <div className="gm-env-back" />
            <motion.div
              className="gm-env-paper"
              animate={{ y: phase === 'peek' || revealed ? '-58%' : '0%' }}
              transition={{ duration: dur(1), ease: [0.25, 0.8, 0.25, 1] }}
            >
              <i /><i /><i />
              <img src={LOGO} alt="" className="gm-env-paper-logo" />
            </motion.div>
            <motion.div
              className="gm-env-flap"
              style={{ zIndex: flapBehind ? 1 : 6, transformPerspective: 900, transformOrigin: '50% 0%' }}
              animate={{ rotateX: opened ? 180 : 0 }}
              transition={{ duration: dur(0.95), ease: [0.3, 0.7, 0.2, 1] }}
            >
              <div className="gm-flap-face gm-flap-out" />
              <div className="gm-flap-face gm-flap-in" />
            </motion.div>
            <div className="gm-env-pocket"><i className="gm-pk-l" /><i className="gm-pk-r" /><i className="gm-pk-b" /></div>
            <div className="gm-env-to"><small>Dành tặng</small><span>{card.recipient}</span></div>
            <motion.div
              ref={sealRef}
              className="gm-seal"
              animate={
                opened
                  ? { scale: [1, 1.35, 0.2], rotate: [0, -12, 40], opacity: [1, 1, 0], y: [0, 0, -40] }
                  : reduce ? { scale: 1 } : { scale: [1, 1.1, 1] }
              }
              transition={
                opened
                  ? { duration: dur(0.65), ease: 'easeIn', times: [0, 0.35, 1] }
                  : { duration: 2.2, repeat: reduce ? 0 : Infinity, ease: 'easeInOut' }
              }
            >
              <img src={LOGO} alt="Golden Memories" />
            </motion.div>
          </motion.div>
          <div className="gm-ground" />
          <motion.p
            className="gm-hint"
            animate={opened ? { opacity: 0 } : reduce ? { opacity: 1 } : { opacity: [1, 0.55, 1], y: [0, 4, 0] }}
            transition={opened ? { duration: 0.3 } : { duration: 2, repeat: reduce ? 0 : Infinity }}
          >
            ✧ <b>Chạm vào phong thư</b> để mở thiệp ✧
          </motion.p>
        </motion.div>

        {/* THIỆP */}
        <motion.article
          className="gm-card"
          aria-hidden={!revealed}
          variants={cardVariants}
          initial={false}
          animate={revealed ? 'show' : 'hide'}
          style={{ pointerEvents: revealed ? 'auto' : 'none' }}
        >
          <div className="gm-card-bar" />
          <motion.div className="gm-card-glyph" variants={itemVariants}>
            <TemplateGlyph id={card.template} color={tpl.accent} size={44} />
          </motion.div>
          <div className="gm-card-body">
            <motion.p className="gm-card-to" variants={itemVariants}>Kính gửi</motion.p>
            <motion.h2 className="gm-card-recipient" variants={itemVariants}>{card.recipient}</motion.h2>
            <motion.span className="gm-card-divider" variants={{ hide: { opacity: 0, scaleX: 0 }, show: { opacity: 1, scaleX: 1, transition: { duration: 0.7 } } }} />
            <motion.p className="gm-card-message" variants={itemVariants}>{card.message}</motion.p>
            <motion.p className="gm-card-from" variants={itemVariants}>— Từ <strong>{card.sender}</strong> —</motion.p>
            <motion.div className="gm-card-hearts" variants={itemVariants}>
              <motion.svg
                viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"
                animate={revealed && !reduce ? { scale: [1, 1.25, 1, 1.15, 1] } : { scale: 1 }}
                transition={{ duration: 1.5, repeat: revealed && !reduce ? Infinity : 0, repeatDelay: 0.7, delay: 3 }}
              >
                <path fill={tpl.accent} d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.6 6.6 4.6c2 0 3.5 1.1 5.4 3.2 1.9-2.1 3.4-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21Z" />
              </motion.svg>
            </motion.div>
          </div>
          <motion.div className="gm-card-brand" variants={itemVariants}>
            <img src={LOGO} alt="" />
            <span>Gửi qua Golden Memories</span>
          </motion.div>
          <motion.span
            className="gm-card-shine"
            aria-hidden="true"
            initial={{ x: '-130%' }}
            animate={revealed && !reduce ? { x: '130%' } : { x: '-130%' }}
            transition={revealed ? { duration: 1.5, delay: 0.6, ease: 'easeOut' } : { duration: 0 }}
          />
        </motion.article>
      </div>

      <motion.div
        className="gm-after"
        initial={false}
        animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={{ duration: dur(0.6), delay: revealed ? dur(2.6) : 0 }}
        style={{ pointerEvents: revealed ? 'auto' : 'none' }}
        aria-hidden={!revealed}
      >
        <button type="button" className="gm-replay" onClick={reset} tabIndex={revealed ? 0 : -1}>↻ Mở lại phong thư</button>
        {afterReveal}
      </motion.div>
    </div>
  )
}
