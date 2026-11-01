/**
 * Bố cục cây dòng họ (ADR-0016, D-TREE-8) — module THUẦN (không React/DOM) để test được.
 *
 * Ý tưởng: "đơn vị gia đình" = 1 người + các vợ/chồng đứng cạnh nhau; con cái xếp bên dưới theo từng cặp.
 * Chiều rộng của nhánh = max(chiều rộng đơn vị, tổng chiều rộng các nhánh con) → thuật toán cây gọn (tidy tree) theo bề rộng,
 * không chồng lấn. Tổ tiên (phả hệ ngược) dựng đối xứng phía trên. Mỗi người chỉ có MỘT thẻ thật; xuất hiện lần hai
 * (vợ/chồng cũng là hậu duệ, tổ tiên trùng) vẽ "thẻ mờ" (ghost) trỏ về thẻ gốc.
 */
export interface LayoutPerson { id: string; gender: string; birthKey?: string | null }
export interface LayoutParentEdge { child_id: string; parent_id: string; kind: string }
export interface LayoutUnion { id: string; person_a_id: string; person_b_id: string; started_at: string | null; end_reason: string | null }
export type LayoutDirection = 'descendants' | 'ancestors' | 'both'

export interface LayoutOptions {
  cardW: number; cardH: number
  spouseGap: number     // khoảng cách giữa 2 thẻ vợ chồng (chứa biểu tượng kết hôn)
  siblingGap: number    // khoảng cách giữa 2 nhánh anh em
  groupGap: number      // khoảng cách thêm giữa nhóm con của các cặp khác nhau
  levelGap: number      // khoảng cách dọc giữa các đời
}
// docs/design/cay-gia-pha.md mục 1: cardH 100 → 112 (tên 2 dòng + dòng năm + hàng nhãn + padding không vừa 100px).
export const DEFAULT_LAYOUT: LayoutOptions = { cardW: 240, cardH: 112, spouseGap: 28, siblingGap: 28, groupGap: 44, levelGap: 104 }

export interface LNode {
  key: string; personId: string
  x: number; y: number; w: number; h: number
  /** thẻ mờ: người này đã có thẻ thật ở nơi khác trên cây */
  ghost: boolean
  /** vợ/chồng đứng cạnh người gốc của đơn vị (không phải dòng dõi) */
  spouse: boolean
  /** thẻ thuộc nhánh tổ tiên (phía trên thẻ gốc) — không có nút thu gọn con cháu */
  up?: boolean
  /** con cháu bị thu gọn (người dùng chủ động) */
  collapsed: boolean
  /** có con nhưng bị thu gọn/chưa tải — hiển thị nút mở rộng */
  hasHidden: boolean
}
export interface LEdge {
  key: string
  kind: 'child' | 'union'
  d: string
  /** union: đã kết thúc (ly hôn/mất) */
  ended?: boolean
  /** child: quan hệ không ruột (nuôi/kế) */
  soft?: boolean
  /** child: nối phụ (người con có cha/mẹ thứ hai ở nơi khác trên cây) */
  secondary?: boolean
}
export interface TreeLayout { nodes: LNode[]; edges: LEdge[]; width: number; height: number; byPerson: Map<string, LNode> }

interface Index {
  gender: Map<string, string>
  birth: Map<string, string>
  childrenOf: Map<string, LayoutParentEdge[]>
  parentsOf: Map<string, LayoutParentEdge[]>
  unionsOf: Map<string, LayoutUnion[]>
  ids: Set<string>
}

function buildIndex(persons: LayoutPerson[], parents: LayoutParentEdge[], unions: LayoutUnion[]): Index {
  const ids = new Set(persons.map(p => p.id))
  const idx: Index = { gender: new Map(), birth: new Map(), childrenOf: new Map(), parentsOf: new Map(), unionsOf: new Map(), ids }
  for (const p of persons) { idx.gender.set(p.id, p.gender); if (p.birthKey) idx.birth.set(p.id, p.birthKey) }
  const push = <T>(m: Map<string, T[]>, k: string, v: T): void => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
  for (const e of parents) if (ids.has(e.child_id) && ids.has(e.parent_id)) { push(idx.childrenOf, e.parent_id, e); push(idx.parentsOf, e.child_id, e) }
  for (const u of unions) if (ids.has(u.person_a_id) && ids.has(u.person_b_id)) { push(idx.unionsOf, u.person_a_id, u); push(idx.unionsOf, u.person_b_id, u) }
  return idx
}

