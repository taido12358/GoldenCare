import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { householdMembers, type Household, type MapPerson, type MemberRole, type PersonId } from './buildHouseholds'

export const ADULT_AGE = 18

interface HouseholdPanelProps {
  household: Household
  name: string
  route: Array<{ id: string; name: string }>
  persons: Map<PersonId, MapPerson>
  nameOf: (householdId: string) => string
  /** Năm hiện tại (tính tuổi). */
  now: number
  /** Có nút "Lập gia đình → ra nhà mới" cho người này không (đủ tuổi + có quyền sửa). */
  canMarry: (personId: PersonId) => boolean
  onMarry: (personId: PersonId) => void
  /** Ghi đè nơi ở (§3.2): chủ nhà đã kết hôn → về ở chung bố mẹ, hoặc ngược lại. */
  onLivesWith?: (personId: PersonId, value: 'parents' | 'own') => void
  onOpenPerson: (personId: PersonId) => void
  /** Người đã kết hôn nhưng đang được ghi đè "ở chung bố mẹ". */
  stayingMarried: PersonId[]
}

function roleLabel(role: MemberRole, p: MapPerson | undefined, ancestralHouse: boolean): string {
  const female = p?.gender === 'female', male = p?.gender === 'male'
  switch (role) {
    case 'founder': return 'Khởi tổ'
    case 'head': return 'Chủ nhà'
    case 'spouse': return ancestralHouse ? (female ? 'Vợ' : male ? 'Chồng' : 'Vợ/chồng') : female ? 'Vợ · Dâu' : male ? 'Chồng · Rể' : 'Vợ/chồng'
    case 'child': return 'Con · ở cùng'
    case 'childSpouse': return female ? 'Dâu · ở cùng' : male ? 'Rể · ở cùng' : 'Dâu/rể · ở cùng'
  }
}

/** Mô tả ngắn của nhà (thiết kế "Chi tiết nhà"): vì sao có nhà này và ai đang ở cùng. */
export function describeHousehold(h: Household, persons: Map<PersonId, MapPerson>, parentName: string | null): string {
  const s = (id?: PersonId): string => (id ? persons.get(id)?.shortName ?? '' : '')
  const staying = h.children.filter(id => !persons.get(id)?.isDeceased).map(s)
  const list = staying.length > 1 ? `${staying.slice(0, -1).join(', ')} và ${staying[staying.length - 1]}` : staying[0]
  const head = persons.get(h.head)
  const parts: string[] = []
  if (h.isAncestral) {
    const gone = [h.head, h.spouse].filter((id): id is PersonId => !!id && !!persons.get(id)?.isDeceased).map(id => `cụ ${s(id)}`)
    parts.push(gone.length ? `Nơi thờ ${gone.join(' và ')}.` : `Nhà của ${head?.fullName ?? ''}, người khởi tổ dòng họ.`)
  } else {
    parts.push(h.spouse ? `${s(h.head)} lập gia đình với ${s(h.spouse)} và tách khỏi ${parentName ?? 'nhà bố mẹ'}.` : `${s(h.head)} có nhà riêng, nối đường về ${parentName ?? 'nhà bố mẹ'}.`)
  }
  if (list) parts.push(`${list} ${staying.length > 1 ? 'vẫn ở cùng' : 'vẫn ở cùng nhà'}.`)
  return parts.join(' ')
}

