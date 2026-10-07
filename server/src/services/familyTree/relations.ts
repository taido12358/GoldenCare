import { Graph, ParentKind, isAncestor, wouldCreateCycle, areSiblings, parentIds } from './graph'

/**
 * Ràng buộc quan hệ — do service kiểm, KHÔNG tin client (ADR-0016). Mỗi vi phạm có mức:
 *  - block: không bao giờ cho (vòng lặp, trùng cạnh, quá 2 cha/mẹ ruột…) → 409/422
 *  - confirm: bất thường nhưng có thể đúng với lịch sử/con nuôi; chỉ qua khi client gửi force=true
 *  - info: chỉ cảnh báo, vẫn lưu
 */
export interface Conflict { code: string; level: 'block' | 'confirm' | 'info'; message: string }

const MIN_PARENT_GAP_YEARS = 12

export function checkParentEdge(g: Graph, childId: string, parentId: string, kind: ParentKind): Conflict[] {
  const out: Conflict[] = []
  const child = g.nodes.get(childId); const parent = g.nodes.get(parentId)
  if (!child || !parent) return [{ code: 'not_found', level: 'block', message: 'Không tìm thấy người trong cây' }]
  if (childId === parentId) return [{ code: 'self', level: 'block', message: 'Không thể nối một người làm cha/mẹ của chính mình' }]
  if ((g.parentsOf.get(childId) ?? []).some(e => e.parentId === parentId)) return [{ code: 'duplicate', level: 'block', message: 'Quan hệ cha/mẹ–con này đã có' }] // đã có sẵn → các kiểm tra khác (số cha mẹ ruột, vòng lặp) vô nghĩa
  if (wouldCreateCycle(g, childId, parentId)) out.push({ code: 'cycle', level: 'block', message: 'Không thể nối: người này là tổ tiên của người kia nên sẽ tạo vòng lặp trong cây' })
  const existing = g.parentsOf.get(childId) ?? []
  if (kind === 'biological') {
    const bio = existing.filter(e => e.kind === 'biological')
    if (bio.length >= 2) out.push({ code: 'too_many_parents', level: 'block', message: 'Một người chỉ có tối đa 2 cha/mẹ ruột. Hãy gỡ một người trước, hoặc chọn quan hệ "con nuôi"/"con riêng"' })
    else if (bio.length === 1) {
      const other = g.nodes.get(bio[0].parentId)
      if (other && other.gender !== 'unknown' && other.gender === parent.gender) out.push({ code: 'same_gender_parents', level: 'info', message: 'Hai cha/mẹ ruột cùng giới — hãy kiểm tra lại nếu nhập nhầm' })
    }
  }
  if (child.birthYear !== null && parent.birthYear !== null && child.birthYear - parent.birthYear < MIN_PARENT_GAP_YEARS) {
    out.push({ code: 'age_gap', level: 'confirm', message: `Cha/mẹ chỉ hơn con ${Math.max(0, child.birthYear - parent.birthYear)} tuổi (hoặc nhỏ hơn con) — có đúng không?` })
  }
  if (child.birthYear !== null && parent.deathYear !== null && child.birthYear > parent.deathYear + 1) {
    out.push({ code: 'born_after_death', level: 'confirm', message: 'Con sinh sau khi cha/mẹ đã mất — có đúng không?' })
  }
  return out
}

/** Chuẩn hoá cặp vợ/chồng: luôn (nhỏ hơn, lớn hơn) theo chuỗi id để UNIQUE hoạt động và không có cặp đảo. */
export function normalizePair(a: string, b: string): [string, string] { return a < b ? [a, b] : [b, a] }

export function checkUnion(g: Graph, aId: string, bId: string): Conflict[] {
  const out: Conflict[] = []
  if (!g.nodes.has(aId) || !g.nodes.has(bId)) return [{ code: 'not_found', level: 'block', message: 'Không tìm thấy người trong cây' }]
  if (aId === bId) return [{ code: 'self', level: 'block', message: 'Không thể kết hôn với chính mình' }]
  if (g.unions.some(u => (u.aId === aId && u.bId === bId) || (u.aId === bId && u.bId === aId))) return [{ code: 'duplicate', level: 'block', message: 'Hai người này đã có quan hệ vợ/chồng' }]
  if (isAncestor(g, aId, bId) || isAncestor(g, bId, aId)) out.push({ code: 'kin_lineal', level: 'confirm', message: 'Hai người là trực hệ (cha/mẹ–con, ông bà–cháu) — có đúng không?' })
  else if (areSiblings(g, aId, bId)) out.push({ code: 'kin_siblings', level: 'confirm', message: 'Hai người là anh/chị/em ruột — có đúng không?' })
  return out
}

/** Gom kết quả: có `block` → từ chối; có `confirm` mà chưa `force` → cần xác nhận; còn lại → cho qua kèm cảnh báo. */
export function resolveConflicts(conflicts: Conflict[], force: boolean): { status: 'ok' | 'block' | 'confirm'; conflicts: Conflict[]; warnings: string[] } {
  if (conflicts.some(c => c.level === 'block')) return { status: 'block', conflicts: conflicts.filter(c => c.level === 'block'), warnings: [] }
  const needs = conflicts.filter(c => c.level === 'confirm')
  if (needs.length && !force) return { status: 'confirm', conflicts: needs, warnings: [] }
  return { status: 'ok', conflicts: [], warnings: conflicts.map(c => c.message) }
}

/** Cha/mẹ ruột còn lại của người (để add-sibling sao chép cha mẹ cho em mới). */
export function parentsToCopy(g: Graph, personId: string): string[] { return parentIds(g, personId) }
