import { CSSProperties, KeyboardEvent, ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MotionConfig, animate, motion, useAnimationFrame, useMotionValue, useSpring, useTransform } from 'framer-motion'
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
 * Các pha của cảnh mở thiệp (mô phỏng đúng cách một phong thư + thiệp gập đôi hoạt động):
 *  closed   — phong thư đóng, tem sáp dính trên mũi nắp
 *  cracking — tem nứt và vỡ thành mảnh, phong thư khẽ rung, nắp bật lên rồi nảy nhẹ trước khi nằm ngửa (mang theo tem)
 *  rising   — thiệp gập đôi được rút lên khỏi miệng phong thư
 *  lift     — thiệp rời phong thư, tiến về phía người xem; phong thư chìm xuống
 *  unfold   — nửa trên của thiệp lật lên quanh nếp gấp như mở một cuốn sách
 *  revealed — thiệp mở hẳn, chữ hiện lần lượt, thiệp nghiêng nhẹ theo con trỏ
 */
type Phase = 'closed' | 'cracking' | 'rising' | 'lift' | 'unfold' | 'revealed'

interface Props {
  card: SceneCard
  /** Hiện bên dưới thiệp sau khi chữ hiện xong (vd khung "Tạo thiệp của bạn"). */
  afterReveal?: ReactNode
  /** Tự mở sau khoảng này (ms); bỏ trống = chờ người dùng chạm. */
  autoOpenMs?: number
}

const LOGO = '/gm-logo.png'

/** Lời chúc dài được chia (theo câu) cho hai nửa thiệp để hai nửa cao gần bằng nhau và đọc liền qua nếp gấp. */
function splitMessage(msg: string): [string, string] {
  const text = msg.trim()
  if (text.length <= 170) return ['', text]
  const target = Math.round(text.length * 0.52)
  let best = -1
  let bestScore = Infinity
  for (let i = 0; i < text.length - 1; i++) {
    const ch = text[i]
    const sentence = '.!?…\n'.includes(ch)
    const comma = ',;'.includes(ch)
    if (!sentence && !comma && ch !== ' ') continue
    const score = Math.abs(i + 1 - target) + (sentence ? 0 : comma ? 25 : 60) // ưu tiên ngắt cuối câu
    if (score < bestScore) { bestScore = score; best = i + 1 }
  }
  if (best < 0) return ['', text]
  return [text.slice(0, best).trim(), text.slice(best).trim()]
}

/** Cỡ chữ lời chúc (px) giảm dần theo độ dài để thiệp không quá cao. */
function messageFontSize(len: number): number {
  return len <= 150 ? 18 : len <= 250 ? 17 : len <= 350 ? 16 : 15
}

/** Phần tử cuộn gần nhất (trang, hoặc khung xem thử toàn màn hình). */
function scrollerOf(el: HTMLElement | null): HTMLElement | Window {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return window
}

