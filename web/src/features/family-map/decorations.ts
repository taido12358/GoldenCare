import { houseBox, roadPoints, type MapLayout, type PlacedHouse } from './layoutHouseholds'

/**
 * Trang trí bản đồ (BAN_DO_DONG_HO.md §5): sinh XÁC ĐỊNH theo id dòng họ (bản đồ không nhảy giữa các lần vẽ)
 * và không đè lên nhà, biển tên, đường hay nhãn đời (kiểm tra va chạm hộp bao).
 */

export type Decor =
  | { kind: 'tree'; x: number; y: number; r: number }
  | { kind: 'areca'; x: number; y: number }
  | { kind: 'bamboo'; x: number; y: number; n: number }
  | { kind: 'paddy'; points: Array<[number, number]> }
  | { kind: 'pond'; x: number; y: number; rx: number; ry: number }

interface Box { x1: number; y1: number; x2: number; y2: number }

/** mulberry32 — PRNG nhỏ, đủ cho trang trí. */
function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hit = (a: Box, b: Box): boolean => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1

export function decorBox(d: Decor): Box {
  switch (d.kind) {
    case 'tree': return { x1: d.x - d.r * 1.15, y1: d.y - d.r * 2.05, x2: d.x + d.r * 1.45, y2: d.y + d.r * 0.55 }
    case 'areca': return { x1: d.x - 18, y1: d.y - 62, x2: d.x + 22, y2: d.y + 5 }
    case 'bamboo': return { x1: d.x - 22, y1: d.y - 58, x2: d.x + 30, y2: d.y + 7 }
    case 'pond': return { x1: d.x - d.rx - 4, y1: d.y - d.ry - 4, x2: d.x + d.rx + 4, y2: d.y + d.ry + 4 }
    case 'paddy': {
      const xs = d.points.map(p => p[0]), ys = d.points.map(p => p[1])
      return { x1: Math.min(...xs) - 3, y1: Math.min(...ys) - 3, x2: Math.max(...xs) + 3, y2: Math.max(...ys) + 3 }
    }
  }
}

export interface DecorInput {
  seed: string
  layout: MapLayout
  roads: Array<{ from: PlacedHouse; to: PlacedHouse }>
  ancestral: PlacedHouse | null
}

export function generateDecorations({ seed, layout, roads, ancestral }: DecorInput): Decor[] {
  const rand = rng(seed || 'golden-memories')
  const { minX, width, height, maxGen, genY } = layout
  const maxX = minX + width
  const blocked: Box[] = []
  for (const p of layout.houses.values()) blocked.push(houseBox(p))
  for (const r of roads) for (const [x, y] of roadPoints(r.from, r.to)) blocked.push({ x1: x - 14, y1: y - 14, x2: x + 14, y2: y + 14 })
  for (let g = 1; g <= maxGen; g++) blocked.push({ x1: minX, y1: genY(g) - 66, x2: minX + 72, y2: genY(g) - 38 })
  blocked.push({ x1: maxX - 85, y1: 80, x2: maxX - 25, y2: 150 }) // la bàn
  blocked.push({ x1: minX, y1: height - 46, x2: maxX, y2: height }) // sông

  const out: Decor[] = []
  const tryAdd = (d: Decor): boolean => {
    const b = decorBox(d)
    if (b.x1 < minX + 4 || b.x2 > maxX - 4 || b.y1 < -40 || b.y2 > height - 40) return false
    if (blocked.some(o => hit(o, b))) return false
    out.push(d); blocked.push(b)
    return true
  }

  // Ao sen + cây đa r=30 luôn cạnh nhà tổ. Đường ra khỏi nhà tổ đi lên hai bên, nên đặt thấp ngang sân;
  // thử cùng một bên trước, rồi mỗi thứ một bên, cuối cùng đặt được thứ nào thì đặt.
  if (ancestral) {
    const { x, y } = ancestral
    const banyan = (s: number): Decor => ({ kind: 'tree', x: x + s * 125, y: y + 40, r: 30 })
    const pond = (s: number, far: boolean): Decor => ({ kind: 'pond', x: x + s * (far ? 235 : 200), y: y + 34, rx: 62, ry: 26 })
    const free = (...ds: Decor[]): boolean => {
      const bs = ds.map(decorBox)
      return bs.every(b => !blocked.some(o => hit(o, b))) && !(bs.length === 2 && hit(bs[0], bs[1]))
    }
    const combos: Decor[][] = [[banyan(-1), pond(-1, true)], [banyan(1), pond(1, true)], [banyan(-1), pond(1, false)], [banyan(1), pond(-1, false)]]
    const pick = combos.find(c => free(...c))
    if (pick) pick.forEach(tryAdd)
    else { [banyan(-1), banyan(1)].some(tryAdd); [pond(-1, false), pond(1, false)].some(tryAdd) }
  }

  // Lũy tre dọc mép trên, cách nhau 46.
  for (let x = minX + 20; x <= minX + width * 0.55; x += 46) tryAdd({ kind: 'bamboo', x, y: 30 + (Math.round((x - minX) / 46) % 2) * 6, n: 5 })

  // Ruộng lúa: tứ giác lệch nhẹ 2–8°, đặt ở vùng trống.
  const area = (width * height) / (960 * 640)
  let paddies = 0
  for (let i = 0; i < 160 && paddies < Math.round(5 * area); i++) {
    const w = 120 + rand() * 80, h = 80 + rand() * 20
    const cx = minX + 30 + rand() * (width - 60), cy = 40 + rand() * (height - 120)
    const a = ((2 + rand() * 6) * (rand() < 0.5 ? -1 : 1) * Math.PI) / 180
    const pts: Array<[number, number]> = ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as Array<[number, number]>).map(([px, py]) => [
      Math.round(cx + px * Math.cos(a) - py * Math.sin(a) + (rand() - 0.5) * 8),
      Math.round(cy + px * Math.sin(a) + py * Math.cos(a) + (rand() - 0.5) * 6),
    ])
    if (tryAdd({ kind: 'paddy', points: pts })) paddies++
  }

  // Cây tán tròn (r 9–15) và cây cau rải ở chỗ trống.
  let trees = 0, arecas = 0
  for (let i = 0; i < 400 && (trees < Math.round(13 * area) || arecas < Math.round(5 * area)); i++) {
    const x = minX + 20 + rand() * (width - 40), y = 60 + rand() * (height - 110)
    if (arecas < Math.round(5 * area) && rand() < 0.3) { if (tryAdd({ kind: 'areca', x: Math.round(x), y: Math.round(y) })) arecas++ }
    else if (trees < Math.round(13 * area) && tryAdd({ kind: 'tree', x: Math.round(x), y: Math.round(y), r: Math.round(9 + rand() * 6) })) trees++
  }
  return out
}
