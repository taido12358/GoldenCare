import { buildGraph, Graph, GNode, GParentEdge, GUnion } from './graph'
import { checkParentEdge, checkUnion, normalizePair } from './relations'

/**
 * Nhập hàng loạt từ bảng dán (TASK-045): họ tên | giới tính | năm sinh | năm mất | tên cha | tên mẹ | tên vợ/chồng.
 * Module THUẦN: phân tích văn bản → kế hoạch (người mới + cạnh + lỗi/cảnh báo từng dòng). Không DB, không đoán:
 * tên cha/mẹ/vợ/chồng trùng nhiều người → lỗi bắt người dùng chỉ rõ (viết kèm năm sinh: "Nguyễn Văn A (1950)").
 */
export const MAX_IMPORT_ROWS = 500
export const MAX_IMPORT_CHARS = 100_000

export interface Ref { raw: string; name: string; year: number | null }
export interface ParsedRow {
  line: number
  name: string
  gender: 'male' | 'female' | 'unknown'
  birth: number | null
  death: number | null
  father: Ref | null
  mother: Ref | null
  spouse: Ref | null
}
export interface Issue { line: number; level: 'error' | 'warning'; message: string }

/** Bỏ dấu + hạ chữ thường + gộp khoảng trắng (đ → d) để so tên. */
export function normName(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** "Nguyễn Văn A (1950)" → { name, year }. */
export function parseRef(raw: string): Ref | null {
  const t = raw.trim()
  if (!t) return null
  const m = /^(.*?)\s*\((\d{4})\)\s*$/.exec(t)
  return m ? { raw: t, name: m[1].trim(), year: Number(m[2]) } : { raw: t, name: t, year: null }
}

const GENDER: Record<string, 'male' | 'female'> = { nam: 'male', trai: 'male', m: 'male', male: 'male', nu: 'female', gai: 'female', f: 'female', female: 'female' }
const HEADER_HINTS = ['ho ten', 'hoten', 'name', 'ten', 'gioi tinh', 'nam sinh', 'cha', 'me']

function splitCells(line: string, delim: string): string[] {
  return line.split(delim).map(c => c.trim().replace(/^"(.*)"$/, '$1').trim())
}
function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 5)
  for (const d of ['\t', ';', ',']) if (sample.length && sample.every(l => l.includes(d))) return d
  for (const d of ['\t', ';', ',']) if (sample.some(l => l.includes(d))) return d
  return '\t'
}

const yearOrNull = (s: string, line: number, label: string, issues: Issue[]): number | null => {
  const t = s.trim()
  if (!t) return null
  if (!/^\d{4}$/.test(t) || Number(t) < 1000 || Number(t) > new Date().getFullYear() + 1) { issues.push({ line, level: 'error', message: `${label} "${t}" không hợp lệ (cần 4 chữ số, ví dụ 1950)` }); return null }
  return Number(t)
}

export function parseImportText(text: string): { rows: ParsedRow[]; issues: Issue[] } {
  const issues: Issue[] = []
  if (text.length > MAX_IMPORT_CHARS) return { rows: [], issues: [{ line: 0, level: 'error', message: `Văn bản quá dài (tối đa ${MAX_IMPORT_CHARS} ký tự)` }] }
  const raw = text.replace(/\r\n?/g, '\n').split('\n')
  const lines = raw.map((l, i) => ({ l, n: i + 1 })).filter(x => x.l.trim() !== '')
  if (!lines.length) return { rows: [], issues: [{ line: 0, level: 'error', message: 'Chưa có dòng nào để nhập' }] }
  const delim = detectDelimiter(lines.map(x => x.l))
  let start = 0
  const first = splitCells(lines[0].l, delim).map(normName)
  if (first.some(c => HEADER_HINTS.includes(c)) && !first.some(c => /^\d{4}$/.test(c))) start = 1
  const body = lines.slice(start)
  if (body.length > MAX_IMPORT_ROWS) issues.push({ line: 0, level: 'error', message: `Tối đa ${MAX_IMPORT_ROWS} dòng mỗi lần nhập (có ${body.length})` })
  const rows: ParsedRow[] = []
  for (const { l, n } of body.slice(0, MAX_IMPORT_ROWS)) {
    const c = splitCells(l, delim)
    const name = (c[0] ?? '').replace(/\s+/g, ' ').trim()
    if (!name) { issues.push({ line: n, level: 'error', message: 'Thiếu họ tên' }); continue }
    if (name.length > 160) { issues.push({ line: n, level: 'error', message: 'Họ tên quá dài (tối đa 160 ký tự)' }); continue }
    if (/[<>{}\\]/.test(name)) { issues.push({ line: n, level: 'error', message: 'Họ tên chứa ký tự không hợp lệ' }); continue }
    const g = (c[1] ?? '').trim()
    let gender: ParsedRow['gender'] = 'unknown'
    if (g) { const mapped = GENDER[normName(g)]; if (mapped) gender = mapped; else issues.push({ line: n, level: 'error', message: `Giới tính "${g}" không hợp lệ (dùng Nam/Nữ hoặc để trống)` }) }
    const birth = yearOrNull(c[2] ?? '', n, 'Năm sinh', issues); const death = yearOrNull(c[3] ?? '', n, 'Năm mất', issues)
    if (birth && death && death < birth) issues.push({ line: n, level: 'error', message: 'Năm mất không được trước năm sinh' })
    rows.push({ line: n, name, gender, birth, death, father: parseRef(c[4] ?? ''), mother: parseRef(c[5] ?? ''), spouse: parseRef(c[6] ?? '') })
  }
  return { rows, issues }
}

