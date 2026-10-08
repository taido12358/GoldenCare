/**
 * Bộ dữ liệu mẫu cho cây dòng họ (TASK-036) — dùng chung cho test API, test xưng hô (TASK-041), spike bố cục và đo hiệu năng.
 *
 * Dòng họ Nguyễn giả định, 4 đời, có: tái hôn (ông Ba: vợ cũ ly hôn + vợ hiện tại), con riêng khác mẹ, con nuôi (Minh),
 * người đã mất (cụ Tổ, cụ Hoa), cặp vợ/chồng kết nối hai nhánh, nhiều anh chị em họ.
 *
 * `kinship`: "A gọi B là gì" theo quy ước xưng hô miền Bắc phổ biến (xem docs). ĐÂY LÀ BẢN NHÁP — cần 1–2 người lớn tuổi trong họ
 * rà soát (acceptance của TASK-036/041); khi sửa đáp án phải ghi lý do. Quy ước chính:
 *  - Bên nội: anh/chị của BỐ = bác; em trai của bố = chú (vợ = thím); em gái của bố = cô (chồng = dượng).
 *  - Bên ngoại: anh/em trai của MẸ = cậu (vợ = mợ); chị/em gái của mẹ = dì (chồng = dượng).
 *  - Con của anh/chị/em họ: anh/chị/em họ theo tuổi; con của anh chị em họ của mình gọi là "cháu".
 *  - Anh/chị/em của ông bà: "ông chú/ông bác/bà cô/bà bác"… (ghép ông/bà + cách gọi theo quan hệ với ông bà).
 */
export type Gender = 'male' | 'female'
export interface FxPerson { id: string; name: string; gender: Gender; born: number | null; died: number | null }
export interface FxParent { child: string; parent: string; kind: 'biological' | 'adopted' | 'step' }
export interface FxUnion { a: string; b: string; ended: 'divorce' | 'death' | null }
export interface FxKinship { from: string; to: string; term: string }
export interface FxTree { persons: FxPerson[]; parents: FxParent[]; unions: FxUnion[]; kinship: FxKinship[] }

const P = (id: string, name: string, gender: Gender, born: number | null, died: number | null = null): FxPerson => ({ id, name, gender, born, died })
const bio = (child: string, ...parents: string[]): FxParent[] => parents.map(parent => ({ child, parent, kind: 'biological' as const }))