function useDims(envRef: React.RefObject<HTMLElement>, panelRef: React.RefObject<HTMLElement>) {
  const [d, setD] = useState({ envH: 218, panelH: 215 })
  useLayoutEffect(() => {
    const measure = () => {
      const e = envRef.current?.offsetHeight
      const p = panelRef.current?.offsetHeight
      if (e && p) setD(prev => (Math.abs(prev.envH - e) > 0.5 || Math.abs(prev.panelH - p) > 0.5 ? { envH: e, panelH: p } : prev))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (envRef.current) ro.observe(envRef.current)
    if (panelRef.current) ro.observe(panelRef.current)
    return () => ro.disconnect()
  }, [envRef, panelRef])
  return d
}

/** Nửa tem sáp (tem được cắt đôi theo chiều dọc để "nứt" khi mở). */
function SealHalf({ side, open }: { side: 'l' | 'r'; open: boolean }) {
  const dir = side === 'l' ? -1 : 1
  return (
    <motion.div
      className={`gm-seal-half ${side}`}
      initial={false}
      animate={open ? { x: dir * 6, y: 2, rotate: dir * 8 } : { x: 0, y: 0, rotate: 0 }}
      transition={open ? { duration: 0.35, ease: 'easeOut' } : { duration: 0 }}
    >
      <span className="gm-seal-face"><img src={LOGO} alt={side === 'l' ? 'Golden Memories' : ''} /></span>
    </motion.div>
  )
}

/**
 * Cảnh mở thiệp: chạm phong thư → tem sáp nứt, nắp lật lên mang theo tem, ánh sáng toả ra → thiệp gập đôi được rút ra
 * khỏi miệng phong thư (bị mép phong thư che và đổ bóng lên thiệp) → thiệp tiến về phía người xem, phong thư chìm xuống →
 * nửa trên của thiệp lật lên quanh nếp gấp, bóng đổ và ánh sáng đổi theo góc → chữ hiện lần lượt, thiệp nghiêng nhẹ theo
 * con trỏ. Tự chứa lớp nền động (AmbientCanvas) và lớp pháo hoa (BurstCanvas). Người bật "giảm chuyển động" thấy thiệp
 * mở ngay, không có hoạt ảnh.
 */
export function EnvelopeScene({ card, afterReveal, autoOpenMs }: Props) {
  const tpl = getTemplate(card.template)
  // Animation mở thiệp là trải nghiệm cốt lõi — luôn phát đầy đủ, bỏ qua OS "reduce motion"
  const reduce = false
  const [phase, setPhase] = useState<Phase>('closed')
  const [flapBehind, setFlapBehind] = useState(false)
  const burst = useRef<BurstApi>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const envRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { envH, panelH } = useDims(envRef, panelRef)

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  const opened = phase !== 'closed'
  const sunk = phase === 'lift' || phase === 'unfold' || phase === 'revealed'
  const settled = phase === 'revealed'
  const cardStage: 'in' | 'peek' | 'lift' = sunk ? 'lift' : phase === 'rising' ? 'peek' : 'in'
  const dur = (s: number) => (reduce ? 0 : s)

  // ── Góc xoay của nắp phong thư (0 = đóng, 180 = mở) và nếp gấp của thiệp (-180 = gập lại, 0 = mở phẳng) ────────
  const flapRot = useMotionValue(0)
  const foldRot = useMotionValue(-180)
  useEffect(() => {
    if (phase === 'closed') { flapRot.set(0); foldRot.set(-180); return }
    if (reduce) { flapRot.set(180); foldRot.set(0); return }
    if (phase === 'cracking') {
      // Nắp bật lên như một tờ giấy dày: lật nhanh qua phương thẳng đứng rồi nảy nhẹ trước khi nằm yên
      const c = animate(flapRot, 180, { type: 'spring', stiffness: 58, damping: 8.5, mass: 1, delay: 0.3 })
      return () => c.stop()
    }
    if (phase === 'unfold') {
      const c = animate(foldRot, 0, { type: 'spring', stiffness: 42, damping: 12, mass: 1.25 })
      return () => c.stop()
    }
  }, [phase, reduce, flapRot, foldRot])

  // Nắp đã qua phương thẳng đứng thì chuyển ra sau tờ thiệp (xếp lớp)
  useEffect(() => flapRot.on('change', v => { if (v >= 92) setFlapBehind(true) }), [flapRot])

  // Ánh sáng/bóng đổi theo góc: nắp sẫm dần khi lật đi, nửa thiệp sẫm khi dựng đứng, bóng của nó đổ xuống nửa dưới.
  const outShade = useTransform(flapRot, [0, 90], [0, 0.55])
  const inShade = useTransform(flapRot, [90, 180], [0.45, 0])
  const coverShade = useTransform(foldRot, [-180, -90], [0, 0.5])
  const innerShade = useTransform(foldRot, [-90, -20, 0], [0.55, 0.1, 0])
  const castOnLower = useTransform(foldRot, [-178, -135, -60, 0], [0, 0.5, 0.35, 0])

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
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0 }
  }, [])

  const open = useCallback(() => {
    if (phase !== 'closed') return
    if (!audioRef.current) {
      audioRef.current = new Audio('/music-loop.webm')
      audioRef.current.loop = true
      audioRef.current.volume = 0.5
    }
    audioRef.current.currentTime = 0
    audioRef.current.play().catch(() => {})
    if (reduce) { setFlapBehind(true); setPhase('revealed'); return }
    try { navigator.vibrate?.(18) } catch { /* thiết bị không hỗ trợ rung */ }
    setPhase('cracking')
    const seal = stageRef.current?.querySelector('.gm-seal')?.getBoundingClientRect()
    if (seal) burst.current?.burst(seal.left + seal.width / 2, seal.top + seal.height / 2, 14, 2.6)
    // Nắp còn lật (~1,3 s) rồi thiệp mới được rút ra
    later(() => setPhase('rising'), 1050)
    // Bụi sáng bay lên từ miệng phong thư trong lúc thiệp được rút ra
    for (let k = 0; k < 8; k++) {
      later(() => {
        const t = envTop()
        if (t) burst.current?.burst(t.x, t.y + 30, 4, 2.2, { angle: -Math.PI / 2, spread: 1.3, gravity: -0.015 })
      }, 1150 + k * 110)
    }
    later(() => setPhase('lift'), 2050)
    later(() => {
      setPhase('unfold')
      const c = stageCenter()
      if (c) burst.current?.burst(c.x, c.y - c.h * 0.1, 60, 7)
    }, 2850)
    later(() => {
      setPhase('revealed')
      const c = stageCenter()
      if (!c) return
      burst.current?.burst(c.x - c.w * 0.32, c.y - c.h * 0.1, 26, 5)
      burst.current?.burst(c.x + c.w * 0.32, c.y - c.h * 0.1, 26, 5)
    }, 3650)
  }, [phase, reduce])

  useEffect(() => () => clearTimers(), [])
  useEffect(() => () => { audioRef.current?.pause() }, [])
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

  // ── Lời chúc dài chia cho hai nửa thiệp ───────────────────────────────────────────────────────────
  const [msgA, msgB] = useMemo(() => splitMessage(card.message), [card.message])

  // Thiệp cao hơn màn hình (lời chúc dài): đưa phong thư vào giữa màn hình khi còn đóng, rồi cuộn theo thiệp khi mở.
  useEffect(() => {
    if (phase !== 'closed') return
    const r = stageRef.current?.getBoundingClientRect()
    if (!r || r.height < window.innerHeight * 0.95) return
    const sc = scrollerOf(stageRef.current)
    const dy = r.top + r.height / 2 - window.innerHeight * 0.45
    if (sc === window) window.scrollTo({ top: window.scrollY + dy, behavior: 'auto' })
    else (sc as HTMLElement).scrollTop += dy
  }, [phase, panelH])
  useEffect(() => {
    if (phase !== 'unfold') return
    const r = stageRef.current?.getBoundingClientRect()
    if (!r || r.height < window.innerHeight * 0.8) return
    const sc = scrollerOf(stageRef.current)
    const top = (sc === window ? window.scrollY : (sc as HTMLElement).scrollTop) + r.top - 70
    sc.scrollTo({ top, behavior: 'smooth' })
  }, [phase])

  // ── Thời gian hiện chữ (giây, tính từ lúc thiệp mở hẳn) ─────────────────────────────────────────────
  const timing = useMemo(() => {
    const k = reduce ? 0 : 1
    const nameLen = countUnits(card.recipient, 'chars')
    const nameStep = Math.min(0.05, 1.2 / Math.max(1, nameLen)) * k
    const wordsA = countUnits(msgA, 'words')
    const wordsB = countUnits(msgB, 'words')
    const msgStep = Math.min(0.06, 1.8 / Math.max(1, wordsA + wordsB)) * k
    const to = 0.05 * k
    const name = 0.25 * k
    const divider = name + nameLen * nameStep + 0.1 * k
    const msgAStart = divider + 0.3 * k
    const msgBStart = msgAStart + wordsA * msgStep + (wordsA ? 0.2 * k : 0)
    const from = msgBStart + wordsB * msgStep + 0.3 * k
    const hearts = from + 0.3 * k
    const brand = hearts + 0.3 * k
    return { nameStep, msgStep, to, name, divider, msgAStart, msgBStart, from, hearts, brand, total: brand + 0.5 * k }
  }, [card.recipient, msgA, msgB, reduce])

  const fadeIn = (delay: number) => ({
    initial: false as const,
    animate: settled ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 },
    transition: settled ? { delay, duration: dur(0.6), ease: 'easeOut' as const } : { duration: 0.15 },
  })

  // ── Chuyển động chung của mọi lớp phong thư (nổi nhẹ khi đóng, chìm xuống khi thiệp rời đi) ────────────────
  const floating = phase === 'closed' && !reduce
  const layer = {
    initial: { opacity: 0 },
    animate: sunk
      ? { y: 110, scale: 0.88, opacity: 0, rotate: 0 }
      : phase === 'cracking' && !reduce
        ? { y: [0, 2, -1, 0], rotate: [0, -1.4, 1.1, -0.5, 0], scale: [1, 1.012, 1, 1], opacity: 1 }
      : floating
        ? { y: [0, -8, 0], rotate: [0, 0.5, 0], scale: 1, opacity: 1 }
        : { y: 0, rotate: 0, scale: 1, opacity: 1 },
    transition: sunk
      ? { duration: dur(1.0), ease: [0.5, 0, 0.3, 1] as [number, number, number, number] }
      : phase === 'cracking' && !reduce
        ? { duration: 0.5, ease: 'easeOut' as const }
      : floating
        ? { duration: 4, repeat: Infinity, ease: 'easeInOut' as const, opacity: { duration: 0.6 } }
        : { duration: dur(0.3) },
  }

  // ── Vị trí thiệp gập đôi (gốc biến đổi ở tâm thiệp mở phẳng; nửa dưới = phần thiệp đang gập) ──────────────
  // Thiệp gập chiếm [y, y + scale·Hp] theo trục dọc, tính từ tâm khung.
  const Hp = Math.max(panelH, 1)
  const sIn = Math.min(0.79, (0.86 * envH) / Hp)
  const pose = {
    in:   { y: envH * 0.45 - sIn * Hp, scale: sIn },
    peek: { y: -envH / 2 - 0.45 * sIn * Hp, scale: sIn },
    lift: { y: 0, scale: 1 },
  }[cardStage]
  const poseTransition = {
    in: { duration: 0 },
    peek: { duration: dur(1.0), ease: [0.22, 0.8, 0.25, 1] as [number, number, number, number] },
    lift: { type: 'spring' as const, stiffness: 60, damping: 15, mass: 1.1 },
  }[cardStage]

  const msgFs = messageFontSize(card.message.trim().length)
  const vars = useMemo(() => ({ ...templateVars(tpl), '--msg-fs': `calc(${msgFs}*var(--u))` }) as CSSProperties, [tpl, msgFs])
  const sparks = useMemo(() => Array.from({ length: 16 }, () => ({
    x: Math.random() * 100, y: Math.random() * 100, s: 2 + Math.random() * 3, t: 1.6 + Math.random() * 3, d: -Math.random() * 4,
  })), [])
  // Mảnh vụn tem: bay lên rồi rơi xuống theo trọng lực (đơn vị px; nhân theo cỡ cảnh khi vẽ)
  const chips = useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const side = i % 2 ? 1 : -1
    return {
      s: 6 + Math.random() * 7,
      k: 0.6 + Math.random() * 0.5,
      dx: side * (14 + Math.random() * 46),
      up: -(18 + Math.random() * 30),
      down: 40 + Math.random() * 60,
      rot: side * (120 + Math.random() * 260),
      t: 0.8 + Math.random() * 0.5,
      d: 0.02 + Math.random() * 0.12,
      clip: `polygon(${Math.round(Math.random() * 30)}% 0,100% ${Math.round(Math.random() * 40)}%,${70 + Math.round(Math.random() * 30)}% 100%,0 ${60 + Math.round(Math.random() * 40)}%)`,
    }
  }), [])
  const petals = useMemo(() => Array.from({ length: 12 }, (_, i) => ({
    id: i,
    left: 4 + Math.random() * 88,
    dur: 4.5 + Math.random() * 4,
    delay: -(Math.random() * 6),
    size: 8 + Math.random() * 8,
    pr: Math.round(Math.random() * 360),
    pw: Math.round(15 + Math.random() * 30),
  })), [])

  return (
    <MotionConfig reducedMotion="never">
    <div className="gm-scene-root" style={vars}>
      <AmbientCanvas template={card.template} intensity={reduce ? 0 : settled ? 1 : sunk ? 0.8 : 0.25} />
      <BurstCanvas ref={burst} template={card.template} />

      {!reduce && sunk && (
        <div className="gm-petals" aria-hidden="true">
          {petals.map(p => (
            <span key={p.id} className="gm-petal" style={{
              left: `${p.left}%`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`,
              width: p.size, height: p.size, '--pr': `${p.pr}deg`, '--pw': `${p.pw}px`,
            } as CSSProperties} />
          ))}
        </div>
      )}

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

        {/* Nắp phong thư: bản lề ở mép trên; tem sáp dính trên mũi nắp nên lật theo nắp */}
        <motion.div className="gm-layer" style={{ zIndex: flapBehind ? 2 : 6 }} {...layer} aria-hidden="true">
          <motion.div className="gm-flap" style={{ rotateX: flapRot, transformPerspective: 900, transformOrigin: '50% 0%' }}>
            <EnvFlapFaces outShade={outShade} inShade={inShade} />
            <div className="gm-seal-pos">
              <motion.div
                className="gm-seal"
                animate={phase === 'closed' && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                transition={phase === 'closed' && !reduce ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
              >
                {phase === 'closed' && !reduce && <><span className="gm-ripple" /><span className="gm-ripple d2" /></>}
                <SealHalf side="l" open={opened} />
                <SealHalf side="r" open={opened} />
                <svg className="gm-seal-crack" viewBox="0 0 64 64" aria-hidden="true" style={{ opacity: opened ? 1 : 0 }}>
                  <path d="M32 1 L27 17 L37 29 L28 45 L34 63" fill="none" stroke="#5c2a0a" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M32 1 L27 17 L37 29 L28 45 L34 63" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".7" strokeLinejoin="round" transform="translate(1 0)" />
                </svg>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>

        {/* Mảnh vụn của tem sáp bắn ra khi tem vỡ (lớp riêng để không lật theo nắp) */}
        {!reduce && opened && (
          <motion.div className="gm-layer" style={{ zIndex: 7 }} {...layer} aria-hidden="true">
            {chips.map((c, i) => (
              <motion.span
                key={i}
                className="gm-chip"
                style={{ width: c.s, height: c.s * c.k, clipPath: c.clip, marginLeft: -c.s / 2 }}
                initial={{ x: 0, y: 0, rotate: 0, opacity: 0 }}
                animate={{ x: c.dx, y: [0, c.up, c.down], rotate: c.rot, opacity: [0, 1, 1, 0] }}
                transition={{ duration: c.t, delay: c.d, ease: 'easeOut', times: [0, 0.35, 1], opacity: { duration: c.t, delay: c.d, times: [0, 0.05, 0.6, 1] } }}
              />
            ))}
          </motion.div>
        )}

        {/* ── Thiệp gập đôi ── */}
        <motion.div
          className="gm-card-halo"
          style={{ height: Hp * 2 }}
          initial={false}
          animate={{ opacity: settled ? 1 : 0 }}
          transition={{ duration: dur(1.2) }}
          aria-hidden="true"
        />
        <motion.article
          className="gm-card"
          aria-hidden={!settled}
          initial={false}
          animate={pose}
          transition={poseTransition}
          style={{ zIndex: sunk ? 8 : 3, perspective: 2600, transformPerspective: 1100, rotateX: tiltX, rotateY: tiltY, pointerEvents: settled ? 'auto' : 'none' }}
        >
          {/* Nửa dưới (cố định): lời chúc */}
          <div className="gm-panel gm-panel-b" ref={panelRef}>
            <span className="gm-crease b" />
            <img src={LOGO} alt="" className="gm-card-watermark" aria-hidden="true" />
            <div className="gm-card-body">
              <p className="gm-card-message" aria-label={msgB}>
                <SplitText text={msgB} on={settled} start={timing.msgBStart} step={timing.msgStep} by="words" />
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
              <img src={LOGO} alt="" /><span>Gửi lời thương - trao thiệp vàng</span>
            </motion.div>
            {(['bl', 'br'] as const).map(c => <span key={c} className={`gm-corner ${c}`}><CornerOrnament /></span>)}
            <motion.span className="gm-cast" aria-hidden="true" style={{ opacity: castOnLower }} />
            <motion.span className="gm-card-glare" aria-hidden="true" style={{ x: glare }} />
          </div>
          <span className="gm-shine" aria-hidden="true" />

          {/* Nửa trên: bản lề ở nếp gấp. Gập lại = mặt bìa quay ra ngoài; lật lên = mặt trong có chữ */}
          <motion.div className="gm-panel gm-panel-t" style={{ rotateX: foldRot, transformOrigin: '50% 100%' }}>
            <div className="gm-face gm-face-in">
              <div className="gm-card-bar" />
              {(['tl', 'tr'] as const).map(c => <span key={c} className={`gm-corner ${c}`}><CornerOrnament /></span>)}
              <div className="gm-card-glyph"><TemplateGlyph id={card.template} color={tpl.accent} size={46} /></div>
              <motion.p className="gm-card-to" {...fadeIn(timing.to)}>Thân gửi</motion.p>
              <h2 className="gm-card-recipient" aria-label={card.recipient}>
                <SplitText text={card.recipient} on={settled} start={timing.name} step={timing.nameStep} by="chars" blur />
              </h2>
              <motion.span
                className="gm-card-divider"
                initial={false}
                animate={settled ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0.2 }}
                transition={settled ? { delay: timing.divider, duration: dur(0.7) } : { duration: 0.15 }}
              ><DiamondDivider /></motion.span>
              {msgA && (
                <p className="gm-card-message gm-msg-a" aria-label={msgA}>
                  <SplitText text={msgA} on={settled} start={timing.msgAStart} step={timing.msgStep} by="words" />
                </p>
              )}
              <span className="gm-crease t" />
              <motion.span className="gm-face-shade" aria-hidden="true" style={{ opacity: innerShade }} />
            </div>
            <div className="gm-face gm-face-cover">
              <span className="gm-cover-frame" />
              <div className="gm-cover-glyph"><TemplateGlyph id={card.template} color="#fff" size={44} /></div>
              <p className="gm-cover-small">Dành tặng</p>
              <p className="gm-cover-name">{card.recipient}</p>
              <span className="gm-cover-seal"><img src={LOGO} alt="" /></span>
              <motion.span className="gm-face-shade" aria-hidden="true" style={{ opacity: coverShade }} />
            </div>
          </motion.div>
        </motion.article>

        {/* Mặt trước phong thư: che phần thiệp còn nằm bên trong và đổ bóng lên thiệp */}
        <motion.div className="gm-layer" style={{ zIndex: 4 }} {...layer} aria-hidden="true">
          <EnvPocket />
          <div className="gm-pocket-clip"><span className="gm-gleam" /></div>
          <div className="gm-env-to"><small>Dành tặng</small><span>{card.recipient}</span></div>
        </motion.div>

        {/* Vùng bấm */}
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
        {card.sender.trim() && (
          <motion.p
            className="gm-teaser"
            initial={false}
            animate={opened ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
            transition={{ duration: opened ? 0.4 : dur(0.8), delay: opened ? 0 : dur(0.2) }}
          >
            ✦ Bạn nhận được một tấm thiệp từ ✦
            <b>{card.sender}</b>
          </motion.p>
        )}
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
    </MotionConfig>
  )
}
