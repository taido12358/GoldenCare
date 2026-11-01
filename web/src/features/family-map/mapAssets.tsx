import type { ReactNode } from 'react'

/**
 * Asset vector bản đồ dòng họ — component Figma `Map/*` (page "▶ Bản đồ dòng họ · Bản nháp"), path lấy từ bản demo
 * `ban-do-dong-ho-demo.html`. Mọi màu đọc từ token `--map-*` (index.css) — không hex cứng. Gốc toạ độ nhà = giữa đáy sân.
 */

export const mc = (token: string, alpha?: number): string =>
  alpha === undefined ? `rgb(var(--map-${token}))` : `rgb(var(--map-${token}) / ${alpha})`
const SHADOW = mc('shadow', 0.2)

export function MapDefs() {
  return (
    <defs>
      <filter id="fm-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .15  0 0 0 0 .05  0 0 0 .09 0" />
      </filter>
      <filter id="fm-blotch" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="3" seed="4" />
        <feColorMatrix values="0 0 0 0 .25  0 0 0 0 .38  0 0 0 0 .1  1.6 0 0 0 -.75" />
      </filter>
      <filter id="fm-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor={mc('shadow')} floodOpacity=".22" />
      </filter>
      <pattern id="fm-rows" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
        <rect width="8" height="8" style={{ fill: mc('paddy') }} />
        <rect width="8" height="3" style={{ fill: mc('paddy-row') }} />
      </pattern>
      <pattern id="fm-tiles" width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" style={{ fill: mc('tile') }} />
        <rect width="1.3" height="5" style={{ fill: mc('tile-dark') }} opacity=".55" />
        <rect width="5" height=".8" y="4.2" style={{ fill: mc('tile-dark') }} opacity=".35" />
      </pattern>
      <pattern id="fm-bricks" width="8" height="4" patternUnits="userSpaceOnUse">
        <rect width="8" height="4" style={{ fill: mc('yard') }} />
        <path d="M0 4H8M4 0V2M0 2H8M8 2V4M0 2V4" style={{ stroke: mc('road-edge') }} strokeWidth=".6" fill="none" opacity=".7" />
      </pattern>
      <linearGradient id="fm-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: mc('wall') }} />
        <stop offset="1" style={{ stopColor: mc('wall-shade') }} />
      </linearGradient>
      <linearGradient id="fm-water" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: mc('water-light') }} />
        <stop offset="1" style={{ stopColor: mc('water') }} />
      </linearGradient>
    </defs>
  )
}

/** `Map/Cây tán tròn` — r 9–30 (cây đa cạnh nhà tổ r 30). */
export function Tree({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <ellipse cx={x + r * 0.35} cy={y + r * 0.15} rx={r * 1.05} ry={r * 0.38} style={{ fill: SHADOW }} />
      <rect x={x - 2} y={y - r * 0.6} width="4" height={r * 0.75} rx="2" style={{ fill: mc('trunk') }} />
      <circle cx={x - r * 0.45} cy={y - r * 0.9} r={r * 0.65} style={{ fill: mc('tree-dark') }} />
      <circle cx={x + r * 0.45} cy={y - r * 0.85} r={r * 0.62} style={{ fill: mc('tree-dark') }} />
      <circle cx={x} cy={y - r * 1.25} r={r * 0.78} style={{ fill: mc('tree-mid') }} />
      <circle cx={x - r * 0.25} cy={y - r * 1.5} r={r * 0.38} style={{ fill: mc('tree-light') }} />
    </g>
  )
}

/** `Map/Cây cau`. */
export function Areca({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x + 6} cy={y + 2} rx="10" ry="3" style={{ fill: SHADOW }} />
      <path d={`M${x} ${y} Q${x + 3} ${y - 24} ${x + 1} ${y - 46}`} style={{ stroke: mc('trunk') }} strokeWidth="3" fill="none" strokeLinecap="round" />
      {[-70, -35, 0, 35, 70, 110, -110].map(a => {
        const rad = ((a - 90) * Math.PI) / 180
        const ex = x + 1 + Math.cos(rad) * 16, ey = y - 46 + Math.sin(rad) * 12 + 6
        return <path key={a} d={`M${x + 1} ${y - 46} Q${(x + 1 + ex) / 2} ${y - 54} ${ex} ${ey}`} style={{ stroke: mc('tree-mid') }} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      })}
    </g>
  )
}