export function buildSampleTree(): FxTree {
  const persons: FxPerson[] = [
    P('to', 'Nguyễn Văn Tổ', 'male', 1920, 1990), P('hoa', 'Trần Thị Hoa', 'female', 1925, 2005),
    P('ca', 'Nguyễn Văn Cả', 'male', 1950), P('lan', 'Lê Thị Lan', 'female', 1952),
    P('hai', 'Nguyễn Thị Hai', 'female', 1953), P('hung', 'Phạm Văn Hùng', 'male', 1951),
    P('ba', 'Nguyễn Văn Ba', 'male', 1956), P('mai', 'Đỗ Thị Mai', 'female', 1958), P('nga', 'Vũ Thị Nga', 'female', 1962),
    P('tu', 'Nguyễn Thị Tư', 'female', 1960),
    P('duc', 'Nguyễn Văn Đức', 'male', 1975), P('yen', 'Hoàng Thị Yến', 'female', 1977),
    P('hanh', 'Nguyễn Thị Hạnh', 'female', 1978), P('long', 'Bùi Văn Long', 'male', 1976),
    P('thu', 'Phạm Thị Thu', 'female', 1980), P('nam', 'Phạm Văn Nam', 'male', 1983),
    P('khoa', 'Nguyễn Văn Khoa', 'male', 1982), P('linh', 'Nguyễn Thị Linh', 'female', 1990),
    P('minh', 'Nguyễn Văn Minh', 'male', 1995),
    P('an', 'Nguyễn Văn An', 'male', 2002), P('binh', 'Nguyễn Thị Bình', 'female', 2005), P('chau', 'Bùi Minh Châu', 'female', 2004),
  ]
  const parents: FxParent[] = [
    ...bio('ca', 'to', 'hoa'), ...bio('hai', 'to', 'hoa'), ...bio('ba', 'to', 'hoa'), ...bio('tu', 'to', 'hoa'),
    ...bio('duc', 'ca', 'lan'), ...bio('hanh', 'ca', 'lan'),
    ...bio('thu', 'hai', 'hung'), ...bio('nam', 'hai', 'hung'),
    ...bio('khoa', 'ba', 'mai'), ...bio('linh', 'ba', 'nga'),
    { child: 'minh', parent: 'tu', kind: 'adopted' },
    ...bio('an', 'duc', 'yen'), ...bio('binh', 'duc', 'yen'), ...bio('chau', 'hanh', 'long'),
  ]
  const unions: FxUnion[] = [
    { a: 'to', b: 'hoa', ended: 'death' }, { a: 'ca', b: 'lan', ended: null }, { a: 'hai', b: 'hung', ended: null },
    { a: 'ba', b: 'mai', ended: 'divorce' }, { a: 'ba', b: 'nga', ended: null },
    { a: 'duc', b: 'yen', ended: null }, { a: 'hanh', b: 'long', ended: null },
  ]
  const k = (from: string, to: string, term: string): FxKinship => ({ from, to, term })
  const kinship: FxKinship[] = [
    // An (cháu nội đích tôn của Cả)
    k('an', 'duc', 'bố'), k('an', 'yen', 'mẹ'), k('an', 'binh', 'em gái'), k('an', 'ca', 'ông nội'), k('an', 'lan', 'bà nội'),
    k('an', 'to', 'cụ ông'), k('an', 'hoa', 'cụ bà'), k('an', 'hanh', 'cô'), k('an', 'long', 'dượng'), k('an', 'chau', 'em họ'),
    k('an', 'ba', 'ông chú'), k('an', 'nga', 'bà thím'), k('an', 'hai', 'bà cô'), k('an', 'hung', 'ông dượng'), k('an', 'tu', 'bà cô'),
    k('an', 'thu', 'cô'), k('an', 'nam', 'chú'), k('an', 'khoa', 'chú'), k('an', 'linh', 'cô'), k('an', 'minh', 'chú'),
    // Châu (con gái của Hạnh — bên ngoại là nhà Cả)
    k('chau', 'hanh', 'mẹ'), k('chau', 'long', 'bố'), k('chau', 'duc', 'cậu'), k('chau', 'yen', 'mợ'), k('chau', 'an', 'anh họ'),
    k('chau', 'binh', 'chị họ'), k('chau', 'ca', 'ông ngoại'), k('chau', 'lan', 'bà ngoại'), k('chau', 'to', 'cụ ông ngoại'), k('chau', 'hoa', 'cụ bà ngoại'),
    // Hạnh
    k('hanh', 'ca', 'bố'), k('hanh', 'lan', 'mẹ'), k('hanh', 'duc', 'anh trai'), k('hanh', 'yen', 'chị dâu'), k('hanh', 'long', 'chồng'),
    k('hanh', 'an', 'cháu'), k('hanh', 'binh', 'cháu'), k('hanh', 'chau', 'con gái'), k('hanh', 'hai', 'cô'), k('hanh', 'hung', 'dượng'),
    k('hanh', 'ba', 'chú'), k('hanh', 'nga', 'thím'), k('hanh', 'tu', 'cô'), k('hanh', 'thu', 'em họ'), k('hanh', 'minh', 'em họ'),
    // Đức
    k('duc', 'hanh', 'em gái'), k('duc', 'long', 'em rể'), k('duc', 'chau', 'cháu'), k('duc', 'yen', 'vợ'), k('duc', 'an', 'con trai'),
    k('duc', 'binh', 'con gái'), k('duc', 'ca', 'bố'), k('duc', 'lan', 'mẹ'), k('duc', 'hai', 'cô'), k('duc', 'ba', 'chú'),
    k('duc', 'nga', 'thím'), k('duc', 'thu', 'em họ'),
    // Thu (con của Hai — bên ngoại là nhà Tổ/Hoa, cậu/dì là anh chị em của Hai)
    k('thu', 'hung', 'bố'), k('thu', 'hai', 'mẹ'), k('thu', 'nam', 'em trai'), k('thu', 'ca', 'cậu'), k('thu', 'lan', 'mợ'),
    k('thu', 'ba', 'cậu'), k('thu', 'nga', 'mợ'), k('thu', 'tu', 'dì'), k('thu', 'duc', 'anh họ'), k('thu', 'hanh', 'chị họ'),
    k('thu', 'an', 'cháu'), k('thu', 'to', 'ông ngoại'), k('thu', 'hoa', 'bà ngoại'), k('thu', 'khoa', 'em họ'), k('thu', 'linh', 'em họ'),
    k('thu', 'minh', 'em họ'),
    // Khoa (con riêng của Ba với vợ cũ)
    k('khoa', 'ba', 'bố'), k('khoa', 'mai', 'mẹ'), k('khoa', 'nga', 'mẹ kế'), k('khoa', 'linh', 'em gái cùng cha khác mẹ'),
    k('khoa', 'ca', 'bác'), k('khoa', 'lan', 'bác gái'), k('khoa', 'hai', 'bác'), k('khoa', 'tu', 'cô'), k('khoa', 'duc', 'anh họ'),
    k('khoa', 'hanh', 'chị họ'), k('khoa', 'an', 'cháu'), k('khoa', 'thu', 'chị họ'), k('khoa', 'nam', 'anh họ'),
    // Minh (con nuôi của Tư)
    k('minh', 'tu', 'mẹ nuôi'), k('minh', 'ca', 'cậu'), k('minh', 'lan', 'mợ'), k('minh', 'hai', 'dì'), k('minh', 'hung', 'dượng'),
    k('minh', 'ba', 'cậu'), k('minh', 'nga', 'mợ'), k('minh', 'to', 'ông ngoại'), k('minh', 'duc', 'anh họ'), k('minh', 'an', 'cháu'),
    k('minh', 'thu', 'chị họ'), k('minh', 'khoa', 'anh họ'),
    // Quan hệ qua hôn nhân & bậc trên
    k('lan', 'ca', 'chồng'), k('ca', 'lan', 'vợ'), k('yen', 'ca', 'bố chồng'), k('yen', 'lan', 'mẹ chồng'), k('yen', 'hanh', 'em chồng'),
    k('long', 'ca', 'bố vợ'), k('long', 'lan', 'mẹ vợ'), k('long', 'duc', 'anh vợ'), k('ca', 'yen', 'con dâu'), k('ca', 'long', 'con rể'),
    k('ca', 'an', 'cháu nội'), k('ca', 'chau', 'cháu ngoại'), k('ca', 'hai', 'em gái'), k('ca', 'hung', 'em rể'), k('ca', 'ba', 'em trai'),
    k('ca', 'nga', 'em dâu'), k('ca', 'tu', 'em gái'), k('ba', 'ca', 'anh trai'), k('ba', 'lan', 'chị dâu'), k('ba', 'hai', 'chị gái'),
    k('ba', 'hung', 'anh rể'), k('ba', 'tu', 'em gái'), k('ba', 'duc', 'cháu'), k('ba', 'hanh', 'cháu'), k('ba', 'khoa', 'con trai'),
    k('ba', 'linh', 'con gái'), k('ba', 'nga', 'vợ'), k('to', 'lan', 'con dâu'), k('to', 'an', 'chắt nội'), k('to', 'chau', 'chắt ngoại'),
    k('hoa', 'long', 'cháu rể'), k('hoa', 'yen', 'cháu dâu'),
  ]
  return { persons, parents, unions, kinship }
}

