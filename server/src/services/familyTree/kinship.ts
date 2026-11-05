import { Graph, GParentEdge } from './graph'

/**
 * Xưng hô tiếng Việt từ cây (TASK-041) — module THUẦN (không DB). `kinship(g, a, b)` = "a gọi b là gì".
 *
 * Quy ước (miền Bắc phổ biến; bảng đầy đủ + chỗ cần người trong họ rà soát: docs/project/kinship-rules.md):
 *  - Anh/chị/em ruột: theo tuổi thật. Anh/chị/em họ: mặc định theo THỨ BẬC NHÁNH (con của anh/chị lớn = anh/chị, dù nhỏ tuổi hơn);
 *    `order:'age'` đổi sang theo tuổi thật.
 *  - Anh/chị/em của bố: lớn hơn bố = bác, nhỏ hơn: em trai = chú, em gái = cô. Của mẹ: anh/em trai = cậu, chị/em gái = dì (mọi tuổi).
 *  - Nội/ngoại: ông bà/cụ — theo giới của cha/mẹ nối với người nhỏ tuổi hơn; cháu/chắt — theo giới của cha/mẹ của người cháu.
 *  - Thiếu giới tính/ngày sinh cần thiết → status 'insufficient' + `missing` (KHÔNG đoán).
 */
export type KinStatus = 'ok' | 'self' | 'insufficient' | 'unrelated'
export type KinSide = 'noi' | 'ngoai' | 'thong_gia' | null

export interface KinshipResult {
  status: KinStatus
  /** a gọi b là … (null nếu chưa xác định) */
  term: string | null
  side: KinSide
  /** 'blood' (huyết thống), 'spouse', 'marriage' (qua hôn nhân), … */
  relation: 'self' | 'blood' | 'spouse' | 'marriage' | 'none'
  /** Số bước trên cây (a → tổ tiên chung → b), hoặc 0 */
  degree: number
  explanation: string
  /** Dữ liệu còn thiếu để xác định, vd ["gender:<id>", "birth:<id>"] */
  missing: string[]
}

export interface KinOptions { order?: 'rank' | 'age' }

class Missing extends Error {
  constructor(public readonly missing: string[], public readonly why: string) { super(why) }
}

const cmpKey = (a: string, b: string): number => {
  const n = Math.min(a.length, b.length)
  const x = a.slice(0, n); const y = b.slice(0, n)
  return x < y ? -1 : x > y ? 1 : 0
}

interface Anc { dist: number; path: string[]; edges: GParentEdge[] }

// Giới hạn depth khi duyệt tổ tiên — phòng infinite loop nếu dữ liệu corrupt (cycle không phát
// hiện được) và nhất quán với depth max=6 đã áp dụng cho selectTree trong familyTreeRelations.ts.
const ANCESTOR_MAX_DEPTH = 25

/** Tổ tiên (qua cạnh ruột/nuôi) của `start`, kèm đường đi từ start lên. */
function ancestorsOf(g: Graph, start: string, maxDepth = ANCESTOR_MAX_DEPTH): Map<string, Anc> {
  const out = new Map<string, Anc>([[start, { dist: 0, path: [start], edges: [] }]])
  let frontier = [start]
  let depth = 0
  while (frontier.length && depth < maxDepth) {
    depth++
    const next: string[] = []
    for (const id of frontier) {
      const cur = out.get(id) as Anc
      for (const e of g.parentsOf.get(id) ?? []) {
        if (e.kind === 'step' || out.has(e.parentId)) continue
        out.set(e.parentId, { dist: cur.dist + 1, path: [...cur.path, e.parentId], edges: [...cur.edges, e] })
        next.push(e.parentId)
      }
    }
    frontier = next
  }
  return out
}

interface Blood {
  u: number; d: number; lca: string
  pathUp: string[]            // a → … → lca
  pathDown: string[]          // lca → … → b
  edgesUp: GParentEdge[]; edgesDown: GParentEdge[]
  sharedParents: string[]     // chỉ có nghĩa khi u = d = 1 (anh chị em): cha/mẹ chung
}

function blood(g: Graph, a: string, b: string): Blood | null {
  const A = ancestorsOf(g, a); const B = ancestorsOf(g, b)
  let best: { id: string; u: number; d: number } | null = null
  for (const [id, x] of A) {
    const y = B.get(id); if (!y) continue
    const cand = { id, u: x.dist, d: y.dist }
    if (!best || cand.u + cand.d < best.u + best.d || (cand.u + cand.d === best.u + best.d && (cand.u < best.u || (cand.u === best.u && id < best.id)))) best = cand
  }
  if (!best) return null
  const ax = A.get(best.id) as Anc; const bx = B.get(best.id) as Anc
  const shared: string[] = []
  if (best.u === 1 && best.d === 1) for (const [id, x] of A) if (x.dist === 1 && B.get(id)?.dist === 1) shared.push(id)
  return { u: best.u, d: best.d, lca: best.id, pathUp: ax.path, pathDown: [...bx.path].reverse(), edgesUp: ax.edges, edgesDown: bx.edges, sharedParents: shared.sort() }
}