/** `Map/Bụi tre` — xếp thành lũy tre ở mép trên. */
export function Bamboo({ x, y, n }: { x: number; y: number; n: number }) {
  const stems: ReactNode[] = []
  for (let i = 0; i < n; i++) {
    const dx = (i - n / 2) * 5, lean = (i - n / 2) * 4, h = 40 + ((i * 13) % 14)
    stems.push(<path key={`s${i}`} d={`M${x + dx} ${y} Q${x + dx + lean * 0.3} ${y - h * 0.6} ${x + dx + lean} ${y - h}`} style={{ stroke: mc('bamboo') }} strokeWidth="2" fill="none" strokeLinecap="round" />)
    for (let k = 0; k < 3; k++) {
      const t = 0.45 + k * 0.22, lx = x + dx + lean * t, ly = y - h * t
      stems.push(<ellipse key={`l${i}-${k}`} cx={lx + (k % 2 ? 5 : -5)} cy={ly} rx="6" ry="2.2" transform={`rotate(${k % 2 ? -25 : 25} ${lx} ${ly})`} style={{ fill: mc(k % 2 ? 'tree-mid' : 'tree-light') }} />)
    }
  }
  return <g><ellipse cx={x + 8} cy={y + 2} rx={16 + n * 3} ry="5" style={{ fill: SHADOW }} />{stems}</g>
}

/** `Map/Ruộng lúa` — bờ ruộng 4px. */
export function Paddy({ points }: { points: Array<[number, number]> }) {
  return <polygon points={points.map(p => p.join(',')).join(' ')} fill="url(#fm-rows)" style={{ stroke: mc('bund') }} strokeWidth="4" strokeLinejoin="round" />
}

/** `Map/Ao sen` — đặt cạnh nhà tổ. */
export function Pond({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  const pads: Array<[number, number, number]> = [[-25, -5, 6], [-8, 5, 5], [15, -7, 7], [30, 7, 4.5]]
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#fm-water)" style={{ stroke: mc('bund') }} strokeWidth="4" />
      {pads.map(([dx, dy, r]) => <ellipse key={`${dx}`} cx={x + dx} cy={y + dy} rx={r} ry={r * 0.6} style={{ fill: mc('lotus') }} />)}
      <circle cx={x + 16} cy={y - 9} r="2.6" style={{ fill: mc('lotus-flower') }} />
    </g>
  )
}

/** Nền cỏ + vệt loang + sông dưới đáy (lớp 1–2). */
export function Ground({ minX, width, height }: { minX: number; width: number; height: number }) {
  const maxX = minX + width
  const by = height - 30
  const river = `M${minX - 20} ${by} C${minX + 120} ${by - 40} ${minX + 230} ${by + 30} ${minX + 380} ${by + 2} S${minX + 650} ${by - 35} ${minX + 780} ${by - 4} S${maxX - 40} ${by + 10} ${maxX + 20} ${by - 14}`
  const waves: number[] = []
  for (let x = minX + 90; x < maxX - 40; x += 180) waves.push(x)
  return (
    <g>
      <rect x={minX} y="0" width={width} height={height} style={{ fill: mc('grass') }} />
      <rect className="fm-blotch" x={minX} y="0" width={width} height={height} filter="url(#fm-blotch)" />
      <path d={`${river} L${maxX + 20} ${height + 20} L${minX - 20} ${height + 20}Z`} fill="url(#fm-water)" />
      <path d={river} style={{ stroke: mc('bund') }} strokeWidth="4" fill="none" opacity=".8" />
      {waves.map((x, i) => <path key={x} d={`M${x} ${height - 16 + (i % 2) * 6} q6 -4 12 0 t12 0`} style={{ stroke: mc('water-light') }} strokeWidth="2" fill="none" strokeLinecap="round" />)}
    </g>
  )
}

/** `Map/Nhãn đời` — dán mép trái, cao độ = đường nền của dải đời − 62. */
export function GenTag({ x, y, gen }: { x: number; y: number; gen: number }) {
  return (
    <g transform={`translate(${x + 14} ${y - 62})`}>
      <rect width="54" height="20" rx="10" style={{ fill: mc('sign'), stroke: mc('sign-line') }} />
      <text x="27" y="14" textAnchor="middle" className="fm-gen">ĐỜI {gen}</text>
    </g>
  )
}

