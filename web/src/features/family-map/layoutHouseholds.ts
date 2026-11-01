import type { Household } from './buildHouseholds'

/**
 * Bố cục bản đồ dòng họ (BAN_DO_DONG_HO.md §4). Khung logic 960 × 640; nhiều hơn 4 đời thì cao thêm 145/đời,
 * cây rộng hơn khung thì mở rộng sang ngang (vùng bản đồ tự cuộn). Thuần — có unit test.
 */

export const MAP_W = 960
export const MAP_H = 640
export const ANCESTRAL_X = 480
export const ANCESTRAL_SCALE = 1.3
export const MIN_GAP = 150
/** Vùng an toàn: trái 60 (nhãn đời) · trên 40 (lũy tre) · dưới 50 (sông) · phải 20. */
export const SAFE = { left: 60, top: 40, bottom: 50, right: 20 }
const GEN_Y = [520, 385, 240, 100]
const EXTRA_GEN_H = 145
/** Bề rộng cột khi cây thưa — giãn ra cho bản đồ không dồn vào giữa, tối đa 240. */
const MAX_COL = 240
/** Nửa bề ngang thân nhà (2 bụi cây ở ±52) chưa nhân tỉ lệ. */
const HOUSE_HALF = 52

export interface PlacedHouse { id: string; x: number; y: number; scale: number; signW: number }

export interface MapLayout {
  /** viewBox: x bắt đầu (âm khi cây lệch trái), rộng, cao. */
  minX: number
  width: number
  height: number
  maxGen: number
  houses: Map<string, PlacedHouse>
  genY: (gen: number) => number
}

/** Biển tên: rộng = max(104, 7.6 × độ dài tên + 30). */
export const signWidth = (name: string): number => Math.max(104, name.length * 7.6 + 30)

export function genYFor(maxGen: number): (gen: number) => number {
  const extra = Math.max(0, maxGen - 4) * EXTRA_GEN_H
  return gen => (gen <= 4 ? GEN_Y[Math.max(1, gen) - 1] : GEN_Y[3] - (gen - 4) * EXTRA_GEN_H) + extra
}