const cmpBirth = (idx: Index, a: string, b: string): number => {
  const x = idx.birth.get(a); const y = idx.birth.get(b)
  if (x && y) { const n = Math.min(x.length, y.length); const c = x.slice(0, n).localeCompare(y.slice(0, n)); if (c) return c }
  else if (x) return -1
  else if (y) return 1
  return a.localeCompare(b)
}
const unionOrder = (a: LayoutUnion, b: LayoutUnion): number => (a.started_at ?? '9999').localeCompare(b.started_at ?? '9999') || a.id.localeCompare(b.id)
const partnerOf = (u: LayoutUnion, id: string): string => (u.person_a_id === id ? u.person_b_id : u.person_a_id)

// ── Hậu duệ ──────────────────────────────────────────────────────────────────
interface Group { union: LayoutUnion | null; partnerKey: string | null; children: Unit[] }
interface Unit {
  personId: string
  /** thẻ theo thứ tự trái → phải (gồm cả người gốc); spouse=false chỉ cho người gốc */
  cards: Array<{ personId: string; ghost: boolean; spouse: boolean; union: LayoutUnion | null }>
  rootIndex: number
  groups: Group[]
  collapsed: boolean
  hasHidden: boolean
  // gán khi bố cục
  subW: number; x0: number
}

function buildDescendants(idx: Index, rootId: string, collapsed: ReadonlySet<string>, placed: Set<string>): Unit {
  const build = (pid: string): Unit => {
    const unions = [...(idx.unionsOf.get(pid) ?? [])].sort(unionOrder)
    const left: Unit['cards'] = []; const right: Unit['cards'] = []
    unions.forEach((u, i) => {
      const s = partnerOf(u, pid)
      const ghost = placed.has(s)
      if (!ghost) placed.add(s)
      const card = { personId: s, ghost, spouse: true, union: u }
      if (i % 2 === 0) right.push(card); else left.unshift(card)
    })
    const cards: Unit['cards'] = [...left, { personId: pid, ghost: false, spouse: false, union: null }, ...right]
    const rootIndex = left.length
    const kids = (idx.childrenOf.get(pid) ?? []).map(e => e.child_id)
    const isCollapsed = collapsed.has(pid)
    const unit: Unit = { personId: pid, cards, rootIndex, groups: [], collapsed: isCollapsed, hasHidden: false, subW: 0, x0: 0 }
    if (!kids.length) return unit
    if (isCollapsed) { unit.hasHidden = true; return unit }
    // Gom con theo cặp: con có CẢ HAI cha/mẹ (pid + một bạn đời) → nhóm của cặp đó; còn lại → nhóm "một mình".
    const byPartner = new Map<string, string[]>(); const solo: string[] = []
    for (const c of kids) {
      const ps = (idx.parentsOf.get(c) ?? []).map(e => e.parent_id).filter(x => x !== pid)
      const partner = unions.map(u => partnerOf(u, pid)).find(s => ps.includes(s))
      if (partner) { const a = byPartner.get(partner); if (a) a.push(c); else byPartner.set(partner, [c]) } else solo.push(c)
    }
    const makeGroup = (u: LayoutUnion | null, partner: string | null, ids: string[]): Group => {
      const sorted = [...new Set(ids)].sort((a, b) => cmpBirth(idx, a, b))
      const children: Unit[] = []
      for (const c of sorted) { if (placed.has(c)) continue; placed.add(c); children.push(build(c)) }
      return { union: u, partnerKey: partner, children }
    }
    // Thứ tự nhóm khớp thứ tự thẻ trái → phải: (vợ/chồng bên trái) · một mình · (vợ/chồng bên phải)
    for (let i = 0; i < rootIndex; i++) { const s = cards[i]; if (s.union) unit.groups.push(makeGroup(s.union, s.personId, byPartner.get(s.personId) ?? [])) }
    if (solo.length) unit.groups.push(makeGroup(null, null, solo))
    for (let i = rootIndex + 1; i < cards.length; i++) { const s = cards[i]; if (s.union) unit.groups.push(makeGroup(s.union, s.personId, byPartner.get(s.personId) ?? [])) }
    unit.groups = unit.groups.filter(g => g.children.length)
    return unit
  }
  return build(rootId)
}

const unitWidth = (u: Unit, o: LayoutOptions): number => u.cards.length * o.cardW + (u.cards.length - 1) * o.spouseGap