export interface ExistingPerson { id: string; display_name: string; gender: string; birth_year: number | null }
export interface PlannedPerson {
  key: string; line: number; name: string; gender: 'male' | 'female' | 'unknown'; birth: number | null; death: number | null
  /** ngày đầy đủ hơn (GEDCOM): 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' — ưu tiên hơn `birth`/`death` khi có */
  birthFull?: string | null; deathFull?: string | null; deceased?: boolean; burial?: string | null; bio?: string | null
}
export interface PlannedEdge { childKey: string; parentKey: string; line: number; kind?: 'biological' | 'adopted' | 'step' }
export interface PlannedUnion { aKey: string; bKey: string; line: number; startedAt?: string | null; endedAt?: string | null; endReason?: 'divorce' | null }
export interface ImportPlan { persons: PlannedPerson[]; parents: PlannedEdge[]; unions: PlannedUnion[]; issues: Issue[] }

/** Giải tham chiếu tên → khoá nút (hàng mới "r<dòng>" hoặc id người đã có). Không đoán khi trùng. */
function resolve(ref: Ref, role: string, line: number, rows: ParsedRow[], existing: ExistingPerson[], issues: Issue[], mergeOf: Map<number, string>): string | null {
  const n = normName(ref.name)
  // Dòng đã được gộp với người có sẵn và chính người đó chỉ tính MỘT lần (không bị coi là trùng tên).
  const keys = new Set<string>()
  for (const r of rows) if (normName(r.name) === n && (ref.year === null || r.birth === ref.year)) keys.add(mergeOf.get(r.line) ?? `r${r.line}`)
  for (const p of existing) if (normName(p.display_name) === n && (ref.year === null || p.birth_year === ref.year)) keys.add(p.id)
  const all = [...keys]
  if (all.length === 1) return all[0]
  if (all.length === 0) { issues.push({ line, level: 'error', message: `Không tìm thấy ${role} "${ref.raw}" (thêm một dòng cho người này, hoặc kiểm tra chính tả)` }); return null }
  issues.push({ line, level: 'error', message: `${role} "${ref.raw}" trùng tên với ${all.length} người — hãy ghi kèm năm sinh, ví dụ "${ref.name} (1950)"` })
  return null
}

export function planImport(rows: ParsedRow[], existing: ExistingPerson[]): ImportPlan {
  const issues: Issue[] = []
  // Dòng trùng ĐÚNG MỘT người đã có (cùng tên, năm sinh không mâu thuẫn) → gộp: không tạo bản mới, quan hệ nối vào người đã có
  // (nhập lại bảng đã nhập/đã bootstrap thì không tạo trùng). Trùng nhiều người → vẫn tạo mới + cảnh báo.
  const mergeOf = new Map<number, string>()
  for (const r of rows) {
    const cands = existing.filter(p => normName(p.display_name) === normName(r.name) && (r.birth === null || p.birth_year === null || p.birth_year === r.birth))
    if (cands.length === 1) { mergeOf.set(r.line, cands[0].id); issues.push({ line: r.line, level: 'warning', message: `Gộp với “${cands[0].display_name}” đã có trong cây (không tạo bản mới)` }) }
    else if (cands.length > 1) issues.push({ line: r.line, level: 'warning', message: `Trùng tên với ${cands.length} người đã có — sẽ tạo người mới; ghi kèm năm sinh nếu muốn gộp` })
  }
  const persons: PlannedPerson[] = rows.filter(r => !mergeOf.has(r.line)).map(r => ({ key: `r${r.line}`, line: r.line, name: r.name, gender: r.gender, birth: r.birth, death: r.death }))
  const parents: PlannedEdge[] = []; const unions: PlannedUnion[] = []
  const seenUnion = new Set<string>()
  const gender = new Map(persons.map(p => [p.key, p.gender] as const))

  // Trùng dòng trong chính bảng dán + trùng người đã có (cảnh báo, không chặn)
  const seen = new Map<string, number>()
  for (const r of rows) {
    const k = `${normName(r.name)}|${r.birth ?? ''}`
    if (seen.has(k)) issues.push({ line: r.line, level: 'warning', message: `Trùng với dòng ${seen.get(k)} (cùng tên và năm sinh)` }); else seen.set(k, r.line)
  }

  for (const r of rows) {
    const self = mergeOf.get(r.line) ?? `r${r.line}`
    const refs: Array<[Ref | null, string, 'male' | 'female' | 'spouse']> = [[r.father, 'cha', 'male'], [r.mother, 'mẹ', 'female'], [r.spouse, 'vợ/chồng', 'spouse']]
    for (const [ref, role, kind] of refs) {
      if (!ref) continue
      const key = resolve(ref, role, r.line, rows, existing, issues, mergeOf)
      if (!key) continue
      if (key === self) { issues.push({ line: r.line, level: 'error', message: `Một người không thể là ${role} của chính mình` }); continue }
      if (kind === 'spouse') {
        const [a, b] = normalizePair(self, key)
        if (!seenUnion.has(`${a}|${b}`)) { seenUnion.add(`${a}|${b}`); unions.push({ aKey: a, bKey: b, line: r.line }) }
      } else {
        parents.push({ childKey: self, parentKey: key, line: r.line })
        // Vai trò suy ra giới tính nếu hàng tham chiếu chưa ghi giới tính
        if (key.startsWith('r') && gender.get(key) === 'unknown') { gender.set(key, kind); const p = persons.find(x => x.key === key); if (p) p.gender = kind }
        else if (key.startsWith('r') && gender.get(key) !== kind) issues.push({ line: r.line, level: 'warning', message: `"${ref.raw}" được ghi là ${role} nhưng giới tính ở dòng của người đó khác` })
      }
    }
  }
  return { persons, parents, unions, issues }
}