const genderOf = (g: Graph, id: string): 'male' | 'female' => {
  const x = g.nodes.get(id)?.gender
  if (x === 'male' || x === 'female') return x
  throw new Missing([`gender:${id}`], 'Chưa biết giới tính của một người trong đường nối')
}

/** `x` lớn tuổi hơn `y`? Ném Missing nếu thiếu/hoà ngày sinh. */
function elder(g: Graph, x: string, y: string): boolean {
  const kx = g.nodes.get(x)?.birthKey; const ky = g.nodes.get(y)?.birthKey
  const miss = [...(kx ? [] : [`birth:${x}`]), ...(ky ? [] : [`birth:${y}`])]
  if (miss.length) throw new Missing(miss, 'Chưa biết ngày sinh để xác định ai lớn hơn')
  const c = cmpKey(kx as string, ky as string)
  if (c === 0) throw new Missing([`birth:${x}`, `birth:${y}`], 'Hai người sinh cùng thời điểm (hoặc chưa đủ chi tiết) nên chưa xác định ai lớn hơn')
  return c < 0
}

interface Cls {
  kind: 'parent' | 'ancestor' | 'child' | 'descendant' | 'sibling' | 'uncle' | 'granduncle' | 'cousin' | 'nephew' | 'other'
  term: string; side: KinSide; degree: number; note: string
  /** b lớn hơn a (anh/chị/bác…)? — dùng cho ánh xạ vợ/chồng của họ hàng */
  bElder?: boolean
  /** giới tính của người họ hàng b */
  bGender?: 'male' | 'female'
}

const sideOfGender = (g: 'male' | 'female'): KinSide => (g === 'male' ? 'noi' : 'ngoai')
const ADOPTED = (es: GParentEdge[]): boolean => es.some(e => e.kind === 'adopted')