export function layoutHouseholds(households: Household[], names: Map<string, string>): MapLayout {
  const maxGen = Math.max(4, ...households.map(h => h.generation))
  const genY = genYFor(maxGen)
  const height = MAP_H + (maxGen - 4) * EXTRA_GEN_H
  const houses = new Map<string, PlacedHouse>()
  if (households.length === 0) return { minX: 0, width: MAP_W, height, maxGen, houses, genY }

  // Con xếp trái → phải theo thứ tự sinh (thứ tự dựng nhà ở buildHouseholds đã theo năm sinh).
  const kids = new Map<string, Household[]>()
  for (const h of households) if (h.parentHouseholdId) kids.set(h.parentHouseholdId, [...(kids.get(h.parentHouseholdId) ?? []), h])
  const roots = households.filter(h => !h.parentHouseholdId)
  const leaves = households.filter(h => !(kids.get(h.id)?.length)).length
  const col = Math.min(MAX_COL, Math.max(MIN_GAP, (MAP_W - SAFE.left - SAFE.right - MIN_GAP) / Math.max(1, leaves)))

  // 1–2: duyệt sâu, mỗi lá một cột; nhà có con nằm giữa các con.
  let cursor = 0
  const place = (h: Household): number => {
    const ch = kids.get(h.id) ?? []
    const x = ch.length ? ch.map(place).reduce((a, b) => a + b, 0) / ch.length : (cursor += col) - col
    const scale = h.isAncestral ? ANCESTRAL_SCALE : 1
    houses.set(h.id, { id: h.id, x, y: genY(h.generation), scale, signW: signWidth(names.get(h.id) ?? '') })
    return x
  }
  roots.forEach(place)

  // Không để hai nhà cùng đời (biển tên hay thân nhà) chạm nhau: đẩy cả nhánh bên phải sang.
  const shiftBranch = (id: string, dx: number): void => {
    const p = houses.get(id)
    if (p) p.x += dx
    for (const c of kids.get(id) ?? []) shiftBranch(c.id, dx)
  }
  // Con một (chỉ một nhà con) không đứng thẳng trên nhà bố mẹ: đường làng còn thấy được, ghim "Bạn" không chạm biển tên đời trên
  // (bản demo đặt Nhà Khôi lệch sang phải Nhà Tuấn – Hà). Làm từ đời trên xuống để nhánh dưới dịch theo.
  for (const h of [...households].sort((a, b) => a.generation - b.generation)) {
    const ch = kids.get(h.id) ?? []
    if (ch.length === 1) shiftBranch(ch[0].id, MIN_GAP)
  }
  const need = (a: PlacedHouse, b: PlacedHouse): number =>
    Math.max(MIN_GAP, (a.signW + b.signW) / 2 + 16, HOUSE_HALF * (a.scale + b.scale) + 24)
  for (let g = 1; g <= maxGen; g++) {
    const row = households.filter(h => h.generation === g).map(h => houses.get(h.id) as PlacedHouse).sort((a, b) => a.x - b.x)
    for (let i = 1; i < row.length; i++) {
      const gap = row[i].x - row[i - 1].x
      const want = need(row[i - 1], row[i])
      if (gap < want) for (let j = i; j < row.length; j++) shiftBranch(row[j].id, want - gap)
    }
  }

  // 4: nhà tổ ở x = 480; cây rộng hơn khung thì mở rộng viewBox.
  const anchor = houses.get((roots.find(h => h.isAncestral) ?? roots[0]).id) as PlacedHouse
  const dx = ANCESTRAL_X - anchor.x
  for (const p of houses.values()) p.x += dx
  const extent = (p: PlacedHouse): number => Math.max(p.signW / 2, HOUSE_HALF * p.scale + 8)
  const left = Math.min(...[...houses.values()].map(p => p.x - extent(p)))
  const right = Math.max(...[...houses.values()].map(p => p.x + extent(p)))
  const minX = Math.min(0, Math.floor(left - SAFE.left))
  const maxX = Math.max(MAP_W, Math.ceil(right + SAFE.right))
  return { minX, width: maxX - minX, height, maxGen, houses, genY }
}

/** Đường làng §6: Bezier dọc từ tâm nhà bố mẹ tới tâm nhà con, điểm điều khiển ở y giữa. */
export function roadPath(p: { x: number; y: number }, c: { x: number; y: number }): string {
  const my = (p.y + c.y) / 2
  return `M${p.x} ${p.y} C${p.x} ${my}, ${c.x} ${my}, ${c.x} ${c.y}`
}

/** Điểm trên đường (để kiểm tra va chạm trang trí). */
export function roadPoints(p: { x: number; y: number }, c: { x: number; y: number }, steps = 24): Array<[number, number]> {
  const my = (p.y + c.y) / 2
  const out: Array<[number, number]> = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t
    const x = u * u * u * p.x + 3 * u * u * t * p.x + 3 * u * t * t * c.x + t * t * t * c.x
    const y = u * u * u * p.y + 3 * u * u * t * my + 3 * u * t * t * my + t * t * t * c.y
    out.push([x, y])
  }
  return out
}

/** Hộp bao (thân nhà + biển tên + ghim "Bạn") — dùng chống chồng trang trí và kiểm tra biển tên. */
export function houseBox(p: PlacedHouse): { x1: number; y1: number; x2: number; y2: number } {
  const half = Math.max(p.signW / 2, (HOUSE_HALF + 12) * p.scale)
  return { x1: p.x - half, y1: p.y - 82 * p.scale, x2: p.x + half, y2: p.y + 16 * p.scale + 48 }
}

/** Hộp biển tên (§5): cao 40, nằm dưới sân. */
export function signBox(p: PlacedHouse): { x1: number; y1: number; x2: number; y2: number } {
  const top = 16 * p.scale + 4 + p.y
  return { x1: p.x - p.signW / 2, y1: top, x2: p.x + p.signW / 2, y2: top + 40 }
}
