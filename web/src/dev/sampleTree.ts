import type { TreeData, TreePerson } from '../services/familyTreeService'

/** Dữ liệu mẫu cho trang xem trước (chỉ dùng khi chạy dev — xem pages/dev/TreePreviewPage.tsx). Không đi vào bản build production. */
type Row = [id: string, name: string, gender: 'male' | 'female', born: number | null, died: number | null, branch: string]

const ROWS: Row[] = [
  ['to', 'Nguyễn Văn Tổ', 'male', 1920, 1990, 'A'], ['hoa', 'Trần Thị Hoa', 'female', 1925, 2005, 'A'],
  ['ca', 'Nguyễn Văn Cả', 'male', 1950, null, 'A'], ['lan', 'Lê Thị Lan', 'female', 1952, null, 'A'],
  ['hai', 'Nguyễn Thị Hai', 'female', 1953, null, 'B'], ['hung', 'Phạm Văn Hùng', 'male', 1951, null, 'B'],
  ['ba', 'Nguyễn Văn Ba', 'male', 1956, null, 'C'], ['mai', 'Đỗ Thị Mai', 'female', 1958, null, 'C'], ['nga', 'Vũ Thị Nga', 'female', 1962, null, 'C'],
  ['tu', 'Nguyễn Thị Tư', 'female', 1960, null, 'C'],
  ['duc', 'Nguyễn Văn Đức', 'male', 1975, null, 'A'], ['yen', 'Hoàng Thị Yến', 'female', 1977, null, 'A'],
  ['hanh', 'Nguyễn Thị Hạnh', 'female', 1978, null, 'A'], ['long', 'Bùi Văn Long', 'male', 1976, null, 'A'],
  ['thu', 'Phạm Thị Thu', 'female', 1980, null, 'B'], ['nam', 'Phạm Văn Nam', 'male', 1983, null, 'B'],
  ['khoa', 'Nguyễn Văn Khoa', 'male', 1982, null, 'C'], ['linh', 'Nguyễn Thị Linh', 'female', 1990, null, 'C'],
  ['minh', 'Nguyễn Văn Minh', 'male', 1995, null, 'C'],
  ['an', 'Nguyễn Văn An', 'male', 2002, null, 'A'], ['binh', 'Nguyễn Thị Bình', 'female', 2005, null, 'A'], ['chau', 'Bùi Minh Châu', 'female', 2004, null, 'A'],
]
const PARENTS: Array<[string, string, string?]> = [
  ['ca', 'to'], ['ca', 'hoa'], ['hai', 'to'], ['hai', 'hoa'], ['ba', 'to'], ['ba', 'hoa'], ['tu', 'to'], ['tu', 'hoa'],
  ['duc', 'ca'], ['duc', 'lan'], ['hanh', 'ca'], ['hanh', 'lan'], ['thu', 'hai'], ['thu', 'hung'], ['nam', 'hai'], ['nam', 'hung'],
  ['khoa', 'ba'], ['khoa', 'mai'], ['linh', 'ba'], ['linh', 'nga'], ['minh', 'tu', 'adopted'],
  ['an', 'duc'], ['an', 'yen'], ['binh', 'duc'], ['binh', 'yen'], ['chau', 'hanh'], ['chau', 'long'],
]
const UNIONS: Array<[string, string, string | null]> = [
  ['to', 'hoa', 'death'], ['ca', 'lan', null], ['hai', 'hung', null], ['ba', 'mai', 'divorce'], ['ba', 'nga', null], ['duc', 'yen', null], ['hanh', 'long', null],
]

function person(id: string, name: string, gender: string, born: number | null, died: number | null, branch: string, me: boolean): TreePerson {
  return {
    id, family_id: `branch-${branch}`, family_name: name.split(' ')[0], given_name: name.split(' ').slice(1).join(' '), display_name: name, alias_names: [], gender,
    avatar_url: null, birth_date: born ? String(born) : null, birth_lunar_day: null, birth_lunar_month: null, birth_lunar_is_leap: false,
    is_deceased: !!died, death_date: died ? String(died) : null, death_lunar_day: died ? 15 : null, death_lunar_month: died ? 7 : null, death_lunar_is_leap: false,
    burial_place: null, bio: null, visibility: 'group', has_account: me, is_me: me, deleted: false, redacted: false,
  }
}

export function sampleTree(): TreeData {
  return {
    root_id: 'to', total_persons: ROWS.length,
    persons: ROWS.map(r => person(r[0], r[1], r[2], r[3], r[4], r[5], r[0] === 'an')),
    parents: PARENTS.map(([c, p, k]) => ({ child_id: c, parent_id: p, kind: k ?? 'biological' })),
    unions: UNIONS.map(([a, b, end], i) => ({ id: `u${i}`, person_a_id: a, person_b_id: b, kind: 'marriage', started_at: null, ended_at: null, end_reason: end })),
    expandable: [], truncated: false,
  }
}

/** Cây lớn giả lập (xác định theo seed) để thử hiệu năng kéo/thu phóng. */
export function largeSampleTree(target: number, seed = 1): TreeData {
  let s = seed >>> 0
  const rnd = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 0x100000000 }
  const persons: TreePerson[] = []; const parents: TreeData['parents'] = []; const unions: TreeData['unions'] = []
  let n = 0
  const add = (gender: 'male' | 'female', born: number): string => {
    const id = `p${++n}`; persons.push(person(id, `Người số ${n}`, gender, born, null, ['A', 'B', 'C'][n % 3], n === 7)); return id
  }
  let couples: Array<{ a: string; b: string; born: number }> = []
  const a = add('male', 1850); const b = add('female', 1855)
  unions.push({ id: 'ur', person_a_id: a, person_b_id: b, kind: 'marriage', started_at: null, ended_at: null, end_reason: null }); couples.push({ a, b, born: 1850 })
  while (n < target && couples.length) {
    const next: typeof couples = []
    for (const c of couples) {
      const kids = 2 + Math.floor(rnd() * 3)
      for (let i = 0; i < kids && n < target; i++) {
        const born = c.born + 24 + i * 2
        const kid = add(rnd() < 0.5 ? 'male' : 'female', born)
        parents.push({ child_id: kid, parent_id: c.a, kind: 'biological' }, { child_id: kid, parent_id: c.b, kind: 'biological' })
        if (n < target - 1 && (rnd() < 0.8 || (couples.length === 1 && i === 0))) {
          const sp = add(persons[persons.length - 1].gender === 'male' ? 'female' : 'male', born + 1)
          unions.push({ id: `u${kid}`, person_a_id: kid, person_b_id: sp, kind: 'marriage', started_at: null, ended_at: null, end_reason: null }); next.push({ a: kid, b: sp, born })
        }
      }
    }
    couples = next
  }
  return { root_id: 'p1', total_persons: persons.length, persons, parents, unions, expandable: [], truncated: false }
}