/**
 * Sinh cây lớn có cấu trúc giống thật (nhiều đời, mỗi cặp 1–5 con, một số tái hôn) để đo hiệu năng/spike bố cục.
 * Tất định theo `seed` (không dùng Math.random) để so sánh số đo giữa các lần chạy.
 */
export function buildLargeTree(target: number, seed = 1): FxTree {
  let s = seed >>> 0
  const rnd = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 0x100000000 }
  const persons: FxPerson[] = []
  const parents: FxParent[] = []
  const unions: FxUnion[] = []
  let n = 0
  const add = (gender: Gender, born: number): string => {
    const id = `p${++n}`
    persons.push(P(id, `Người ${n}`, gender, born, born < 1900 + rnd() * 40 ? born + 60 + Math.floor(rnd() * 25) : null))
    return id
  }
  let couples: Array<{ a: string; b: string; born: number }> = []
  const rootA = add('male', 1850), rootB = add('female', 1855)
  unions.push({ a: rootA, b: rootB, ended: null })
  couples.push({ a: rootA, b: rootB, born: 1850 })
  while (n < target && couples.length) {
    const next: typeof couples = []
    for (const c of couples) {
      const kids = 2 + Math.floor(rnd() * 4)
      for (let i = 0; i < kids && n < target; i++) {
        const born = c.born + 24 + i * 2 + Math.floor(rnd() * 4)
        const kid = add(rnd() < 0.5 ? 'male' : 'female', born)
        parents.push({ child: kid, parent: c.a, kind: 'biological' }, { child: kid, parent: c.b, kind: 'biological' })
        if (n < target - 1 && (rnd() < 0.85 || (couples.length === 1 && i === 0))) { // luôn có ít nhất 1 cặp nối đời khi chỉ còn 1 cặp
          const spouse = add(persons[persons.length - 1].gender === 'male' ? 'female' : 'male', born + Math.floor(rnd() * 5) - 2)
          unions.push({ a: kid, b: spouse, ended: null })
          next.push({ a: kid, b: spouse, born })
        }
      }
    }
    couples = next
  }
  return { persons, parents, unions, kinship: [] }
}