/** `Map/La bàn`. */
export function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} filter="url(#fm-soft)" aria-hidden>
      <circle r="22" style={{ fill: mc('sign'), stroke: mc('sign-line') }} strokeWidth="1.5" />
      <path d="M0 -16 L5 0 L0 16 L-5 0Z" style={{ fill: mc('sign-subtext') }} />
      <path d="M0 -16 L5 0 L-5 0Z" style={{ fill: mc('route') }} />
      <text x="0" y="-25" textAnchor="middle" className="fm-sub" style={{ fontWeight: 800 }}>B</text>
    </g>
  )
}

/** `Map/Đường làng` — viền 20 · lõi 14 · sỏi 2.4 dash 0.1/11 · vạch về nhà tổ 4 dash 9/9. */
export function Road({ d, on, fresh }: { d: string; on: boolean; fresh: boolean }) {
  const pl = fresh ? { pathLength: 1 } : {}
  return (
    <g className={`fm-road${on ? ' fm-on' : ''}${fresh ? ' fm-fresh' : ''}`}>
      <path className="fm-edge" d={d} {...pl} />
      <path className="fm-core" d={d} {...pl} />
      <path className="fm-peb" d={d} />
      <path className="fm-trail" d={d} />
    </g>
  )
}

/** `Map/Ngôi nhà` thân nhà (Loại: Gia đình / Nhà tổ). */
export function HouseBody({ ancestral }: { ancestral: boolean }) {
  return (
    <>
      <ellipse cx="6" cy="6" rx="52" ry="11" style={{ fill: SHADOW }} />
      <rect x="-40" y="-2" width="80" height="14" rx="4" fill="url(#fm-bricks)" />
      <rect x="-52" y="-6" width="14" height="14" rx="7" style={{ fill: mc('tree-mid') }} />
      <rect x="38" y="-6" width="14" height="14" rx="7" style={{ fill: mc('tree-mid') }} />
      <rect x="-34" y="-30" width="68" height="30" fill="url(#fm-wall)" style={{ stroke: mc('wall-shade') }} />
      {[-32, -16, 12, 28].map(cx => <rect key={cx} x={cx} y="-30" width="4" height="30" style={{ fill: mc('wood') }} />)}
      <rect x="-10" y="-23" width="20" height="23" rx="1.5" style={{ fill: mc('wood-dark') }} />
      <rect x="-.6" y="-23" width="1.2" height="23" style={{ fill: mc('wood') }} />
      <rect x="-26" y="-22" width="8" height="9" rx="1" style={{ fill: mc('window'), stroke: mc('wood') }} strokeWidth="1.2" />
      <rect x="18" y="-22" width="8" height="9" rx="1" style={{ fill: mc('window'), stroke: mc('wood') }} strokeWidth="1.2" />
      <rect x="-16" y="0" width="32" height="3" rx="1" style={{ fill: mc('wall-shade') }} />
      <path d="M-48 -29 L48 -29 L37 -58 L-37 -58 Z" fill="url(#fm-tiles)" />
      <path d="M-48 -29 L48 -29 L46 -25 L-46 -25 Z" style={{ fill: mc('tile-dark') }} />
      <rect x="-38" y="-61" width="76" height="5" rx="2" style={{ fill: mc('tile-dark') }} />
      <path d="M-36 -59 Q-45 -59 -48 -68 M36 -59 Q45 -59 48 -68" style={{ stroke: mc('tile-dark') }} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M-30 -52 L30 -52" style={{ stroke: mc('tile-light') }} strokeWidth="1.4" opacity=".7" />
      {ancestral && (
        <>
          <rect x="-14" y="-36" width="28" height="9" rx="1.5" style={{ fill: mc('plaque') }} />
          <text x="0" y="-29.5" textAnchor="middle" fontWeight="800" fontSize="6" letterSpacing=".5" style={{ fill: mc('gold'), fontFamily: 'Nunito, sans-serif' }}>NHÀ TỔ</text>
          <path d="M0 -61 L0 -67" style={{ stroke: mc('tile-dark') }} strokeWidth="3" strokeLinecap="round" />
          <circle cx="0" cy="-69" r="3" style={{ fill: mc('gold') }} />
        </>
      )}
    </>
  )
}

/** `Map/Ghim Bạn` — offset (+44, −64) × tỉ lệ nhà. */
export function YouPin({ scale }: { scale: number }) {
  return (
    <g transform={`translate(${44 * scale} ${-64 * scale})`} aria-hidden>
      <path d="M0 14 L-6 4 A13 13 0 1 1 6 4 Z" style={{ fill: mc('route'), stroke: mc('sign') }} strokeWidth="2.5" />
      <text y="-2" textAnchor="middle" className="fm-pin">Bạn</text>
    </g>
  )
}