export function HouseholdPanel({ household: h, name, route, persons, nameOf, now, canMarry, onMarry, onLivesWith, onOpenPerson, stayingMarried }: HouseholdPanelProps) {
  const members = householdMembers(h)
  const living = members.filter(m => !persons.get(m.id)?.isDeceased)
  const gone = members.filter(m => persons.get(m.id)?.isDeceased)
  const parentName = h.parentHouseholdId ? nameOf(h.parentHouseholdId) : null

  const row = ({ id, role }: { id: PersonId; role: MemberRole }, rowIndex = 0) => {
    const p = persons.get(id)
    if (!p) return null
    const age = p.birthYear ? now - p.birthYear : null
    const years = p.isDeceased
      ? `${p.birthYear ?? '?'} – ${p.deathYear ?? '?'}`
      : p.birthYear ? `${p.birthYear} · ${age} tuổi` : 'Chưa có năm sinh'
    const staying = role === 'child'
    const marry = staying && !p.isDeceased && age !== null && age >= ADULT_AGE && canMarry(id)
    const tooYoung = staying && !p.isDeceased && (age === null || age < ADULT_AGE)
    return (
      <li key={id} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3 gap-y-1 items-center rounded-2xl bg-warm-50 p-2.5 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${rowIndex * 40}ms`, opacity: 0 }}>
        <span className={`row-span-2 ${p.isDeceased ? 'grayscale-[.85] opacity-70' : ''}`}><Avatar src={p.avatarUrl} name={p.fullName} size="md" /></span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button type="button" onClick={() => onOpenPerson(id)} className={`font-extrabold text-left hover:underline underline-offset-2 ${p.isDeceased ? 'text-ink-soft' : 'text-ink'}`}>{p.fullName}</button>
          {p.isCurrentUser && <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-bold">Bạn</span>}
          <Badge color={staying || role === 'childSpouse' ? 'green' : 'blue'}>{roleLabel(role, p, h.isAncestral)}</Badge>
          {p.isDeceased && <Badge color="gray">Đã mất</Badge>}
        </div>
        <p className="text-[13px] text-ink-soft tabular-nums">{years}{tooYoung && p.birthYear ? ' · chưa đủ tuổi lập gia đình' : ''}</p>
        {marry && (
          <div className="col-start-2 mt-1">
            <Button size="sm" onClick={() => onMarry(id)}>Lập gia đình → ra nhà mới</Button>
          </div>
        )}
      </li>
    )
  }

  const marriedStaying = h.childSpouses.length > 0
  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-primary-dark">Đời {h.generation}</p>
      <h2 className="-mt-2 font-display text-2xl font-bold text-ink leading-tight">{name}</h2>
      <p className="text-sm text-ink-soft">{describeHousehold(h, persons, parentName)}</p>

      {route.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
          <span className="w-full font-semibold text-ink-soft">Đường về nhà tổ</span>
          {route.map((r, i) => (
            <span key={r.id} className="contents">
              {i > 0 && <span className="text-ink-soft" aria-hidden>→</span>}
              <span className="rounded-full bg-primary-light px-2.5 py-0.5 text-primary-dark">{r.name}</span>
            </span>
          ))}
        </div>
      )}

      <p className="text-xs font-extrabold uppercase tracking-[0.06em] text-ink-soft">Đang ở · {living.length} người</p>
      <ul className="flex flex-col gap-2">{living.map((m, li) => row(m, li))}</ul>
      {gone.length > 0 && (
        <>
          <p className="text-xs font-extrabold uppercase tracking-[0.06em] text-ink-soft">Đã khuất · {gone.length} người</p>
          <ul className="flex flex-col gap-2">{gone.map((m, gi) => row(m, living.length + gi))}</ul>
        </>
      )}

      {/* TODO(ban-do-dong-ho) §3.2/§14.1: "ở chung / ra ở riêng" chỉ lưu trên máy này cho tới khi backend có trường livesWith. */}
      {onLivesWith && !h.isAncestral && h.spouse && (
        <button type="button" onClick={() => onLivesWith(h.head, 'parents')} className="self-start text-[13px] font-bold text-primary-dark hover:underline underline-offset-2">
          Vợ chồng vẫn ở chung nhà bố mẹ? Gộp về {parentName ?? 'nhà bố mẹ'}
        </button>
      )}
      {onLivesWith && marriedStaying && stayingMarried.filter(id => h.children.includes(id)).map(id => (
        <button key={id} type="button" onClick={() => onLivesWith(id, 'own')} className="self-start text-[13px] font-bold text-primary-dark hover:underline underline-offset-2">
          Tách {persons.get(id)?.shortName} ra nhà riêng
        </button>
      ))}
    </div>
  )
}
