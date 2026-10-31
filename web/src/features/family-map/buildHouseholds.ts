import type { TreeData, TreePerson, TreeUnionEdge } from '../../services/familyTreeTypes'

/**
 * Bản đồ dòng họ (BAN_DO_DONG_HO.md §3): suy ra các "ngôi nhà" từ dữ liệu cây gia phả — không lưu toạ độ.
 * Thuần, không gọi API — có unit test ở `__tests__/familyMap.test.ts` (thư mục gốc).
 */

export type PersonId = string
/** Ghi đè nơi ở của người đã lập gia đình (§3.2). Chưa có trên backend — lưu ở máy, xem `TODO(ban-do-dong-ho)` ở FamilyMapView. */
export type LivesWith = 'parents' | 'own'

export interface MapPerson {
  id: PersonId
  fullName: string
  /** Tên trên biển nhà — xem shortNameOf. */
  shortName: string
  gender: string
  avatarUrl: string | null
  birthYear: number | null
  deathYear: number | null
  isDeceased: boolean
  isCurrentUser: boolean
}

export type MemberRole = 'founder' | 'head' | 'spouse' | 'child' | 'childSpouse'

export interface Household {
  id: string
  /** Đời của chủ nhà, 1 = khởi tổ. */
  generation: number
  head: PersonId
  spouse?: PersonId
  /** Con (và con dâu/rể) đang ở chung, theo thứ tự sinh. */
  children: PersonId[]
  /** Vợ/chồng của con đã kết hôn nhưng vẫn ở chung bố mẹ (`livesWith = 'parents'`). */
  childSpouses: PersonId[]
  parentHouseholdId: string | null
  isAncestral: boolean
}

export interface HouseholdModel {
  persons: Map<PersonId, MapPerson>
  households: Household[]
  /** Người → nhà đang ở. */
  homeOf: Map<PersonId, string>
}

type TreeInput = Pick<TreeData, 'persons' | 'parents' | 'unions' | 'root_id' | 'root_ids'>

const yearNum = (d: string | null | undefined): number | null => {
  const n = d ? parseInt(d.slice(0, 4), 10) : NaN
  return Number.isFinite(n) ? n : null
}

/** Tên gọi trên biển nhà: tên thường gọi (alias) nếu có, không thì chữ cuối của tên ("Nguyễn Đăng Tuấn" → "Tuấn"). */
export function shortNameOf(p: Pick<TreePerson, 'given_name' | 'display_name'> & { alias_names?: string[] }): string {
  const alias = p.alias_names?.find(a => a.trim())
  if (alias) return alias.trim()
  const src = (p.given_name || p.display_name || '').trim()
  const parts = src.split(/\s+/).filter(Boolean)
  return parts[parts.length - 1] ?? src
}

/** Vợ/chồng hiện tại: hôn nhân chưa kết thúc, hoặc kết thúc vì một người mất (goá). Ly hôn không tính — TODO(ban-do-dong-ho) §14.4. */
function currentSpouse(pid: PersonId, unions: TreeUnionEdge[], alive: Set<PersonId>): PersonId | undefined {
  const mine = unions
    .filter(u => (u.person_a_id === pid || u.person_b_id === pid) && (!u.ended_at || u.end_reason === 'death'))
    .map(u => (u.person_a_id === pid ? u.person_b_id : u.person_a_id))
    .filter(id => alive.has(id))
  return mine[mine.length - 1]
}

