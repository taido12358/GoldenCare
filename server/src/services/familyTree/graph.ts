/**
 * Đồ thị gia phả thuần (không DB): cạnh cha/mẹ→con + cạnh vợ/chồng. Dùng cho kiểm tra ràng buộc (vòng lặp, số cha mẹ,
 * tuổi), chọn tập nút cho API cây, tính đời (generation) và đường nối hai người (cho xưng hô).
 * Quy mô thiết kế: vài nghìn người/dòng họ → duyệt trong bộ nhớ sau 3 truy vấn là đủ nhanh.
 */
export type ParentKind = 'biological' | 'adopted' | 'step'

/** birthKey: 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' (theo độ chính xác đã biết) — dùng so sánh thứ tự anh chị em/nhánh. */
export interface GNode { id: string; gender: string; familyId: string | null; birthYear: number | null; deathYear: number | null; birthKey?: string | null }
export interface GParentEdge { childId: string; parentId: string; kind: ParentKind }
export interface GUnion { id: string; aId: string; bId: string; kind: string; startedAt: string | null; endedAt: string | null; endReason: string | null }

export interface Graph {
  nodes: Map<string, GNode>
  parentsOf: Map<string, GParentEdge[]>
  childrenOf: Map<string, GParentEdge[]>
  unionsOf: Map<string, GUnion[]>
  unions: GUnion[]
}

export function buildGraph(nodes: GNode[], parents: GParentEdge[], unions: GUnion[]): Graph {
  const nm = new Map(nodes.map(n => [n.id, n] as const))
  const parentsOf = new Map<string, GParentEdge[]>(); const childrenOf = new Map<string, GParentEdge[]>(); const unionsOf = new Map<string, GUnion[]>()
  const push = <T>(m: Map<string, T[]>, k: string, v: T): void => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
  for (const e of parents) { if (nm.has(e.childId) && nm.has(e.parentId)) { push(parentsOf, e.childId, e); push(childrenOf, e.parentId, e) } }
  const okUnions = unions.filter(u => nm.has(u.aId) && nm.has(u.bId))
  for (const u of okUnions) { push(unionsOf, u.aId, u); push(unionsOf, u.bId, u) }
  return { nodes: nm, parentsOf, childrenOf, unionsOf, unions: okUnions }
}

export const parentIds = (g: Graph, id: string): string[] => (g.parentsOf.get(id) ?? []).map(e => e.parentId)
export const childIds = (g: Graph, id: string): string[] => (g.childrenOf.get(id) ?? []).map(e => e.childId)
export const partnerIds = (g: Graph, id: string): string[] => (g.unionsOf.get(id) ?? []).map(u => (u.aId === id ? u.bId : u.aId))

/** `a` là tổ tiên (cha/mẹ, ông bà, …) của `b`? Duyệt ngược lên từ b, có chống lặp. */
export function isAncestor(g: Graph, a: string, b: string): boolean {
  const seen = new Set<string>(); const stack = [b]
  while (stack.length) {
    const cur = stack.pop() as string
    for (const p of parentIds(g, cur)) {
      if (p === a) return true
      if (!seen.has(p)) { seen.add(p); stack.push(p) }
    }
  }
  return false
}

/** Thêm cạnh parent→child có tạo vòng lặp không? (chính nó, hoặc child đã là tổ tiên của parent) */
export function wouldCreateCycle(g: Graph, childId: string, parentId: string): boolean {
  return childId === parentId || isAncestor(g, childId, parentId)
}

export function areSiblings(g: Graph, a: string, b: string): boolean {
  if (a === b) return false
  const pa = new Set(parentIds(g, a))
  return parentIds(g, b).some(p => pa.has(p))
}

/** Đời tuyệt đối: người không có cha mẹ trong cây = 0, còn lại = 1 + max(đời cha mẹ); vợ/chồng không có cha mẹ thì cùng đời với bạn đời. */
export function computeGenerations(g: Graph): Map<string, number> {
  const gen = new Map<string, number>()
  const visiting = new Set<string>()
  const depth = (id: string): number => {
    const known = gen.get(id)
    if (known !== undefined) return known
    if (visiting.has(id)) return 0 // dữ liệu hỏng (vòng lặp) — không treo
    visiting.add(id)
    const ps = parentIds(g, id)
    const v = ps.length ? 1 + Math.max(...ps.map(depth)) : 0
    visiting.delete(id)
    gen.set(id, v)
    return v
  }
  for (const id of g.nodes.keys()) depth(id)
  for (const id of g.nodes.keys()) {
    if (parentIds(g, id).length) continue
    const aligned = partnerIds(g, id).filter(p => parentIds(g, p).length).map(p => gen.get(p) as number)
    if (aligned.length) gen.set(id, Math.max(...aligned))
  }
  return gen
}

/** Số hậu duệ của mỗi người (đếm một lần mỗi người dù có nhiều đường) — dùng để chọn gốc mặc định. */
function descendantCount(g: Graph, id: string): number {
  const seen = new Set<string>(); const stack = [id]
  while (stack.length) for (const c of childIds(g, stack.pop() as string)) if (!seen.has(c)) { seen.add(c); stack.push(c) }
  return seen.size
}

/** Gốc mặc định: người không có cha mẹ có nhiều hậu duệ nhất (hoà → sinh sớm nhất → id). */
export function defaultRoot(g: Graph): string | null {
  let best: { id: string; n: number; birth: number } | null = null
  for (const [id, node] of g.nodes) {
    if (parentIds(g, id).length) continue
    const n = descendantCount(g, id)
    const birth = node.birthYear ?? 9999
    if (!best || n > best.n || (n === best.n && (birth < best.birth || (birth === best.birth && id < best.id)))) best = { id, n, birth }
  }
  return best?.id ?? null
}