function classify(g: Graph, a: string, b: string, k: Blood, opt: Required<KinOptions>): Cls {
  const { u, d } = k
  const degree = u + d
  const bG = (): 'male' | 'female' => genderOf(g, b)
  // ── trực hệ: b là tổ tiên của a ──
  if (d === 0) {
    const bg = bG()
    if (u === 1) {
      const nuoi = ADOPTED(k.edgesUp)
      return { kind: 'parent', term: `${bg === 'male' ? 'bố' : 'mẹ'}${nuoi ? ' nuôi' : ''}`, side: null, degree, bGender: bg, note: 'cha/mẹ' + (nuoi ? ' nuôi' : '') }
    }
    const side = sideOfGender(genderOf(g, k.pathUp[1]))
    const ngoai = side === 'ngoai'
    let term: string
    if (u === 2) term = `${bg === 'male' ? 'ông' : 'bà'} ${ngoai ? 'ngoại' : 'nội'}`
    else if (u === 3) term = `cụ ${bg === 'male' ? 'ông' : 'bà'}${ngoai ? ' ngoại' : ''}`
    else if (u === 4) term = `kỵ ${bg === 'male' ? 'ông' : 'bà'}${ngoai ? ' ngoại' : ''}`
    else term = `tổ tiên đời thứ ${u} phía trên${ngoai ? ' (bên ngoại)' : ''}`
    return { kind: 'ancestor', term, side, degree, bGender: bg, note: `tổ tiên cách ${u} đời` }
  }
  // ── trực hệ: b là hậu duệ của a ──
  if (u === 0) {
    const bParent = k.pathDown[d - 1]
    if (d === 1) {
      const bg = bG(); const nuoi = ADOPTED(k.edgesDown)
      return { kind: 'child', term: `${nuoi ? 'con nuôi' : bg === 'male' ? 'con trai' : 'con gái'}`, side: null, degree, bGender: bg, note: 'con' }
    }
    const ngoai = genderOf(g, bParent) === 'female'
    const base = d === 2 ? 'cháu' : d === 3 ? 'chắt' : d === 4 ? 'chút' : d === 5 ? 'chít' : null
    return { kind: 'descendant', term: base ? `${base} ${ngoai ? 'ngoại' : 'nội'}` : `hậu duệ đời thứ ${d}`, side: ngoai ? 'ngoai' : 'noi', degree, note: `hậu duệ cách ${d} đời` }
  }
  const rA = k.pathUp[u - 1]; const rB = k.pathDown[1]
  const L = u - d
  // ── anh chị em ruột ──
  if (u === 1 && d === 1) {
    const bg = bG(); const older = elder(g, b, a)
    const base = older ? (bg === 'male' ? 'anh trai' : 'chị gái') : (bg === 'male' ? 'em trai' : 'em gái')
    let half = ''
    if (k.sharedParents.length === 1) half = genderOf(g, k.sharedParents[0]) === 'male' ? ' cùng cha khác mẹ' : ' cùng mẹ khác cha'
    return { kind: 'sibling', term: base + half, side: null, degree, bElder: older, bGender: bg, note: `anh chị em ${half ? 'cùng một phía cha/mẹ' : 'ruột'}` }
  }
  // ── b thuộc thế hệ DƯỚI (con/cháu của anh chị em, của anh chị em họ…) ──
  if (L < 0) return { kind: 'nephew', term: 'cháu', side: null, degree, note: 'con/cháu của anh chị em (họ)' }
  // ── cùng thế hệ, khác nhánh: anh chị em họ ──
  if (L === 0) {
    const elderB = opt.order === 'age' ? elder(g, b, a) : elder(g, rB, rA)
    const bg = elderB ? bG() : undefined
    return {
      kind: 'cousin', term: elderB ? `${bg === 'male' ? 'anh' : 'chị'} họ` : 'em họ', side: sideOfGender(genderOf(g, k.pathUp[1])), degree, bElder: elderB, bGender: bg,
      note: `anh chị em họ (${d - 1} đời tính từ tổ chung)${opt.order === 'rank' ? ', xét theo thứ bậc nhánh' : ', xét theo tuổi'}`,
    }
  }
  // ── thế hệ trên: bác/chú/cô/cậu/dì (L=1), ông/bà (L=2), cụ… (L≥3) ──
  const parentOfA = k.pathUp[1]
  if (L === 1) {
    const bg = bG(); const pg = genderOf(g, parentOfA)
    const elderB = pg === 'male' ? elder(g, rB, rA) : false // nhánh mẹ: cậu/dì không phụ thuộc tuổi
    let term: string
    if (pg === 'male') term = elderB ? 'bác' : bg === 'male' ? 'chú' : 'cô'
    else term = bg === 'male' ? 'cậu' : 'dì'
    return { kind: 'uncle', term, side: sideOfGender(pg), degree, bElder: elderB, bGender: bg, note: `${term}${d > 1 ? ' (họ)' : ''}` }
  }
  if (L === 2) {
    const bg = bG(); const pg = genderOf(g, parentOfA)
    if (d === 1) {
      const elderB = elder(g, rB, rA)
      const term = elderB ? (bg === 'male' ? 'ông bác' : 'bà bác') : (bg === 'male' ? 'ông chú' : 'bà cô')
      return { kind: 'granduncle', term, side: sideOfGender(pg), degree, bElder: elderB, bGender: bg, note: 'anh/chị/em của ông bà' }
    }
    return { kind: 'granduncle', term: bg === 'male' ? 'ông họ' : 'bà họ', side: sideOfGender(pg), degree, bGender: bg, note: 'họ hàng bậc ông bà' }
  }
  const bg = bG(); const lead = L === 3 ? 'cụ' : L === 4 ? 'kỵ' : 'tổ'
  return { kind: 'other', term: `${lead} ${bg === 'male' ? 'ông' : 'bà'}${d > 1 ? ' họ' : ''}`, side: sideOfGender(genderOf(g, parentOfA)), degree, bGender: bg, note: 'họ hàng bậc cụ kỵ' }
}

/** Vợ/chồng của họ hàng ruột P (đã phân loại `c`) — a gọi người đó là gì. `spouse` = giới của người vợ/chồng. */
function spouseOfRelative(c: Cls, spouse: 'male' | 'female'): string {
  const sf = spouse === 'female'
  switch (c.kind) {
    case 'parent': return sf ? 'mẹ kế' : 'bố dượng'
    case 'ancestor': return `${sf ? 'bà' : 'ông'} kế`
    case 'child': return sf ? 'con dâu' : 'con rể'
    case 'descendant': return sf ? 'cháu dâu' : 'cháu rể'
    case 'sibling': {
      const rel = c.bElder ? (sf ? 'chị' : 'anh') : 'em'
      return `${rel} ${sf ? 'dâu' : 'rể'}`
    }
    case 'uncle':
      switch (c.term) {
        case 'bác': return c.bGender === 'male' ? 'bác gái' : 'bác trai'
        case 'chú': return 'thím'
        case 'cậu': return 'mợ'
        default: return 'dượng' // cô, dì
      }
    case 'granduncle':
      switch (c.term) {
        case 'ông bác': return 'bà bác'
        case 'bà bác': return 'ông bác'
        case 'ông chú': return 'bà thím'
        case 'bà cô': return 'ông dượng'
        default: return sf ? 'bà' : 'ông'
      }
    case 'cousin': return `${c.bElder ? (sf ? 'chị' : 'anh') : 'em'} ${sf ? 'dâu' : 'rể'} họ`
    case 'nephew': return sf ? 'cháu dâu' : 'cháu rể'
    default: return `${sf ? 'vợ' : 'chồng'} của ${c.term}`
  }
}