export function buildHouseholds(
  data: TreeInput,
  opts: { myPersonId?: string | null; livesWith?: Record<PersonId, LivesWith> } = {},
): HouseholdModel {
  const source = data.persons.filter(p => !p.deleted)
  const known = new Set(source.map(p => p.id))
  const persons = new Map<PersonId, MapPerson>(source.map(p => [p.id, {
    id: p.id,
    fullName: p.display_name,
    shortName: shortNameOf(p),
    gender: p.gender,
    avatarUrl: p.avatar_url,
    birthYear: yearNum(p.birth_date),
    deathYear: yearNum(p.death_date),
    isDeceased: p.is_deceased,
    isCurrentUser: p.is_me || (!!opts.myPersonId && p.id === opts.myPersonId),
  }]))
  const birthKey = new Map(source.map(p => [p.id, p.birth_date ?? '9999'] as const))

  const kidsOf = new Map<PersonId, PersonId[]>()
  for (const e of data.parents) {
    if (!known.has(e.child_id) || !known.has(e.parent_id)) continue
    const list = kidsOf.get(e.parent_id) ?? []
    if (!list.includes(e.child_id)) list.push(e.child_id)
    kidsOf.set(e.parent_id, list)
  }
  const byBirth = (a: PersonId, b: PersonId): number =>
    (birthKey.get(a) ?? '9999').localeCompare(birthKey.get(b) ?? '9999') || (persons.get(a)?.fullName ?? '').localeCompare(persons.get(b)?.fullName ?? '', 'vi')

  const households: Household[] = []
  const homeOf = new Map<PersonId, string>()
  const placed = new Set<PersonId>()
  const livesWith = opts.livesWith ?? {}

  const newHouse = (head: PersonId, generation: number, parent: Household | null): Household => {
    const spouse = currentSpouse(head, data.unions, known)
    const h: Household = {
      id: `h-${head}`,
      generation,
      head,
      ...(spouse && !placed.has(spouse) ? { spouse } : {}),
      children: [],
      childSpouses: [],
      parentHouseholdId: parent?.id ?? null,
      isAncestral: parent === null && households.length === 0,
    }
    households.push(h)
    placed.add(head); homeOf.set(head, h.id)
    if (h.spouse) { placed.add(h.spouse); homeOf.set(h.spouse, h.id) }
    return h
  }

  // Con của những người đang ở trong `house` (chủ nhà + vợ/chồng, hoặc con lập gia đình vẫn ở chung): ở lại hay tách nhà.
  const settleChildren = (house: Household, parentIds: PersonId[], childGen: number): void => {
    const kids = [...new Set(parentIds.flatMap(id => kidsOf.get(id) ?? []))].filter(id => !placed.has(id)).sort(byBirth)
    for (const kid of kids) {
      if (placed.has(kid)) continue
      const spouse = currentSpouse(kid, data.unions, known)
      const married = !!spouse && !placed.has(spouse)
      if (married && livesWith[kid] !== 'parents') {
        const own = newHouse(kid, childGen, house)
        settleChildren(own, [own.head, ...(own.spouse ? [own.spouse] : [])], childGen + 1)
        continue
      }
      house.children.push(kid)
      placed.add(kid); homeOf.set(kid, house.id)
      const ids = [kid]
      if (married && spouse) { house.childSpouses.push(spouse); placed.add(spouse); homeOf.set(spouse, house.id); ids.push(spouse) }
      settleChildren(house, ids, childGen + 1)
    }
  }

  const roots = (data.root_ids && data.root_ids.length ? data.root_ids : data.root_id ? [data.root_id] : []).filter(id => known.has(id))
  for (const root of roots) {
    if (placed.has(root)) continue
    const h = newHouse(root, 1, null)
    settleChildren(h, [h.head, ...(h.spouse ? [h.spouse] : [])], 2)
  }
  return { persons, households, homeOf }
}

/** Tên nhà: "Nhà tổ" / "Nhà Tuấn – Hà" / "Nhà Khôi". TODO(ban-do-dong-ho) §14.3: chưa đổi tên khi chủ nhà mất. */
export function householdName(h: Household, persons: Map<PersonId, MapPerson>): string {
  if (h.isAncestral) return 'Nhà tổ'
  const head = persons.get(h.head)?.shortName ?? ''
  const spouse = h.spouse ? persons.get(h.spouse)?.shortName : undefined
  return spouse ? `Nhà ${head} – ${spouse}` : `Nhà ${head}`
}

export function householdMembers(h: Household): Array<{ id: PersonId; role: MemberRole }> {
  return [
    { id: h.head, role: h.isAncestral ? 'founder' : 'head' },
    ...(h.spouse ? [{ id: h.spouse, role: 'spouse' as const }] : []),
    ...h.children.flatMap(id => [{ id, role: 'child' as const }]),
    ...h.childSpouses.map(id => ({ id, role: 'childSpouse' as const })),
  ]
}

/** Số người còn sống trong nhà — người đã mất không hiện trên biển tên (§1). */
export function livingCount(h: Household, persons: Map<PersonId, MapPerson>): number {
  return householdMembers(h).filter(m => !persons.get(m.id)?.isDeceased).length
}

/** Nhà → … → Nhà tổ (đi ngược theo đường). */
export function routeToAncestral(id: string, households: Household[]): Household[] {
  const byId = new Map(households.map(h => [h.id, h] as const))
  const out: Household[] = []
  let cur = byId.get(id)
  while (cur && !out.includes(cur)) { out.push(cur); cur = cur.parentHouseholdId ? byId.get(cur.parentHouseholdId) : undefined }
  return out
}