export type Direction = 'descendants' | 'ancestors' | 'both'
export interface TreeSelection { rootId: string; nodes: string[]; /** nút còn người thân chưa được trả (tải thêm được) */ expandable: string[]; truncated: boolean }

/**
 * Chọn tập nút quanh `rootId`: hậu duệ (xuống `depth` đời) và/hoặc tổ tiên (lên `depth` đời); vợ/chồng của mọi nút được chọn
 * luôn đi kèm (không mở rộng tiếp từ phía vợ/chồng). Dừng ở `maxNodes` (ưu tiên nút gần gốc), đặt `truncated`.
 */
export function selectTree(g: Graph, rootId: string, direction: Direction, depth: number, maxNodes = 500): TreeSelection {
  const included = new Set<string>(); const down = new Set<string>(); const up = new Set<string>()
  let truncated = false
  const add = (id: string): boolean => {
    if (included.has(id)) return true
    if (included.size >= maxNodes) { truncated = true; return false }
    included.add(id); return true
  }
  const withSpouses = (id: string): void => { for (const p of partnerIds(g, id)) add(p) }

  add(rootId); withSpouses(rootId)
  const wantDown = direction !== 'ancestors'; const wantUp = direction !== 'descendants'
  if (wantDown) {
    let level = [rootId]; down.add(rootId)
    for (let d = 0; d < depth && level.length; d++) {
      const next: string[] = []
      for (const id of level) for (const c of childIds(g, id)) {
        if (down.has(c)) continue
        if (!add(c)) continue
        down.add(c); withSpouses(c); next.push(c)
      }
      level = next
    }
  }
  if (wantUp) {
    let level = [rootId]; up.add(rootId)
    for (let d = 0; d < depth && level.length; d++) {
      const next: string[] = []
      for (const id of level) for (const p of parentIds(g, id)) {
        if (up.has(p)) continue
        if (!add(p)) continue
        up.add(p); withSpouses(p); next.push(p)
      }
      level = next
    }
  }
  const expandable: string[] = []
  for (const id of included) {
    const more = (wantDown && down.has(id) && childIds(g, id).some(c => !included.has(c))) || (wantUp && up.has(id) && parentIds(g, id).some(p => !included.has(p)))
    if (more) expandable.push(id)
  }
  return { rootId, nodes: [...included], expandable, truncated }
}

export interface PathStep { id: string; via: 'start' | 'parent' | 'child' | 'spouse' }

/** Đường ngắn nhất giữa hai người (đi qua cạnh cha mẹ/con/vợ chồng); `via` = quan hệ của bước này so với bước trước. null nếu không nối được. */
export function findPath(g: Graph, from: string, to: string, maxNodes = 5000): PathStep[] | null {
  if (!g.nodes.has(from) || !g.nodes.has(to)) return null
  const prev = new Map<string, { from: string; via: PathStep['via'] }>()
  const seen = new Set<string>([from]); let frontier = [from]; let visited = 0
  while (frontier.length && !seen.has(to) && visited < maxNodes) {
    const next: string[] = []
    for (const cur of frontier) {
      visited++
      const moves: Array<[string, PathStep['via']]> = [
        ...parentIds(g, cur).map((p): [string, PathStep['via']] => [p, 'parent']),
        ...childIds(g, cur).map((c): [string, PathStep['via']] => [c, 'child']),
        ...partnerIds(g, cur).map((p): [string, PathStep['via']] => [p, 'spouse']),
      ]
      for (const [id, via] of moves) if (!seen.has(id)) { seen.add(id); prev.set(id, { from: cur, via }); next.push(id) }
    }
    frontier = next
  }
  if (!seen.has(to)) return null
  const out: PathStep[] = []
  for (let cur = to; cur !== from;) { const p = prev.get(cur) as { from: string; via: PathStep['via'] }; out.push({ id: cur, via: p.via }); cur = p.from }
  out.push({ id: from, via: 'start' })
  return out.reverse()
}

/** Mọi "gốc" (người không có cha/mẹ trong cây), nhiều hậu duệ nhất trước — dùng cho cây nhiều gốc (người chưa nối với nhau). */
export function forestRoots(g: Graph): string[] {
  const roots: Array<{ id: string; n: number; birth: string }> = []
  for (const [id, node] of g.nodes) {
    if (parentIds(g, id).length) continue
    roots.push({ id, n: descendantCount(g, id), birth: node.birthKey ?? '9999' })
  }
  roots.sort((a, b) => b.n - a.n || a.birth.localeCompare(b.birth) || a.id.localeCompare(b.id))
  return roots.map(r => r.id)
}

/** Chọn hậu duệ của NHIỀU gốc (bỏ qua gốc đã nằm trong nhóm đã chọn, vd. là vợ/chồng hay hậu duệ của gốc trước). */
export function selectForest(g: Graph, roots: string[], depth: number, maxNodes = 500): TreeSelection & { rootIds: string[] } {
  const included = new Set<string>(); const expandable = new Set<string>(); const rootIds: string[] = []
  let truncated = false
  for (const r of roots) {
    if (included.has(r)) continue
    if (included.size >= maxNodes) { truncated = true; break }
    const s = selectTree(g, r, 'descendants', depth, maxNodes - included.size)
    rootIds.push(r)
    for (const n of s.nodes) included.add(n)
    for (const e of s.expandable) expandable.add(e)
    if (s.truncated) truncated = true
  }
  return { rootId: rootIds[0] ?? '', rootIds, nodes: [...included], expandable: [...expandable].filter(id => included.has(id)), truncated }
}