/** b là họ hàng ruột (đã phân loại từ góc nhìn của chính người vợ/chồng `s`) — a (chồng/vợ của s) gọi b là gì. */
function relativeOfSpouse(c: Cls, sGender: 'male' | 'female'): { term: string; note: string } {
  const suf = sGender === 'female' ? 'vợ' : 'chồng'
  switch (c.kind) {
    case 'parent': return { term: `${c.bGender === 'male' ? 'bố' : 'mẹ'} ${suf}`, note: `cha/mẹ của ${suf}` }
    case 'sibling': {
      const rel = c.bElder ? (c.bGender === 'male' ? 'anh' : 'chị') : 'em'
      return { term: `${rel} ${suf}`, note: `anh/chị/em của ${suf}` }
    }
    case 'child': return { term: 'con riêng', note: `con riêng của ${suf} (con ${suf})` }
    default: return { term: c.term, note: `họ hàng của ${suf}: gọi theo cách ${suf} gọi` }
  }
}

const out = (o: Partial<KinshipResult> & Pick<KinshipResult, 'status' | 'relation' | 'explanation'>): KinshipResult =>
  ({ term: null, side: null, degree: 0, missing: [], ...o })

/** a gọi b là gì. */
export function kinship(g: Graph, a: string, b: string, options: KinOptions = {}): KinshipResult {
  const opt: Required<KinOptions> = { order: options.order ?? 'rank' }
  if (!g.nodes.has(a) || !g.nodes.has(b)) return out({ status: 'unrelated', relation: 'none', explanation: 'Không tìm thấy người trong cây' })
  if (a === b) return out({ status: 'self', relation: 'self', explanation: 'Đây là chính người này' })
  try {
    const direct = blood(g, a, b)
    if (direct) {
      const c = classify(g, a, b, direct, opt)
      return out({ status: 'ok', relation: 'blood', term: c.term, side: c.side, degree: c.degree, explanation: `${c.term} — ${c.note}` })
    }
    // vợ/chồng
    const union = g.unions.find(u => (u.aId === a && u.bId === b) || (u.aId === b && u.bId === a))
    if (union) {
      const bg = genderOf(g, b)
      const ex = union.endReason === 'divorce' ? ' (đã ly hôn)' : union.endReason === 'death' ? ' (đã mất)' : ''
      return out({ status: 'ok', relation: 'spouse', term: `${bg === 'female' ? 'vợ' : 'chồng'}${union.endReason === 'divorce' ? ' cũ' : ''}`, degree: 1, explanation: `${bg === 'female' ? 'Vợ' : 'Chồng'}${ex}` })
    }
    const live = (id: string): string[] => (g.unionsOf.get(id) ?? []).filter(u => u.endReason !== 'divorce').map(u => (u.aId === id ? u.bId : u.aId))
    // (1) b là vợ/chồng của một họ hàng ruột của a
    let best: KinshipResult | null = null
    const consider = (r: KinshipResult): void => { if (!best || r.degree < best.degree) best = r }
    for (const p of live(b)) {
      const k = blood(g, a, p); if (!k) continue
      const c = classify(g, a, p, k, opt); const bg = genderOf(g, b)
      const term = spouseOfRelative(c, bg)
      consider(out({ status: 'ok', relation: 'marriage', term, side: c.side, degree: c.degree + 1, explanation: `${term} — vợ/chồng của ${c.term} (${c.note})` }))
    }
    // (2) b là họ hàng ruột của vợ/chồng của a
    for (const s of live(a)) {
      const k = blood(g, s, b); if (!k) continue
      const c = classify(g, s, b, k, opt); const sg = genderOf(g, s)
      const r = relativeOfSpouse(c, sg)
      consider(out({ status: 'ok', relation: 'marriage', term: r.term, side: 'thong_gia', degree: c.degree + 1, explanation: `${r.term} — ${r.note}` }))
    }
    if (best) return best
    return out({ status: 'unrelated', relation: 'none', explanation: 'Hai người không có quan hệ huyết thống hoặc hôn nhân trực tiếp được xác định trong cây' })
  } catch (e) {
    if (e instanceof Missing) return out({ status: 'insufficient', relation: 'none', explanation: `Chưa đủ dữ liệu để xác định cách gọi: ${e.why}`, missing: e.missing })
    throw e
  }
}

export interface KinshipPair { a_calls_b: KinshipResult; b_calls_a: KinshipResult }
export function kinshipPair(g: Graph, a: string, b: string, options: KinOptions = {}): KinshipPair {
  return { a_calls_b: kinship(g, a, b, options), b_calls_a: kinship(g, b, a, options) }
}