function measure(u: Unit, o: LayoutOptions): number {
  let kidsW = 0; let first = true
  for (const g of u.groups) {
    if (!first) kidsW += o.groupGap
    first = false
    g.children.forEach((c, i) => { kidsW += measure(c, o) + (i ? o.siblingGap : 0) })
  }
  u.subW = Math.max(unitWidth(u, o), kidsW)
  return u.subW
}

function placeDescendants(u: Unit, x0: number, depth: number, o: LayoutOptions, out: { nodes: LNode[]; edges: LEdge[]; cardX: Map<string, { x: number; y: number }>; connected: Set<string> }): void {
  u.x0 = x0
  const w = unitWidth(u, o)
  const ux = x0 + (u.subW - w) / 2
  const y = depth * (o.cardH + o.levelGap)
  u.cards.forEach((c, i) => {
    const x = ux + i * (o.cardW + o.spouseGap)
    out.nodes.push({ key: c.ghost ? `${c.personId}#g${out.nodes.length}` : c.personId, personId: c.personId, x, y, w: o.cardW, h: o.cardH, ghost: c.ghost, spouse: c.spouse, collapsed: !c.spouse && u.collapsed, hasHidden: !c.spouse && u.hasHidden })
    if (!c.ghost) out.cardX.set(c.personId, { x, y })
    if (c.union && i !== u.rootIndex) {
      const a = Math.min(i, u.rootIndex); const b = Math.max(i, u.rootIndex)
      const x1 = ux + a * (o.cardW + o.spouseGap) + o.cardW; const x2 = ux + b * (o.cardW + o.spouseGap)
      const my = y + o.cardH / 2
      out.edges.push({ key: `u-${c.union.id}`, kind: 'union', d: `M${x1} ${my} L${x2} ${my}`, ended: !!c.union.end_reason })
    }
  })
  // con cái
  let kidsW = 0; let first = true
  for (const g of u.groups) { if (!first) kidsW += o.groupGap; first = false; g.children.forEach((c, i) => { kidsW += c.subW + (i ? o.siblingGap : 0) }) }
  let cx = x0 + (u.subW - kidsW) / 2
  const childY = (depth + 1) * (o.cardH + o.levelGap)
  const busY = y + o.cardH + o.levelGap / 2
  first = true
  for (const g of u.groups) {
    if (!first) cx += o.groupGap
    first = false
    // điểm xuất phát: giữa khe vợ/chồng (cặp) hoặc dưới thẻ người gốc (một mình)
    let ox: number
    if (g.partnerKey) {
      const pi = u.cards.findIndex(c => c.personId === g.partnerKey && c.spouse)
      const a = Math.min(pi, u.rootIndex); ox = ux + a * (o.cardW + o.spouseGap) + o.cardW + o.spouseGap / 2
    } else ox = ux + u.rootIndex * (o.cardW + o.spouseGap) + o.cardW / 2
    const centers: number[] = []
    g.children.forEach((c, i) => {
      if (i) cx += o.siblingGap
      placeDescendants(c, cx, depth + 1, o, out)
      const cw = unitWidth(c, o)
      const cardIdx = c.rootIndex
      centers.push(cx + (c.subW - cw) / 2 + cardIdx * (o.cardW + o.spouseGap) + o.cardW / 2)
      cx += c.subW
    })
    const minC = Math.min(ox, ...centers); const maxC = Math.max(ox, ...centers)
    let d = `M${ox} ${y + o.cardH} L${ox} ${busY}`
    if (centers.length > 1 || Math.abs(centers[0] - ox) > 0.5) d += ` M${minC} ${busY} L${maxC} ${busY}`
    for (const c of centers) d += ` M${c} ${busY} L${c} ${childY}`
    for (const ch of g.children) { out.connected.add(`${ch.personId}|${u.personId}`); if (g.partnerKey) out.connected.add(`${ch.personId}|${g.partnerKey}`) }
    out.edges.push({ key: `c-${u.personId}-${g.partnerKey ?? 'solo'}`, kind: 'child', d })
  }
}

// ── Tổ tiên ──────────────────────────────────────────────────────────────────
interface AUnit { personId: string; ghost: boolean; parents: AUnit[]; subW: number; x0: number; soft: boolean[] }