export interface PlanCheckInput { graph: Graph; plan: ImportPlan; idOf: (key: string) => string }

/**
 * Kiểm tra ràng buộc trên đồ thị ảo (đồ thị hiện có + người/cạnh mới) bằng chính bộ kiểm của API quan hệ: vòng lặp, quá 2 cha mẹ ruột,
 * → LỖI; cha mẹ nhỏ tuổi hơn con, vợ chồng trực hệ/anh em → CẢNH BÁO (cần `force`). Cạnh ĐÃ CÓ SẴN trong cây (nhập lại) được bỏ qua êm,
 * không phải lỗi — hàm này loại chúng khỏi `plan` (idempotent).
 */
export function checkPlan({ graph, plan, idOf }: PlanCheckInput, familyId: string | null): { errors: Issue[]; confirms: Issue[]; infos: Issue[] } {
  const nodes: GNode[] = [...graph.nodes.values()]
  for (const p of plan.persons) nodes.push({ id: idOf(p.key), gender: p.gender, familyId, birthYear: p.birth, deathYear: p.death, birthKey: p.birth ? String(p.birth) : null })
  // Đồ thị ảo dựng MỘT lần rồi thêm cạnh tại chỗ (tránh dựng lại cho từng cạnh với dòng họ lớn).
  const g = buildGraph(nodes, [...graph.parentsOf.values()].flat(), [...graph.unions])
  const put = <T>(m: Map<string, T[]>, k: string, v: T): void => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
  const errors: Issue[] = []; const confirms: Issue[] = []; const infos: Issue[] = []
  const dropParents = new Set<PlannedEdge>(); const dropUnions = new Set<PlannedUnion>()
  let dropped: 'parent' | 'union' | null = null
  const push = (cs: ReturnType<typeof checkParentEdge>, line: number): boolean => {
    let blocked = false
    dropped = null
    // Chỉ "đã có sẵn" là vi phạm chặn → bỏ qua êm (nhập lại); các cảnh báo kèm theo của cạnh đã có không còn ý nghĩa.
    if (cs.some(c => c.code === 'duplicate') && cs.filter(c => c.level === 'block').every(c => c.code === 'duplicate')) { dropped = 'parent'; return true }
    for (const c of cs) {
      if (c.level === 'block') { errors.push({ line, level: 'error', message: c.message }); blocked = true }
      else if (c.level === 'confirm') confirms.push({ line, level: 'warning', message: c.message })
      else infos.push({ line, level: 'warning', message: c.message })
    }
    return blocked
  }
  for (const e of plan.parents) {
    const child = idOf(e.childKey); const parent = idOf(e.parentKey)
    if (push(checkParentEdge(g, child, parent, e.kind ?? 'biological'), e.line)) { if (dropped) dropParents.add(e); continue }
    const edge: GParentEdge = { childId: child, parentId: parent, kind: e.kind ?? 'biological' }
    put(g.parentsOf, child, edge); put(g.childrenOf, parent, edge)
  }
  for (const u of plan.unions) {
    const a = idOf(u.aKey); const b = idOf(u.bKey)
    if (push(checkUnion(g, a, b), u.line)) { if (dropped) dropUnions.add(u); continue }
    const un: GUnion = { id: `new-${a}-${b}`, aId: a, bId: b, kind: 'marriage', startedAt: u.startedAt ?? null, endedAt: u.endedAt ?? null, endReason: u.endReason ?? null }
    g.unions.push(un); put(g.unionsOf, a, un); put(g.unionsOf, b, un)
  }
  if (dropParents.size) plan.parents = plan.parents.filter(e => !dropParents.has(e))
  if (dropUnions.size) plan.unions = plan.unions.filter(u => !dropUnions.has(u))
  return { errors, confirms, infos }
}