function buildAncestors(idx: Index, rootId: string, placed: Set<string>): AUnit {
  const build = (pid: string, ghost: boolean): AUnit => {
    const u: AUnit = { personId: pid, ghost, parents: [], subW: 0, x0: 0, soft: [] }
    if (ghost) return u
    const edges = [...(idx.parentsOf.get(pid) ?? [])]
    // cha trước (trái), mẹ sau (phải); còn lại theo id
    edges.sort((a, b) => (idx.gender.get(a.parent_id) === 'male' ? 0 : 1) - (idx.gender.get(b.parent_id) === 'male' ? 0 : 1) || a.parent_id.localeCompare(b.parent_id))
    for (const e of edges) {
      const dup = placed.has(e.parent_id)
      if (!dup) placed.add(e.parent_id)
      u.parents.push(build(e.parent_id, dup)); u.soft.push(e.kind !== 'biological')
    }
    return u
  }
  return build(rootId, false)
}

function measureA(u: AUnit, o: LayoutOptions): number {
  let pw = 0
  u.parents.forEach((p, i) => { pw += measureA(p, o) + (i ? o.spouseGap : 0) })
  u.subW = Math.max(o.cardW, pw)
  return u.subW
}

function placeAncestors(u: AUnit, x0: number, level: number, o: LayoutOptions, out: { nodes: LNode[]; edges: LEdge[] }, rootOrigin: { y: number }): number {
  u.x0 = x0
  let pw = 0; u.parents.forEach((p, i) => { pw += p.subW + (i ? o.spouseGap : 0) })
  const cx = x0 + u.subW / 2
  const y = rootOrigin.y - level * (o.cardH + o.levelGap)
  const x = cx - o.cardW / 2
  out.nodes.push({ key: u.ghost ? `${u.personId}#a${out.nodes.length}` : u.personId, personId: u.personId, x, y, w: o.cardW, h: o.cardH, ghost: u.ghost, spouse: false, collapsed: false, hasHidden: false, up: true })
  let px = x0 + (u.subW - pw) / 2
  const centers: number[] = []
  u.parents.forEach((p, i) => {
    if (i) px += o.spouseGap
    const c = placeAncestors(p, px, level + 1, o, out, rootOrigin)
    centers.push(c); px += p.subW
  })
  if (centers.length) {
    const busY = y - o.levelGap / 2
    let d = `M${cx} ${y} L${cx} ${busY}`
    const lo = Math.min(cx, ...centers); const hi = Math.max(cx, ...centers)
    if (hi - lo > 0.5) d += ` M${lo} ${busY} L${hi} ${busY}`
    for (const c of centers) d += ` M${c} ${busY} L${c} ${y - o.levelGap}`
    out.edges.push({ key: `a-${u.personId}-${out.edges.length}`, kind: 'child', d, soft: u.soft.some(Boolean) })
  }
  return cx
}

// ── API chính ────────────────────────────────────────────────────────────────
export interface LayoutInput {
  persons: LayoutPerson[]
  parents: LayoutParentEdge[]
  unions: LayoutUnion[]
  rootId: string
  /** cây nhiều gốc (chỉ chiều hậu duệ): các gốc xếp cạnh nhau */
  rootIds?: string[]
  direction: LayoutDirection
  /** người có con cháu bị thu gọn */
  collapsed?: ReadonlySet<string>
  /** người còn con cháu/cha mẹ chưa tải từ server (hiện nút mở rộng) */
  expandable?: ReadonlySet<string>
  options?: Partial<LayoutOptions>
}

export function layoutTree(input: LayoutInput): TreeLayout {
  const o: LayoutOptions = { ...DEFAULT_LAYOUT, ...input.options }
  const idx = buildIndex(input.persons, input.parents, input.unions)
  const out = { nodes: [] as LNode[], edges: [] as LEdge[], cardX: new Map<string, { x: number; y: number }>(), connected: new Set<string>() }
  if (!idx.ids.has(input.rootId)) return { nodes: [], edges: [], width: 0, height: 0, byPerson: new Map() }
  const collapsed = input.collapsed ?? new Set<string>()

  // 1) hậu duệ (đơn vị gốc ở y = 0). Nhiều gốc (người chưa nối với nhau) xếp cạnh nhau từ trái sang phải.
  const placedD = new Set<string>() // gốc được thêm vào khi xử lý (không thêm sẵn rootId: khi nhiều gốc, rootId có thể là một hậu duệ)
  const roots = input.direction === 'descendants' && input.rootIds?.length ? input.rootIds : [input.rootId]
  let x0 = 0
  roots.forEach(rid => {
    if (placedD.has(rid)) return // đã nằm trong một nhánh trước (vợ/chồng, hậu duệ)
    placedD.add(rid)
    // chỉ tổ tiên: vẫn hiện người gốc + vợ/chồng ở dưới cùng (thu gọn con cháu)
    const unit = buildDescendants(idx, rid, input.direction === 'ancestors' ? new Set([rid]) : collapsed, placedD)
    measure(unit, o); placeDescendants(unit, x0, 0, o, out)
    x0 += unit.subW + o.groupGap * 2
  })
  const rootCard = out.cardX.get(input.rootId) as { x: number; y: number }

  // 2) tổ tiên (nằm phía trên, căn theo thẻ gốc)
  if (input.direction !== 'descendants') {
    const placedA = new Set<string>([input.rootId])
    const a = buildAncestors(idx, input.rootId, placedA)
    measureA(a, o)
    const aOut = { nodes: [] as LNode[], edges: [] as LEdge[] }
    // đặt với thẻ gốc tại (rootCard.x, rootCard.y): x0 sao cho tâm thẻ gốc = tâm thẻ gốc của hậu duệ
    placeAncestors(a, 0, 0, o, aOut, { y: rootCard.y })
    const markA = (u: AUnit): void => { for (const p of u.parents) { out.connected.add(`${u.personId}|${p.personId}`); markA(p) } }
    markA(a)
    const aRoot = aOut.nodes.find(n => n.personId === input.rootId && !n.ghost) as LNode
    const dx = rootCard.x - aRoot.x
    for (const n of aOut.nodes) { if (n === aRoot) continue; out.nodes.push({ ...n, x: n.x + dx }) }
    // đường nối dịch theo dx
    for (const e of aOut.edges) out.edges.push({ ...e, d: e.d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_m, c: string, x: string, y: string) => `${c}${Number(x) + dx} ${y}`) })
  }

  if (input.direction === 'ancestors') { const r = out.nodes.find(n => n.personId === input.rootId && !n.ghost); if (r) { r.hasHidden = false; r.collapsed = false } }

  // 3) chuẩn hoá về toạ độ dương
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity
  for (const n of out.nodes) { minX = Math.min(minX, n.x); minY = Math.min(minY, n.y); maxX = Math.max(maxX, n.x + n.w); maxY = Math.max(maxY, n.y + n.h) }
  const pad = 40
  const sx = pad - minX; const sy = pad - minY
  for (const n of out.nodes) { n.x += sx; n.y += sy }
  for (const e of out.edges) e.d = e.d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_m, c: string, x: string, y: string) => `${c}${Number(x) + sx} ${Number(y) + sy}`)

  // 4) nút mở rộng cho người còn người thân chưa tải
  const exp = input.expandable
  if (exp) for (const n of out.nodes) if (!n.ghost && exp.has(n.personId)) n.hasHidden = true

  // 5) nối phụ (nét đứt): quan hệ cha/mẹ–con mà hai đầu đều có thẻ thật nhưng chưa được nối bởi đường chính
  const byPerson = new Map<string, LNode>()
  for (const n of out.nodes) if (!n.ghost) byPerson.set(n.personId, n)
  for (const [child, edges] of idx.parentsOf) {
    const cn = byPerson.get(child)
    if (!cn) continue
    for (const pe of edges) {
      const pn = byPerson.get(pe.parent_id)
      if (!pn || out.connected.has(`${child}|${pe.parent_id}`)) continue
      const x1 = pn.x + pn.w / 2; const y1 = pn.y + pn.h; const x2 = cn.x + cn.w / 2; const y2 = cn.y
      const mid = y1 < y2 ? (y1 + y2) / 2 : y1 + o.levelGap / 3
      out.edges.push({ key: `s-${pe.parent_id}-${child}`, kind: 'child', secondary: true, d: `M${x1} ${y1} L${x1} ${mid} L${x2} ${mid} L${x2} ${y2}` })
    }
  }

  return { nodes: out.nodes, edges: out.edges, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2, byPerson }
}

/** Tâm thẻ của một người (để cuộn/thu phóng tới). */
export function nodeCenter(layout: TreeLayout, personId: string): { x: number; y: number } | null {
  const n = layout.byPerson.get(personId)
  return n ? { x: n.x + n.w / 2, y: n.y + n.h / 2 } : null
}

/** Kiểm tra không có hai thẻ chồng lấn (dùng trong test). */
export function findOverlaps(layout: TreeLayout, margin = 0): Array<[string, string]> {
  const res: Array<[string, string]> = []
  const ns = layout.nodes
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
    const a = ns[i]; const b = ns[j]
    if (a.x + a.w + margin > b.x && b.x + b.w + margin > a.x && a.y + a.h + margin > b.y && b.y + b.h + margin > a.y) res.push([a.key, b.key])
  }
  return res
}
