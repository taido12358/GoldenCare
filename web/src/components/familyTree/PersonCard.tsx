import { memo } from 'react'
import { Avatar } from '../Avatar'
import { TreePerson } from '../../services/familyTreeService'
import { lifeText } from '../../utils/lifeText'

interface PersonCardProps {
  person: TreePerson
  x: number; y: number; w: number; h: number
  selected?: boolean
  /** vừa được thêm: nháy sáng để dễ thấy */
  pulse?: boolean
  /** thẻ mờ: người đã có thẻ thật ở nơi khác trên cây */
  ghost?: boolean
  /** vợ/chồng đứng cạnh (không phải dòng dõi) */
  spouse?: boolean
  dimmed?: boolean
  hasChildren?: boolean
  /** số con trực tiếp (hiện trên nút mở rộng: "+3 con") */
  childCount?: number
  hasHidden?: boolean
  collapsed?: boolean
  /** đời tương đối so với người xem (âm = trên, dương = dưới, 0 = cùng đời) */
  relativeGen?: number
  onSelect: (id: string, ghost: boolean) => void
  onToggle: (id: string) => void
}

const GENDER_LABEL: Record<string, string> = { male: 'Nam', female: 'Nữ' }

/**
 * Thẻ người trên cây — chữ lớn, thân thiện: tên đầy đủ (tối đa 2 dòng), "1950 – nay · 76 tuổi" / "1930 – 2005 · thọ 75".
 * Không phụ thuộc màu để phân biệt: giới tính có chữ (♂ Nam / ♀ Nữ) + viền màu, người đã mất có "Đã mất" và nền xám nhạt,
 * người của tôi có huy hiệu "Tôi". Là <button> để dùng được bằng bàn phím + đọc được bằng trình đọc màn hình.
 */
/** Xấp xỉ danh xưng theo đời tương đối — chỉ hiện khi delta rõ ràng và không phải chính mình */
function genLabel(delta: number, gender: string): string {
  if (delta <= -3) return 'Cụ'
  if (delta === -2) return gender === 'female' ? 'Bà' : 'Ông'
  if (delta === -1) return gender === 'female' ? 'Mẹ/Cô/Dì' : 'Bố/Chú/Bác'
  if (delta === 1) return 'Con'
  if (delta === 2) return 'Cháu'
  if (delta >= 3) return 'Chắt'
  return ''
}

function PersonCardImpl({ person, x, y, w, h, selected, pulse, ghost, spouse, dimmed, hasChildren, childCount = 0, hasHidden, collapsed, relativeGen, onSelect, onToggle }: PersonCardProps) {
  const life = lifeText(person)
  const genderMark = person.gender === 'male' ? '♂ Nam' : person.gender === 'female' ? '♀ Nữ' : ''
  const border = person.gender === 'male' ? 'border-l-sky-500' : person.gender === 'female' ? 'border-l-rose-400' : 'border-l-stone-400'
  const label = [person.display_name, GENDER_LABEL[person.gender], life, person.is_deceased ? 'đã mất' : '', person.is_me ? 'là bạn' : '', ghost ? 'xuất hiện lần nữa, bấm để tới thẻ chính' : ''].filter(Boolean).join(', ')
  const expanded = !(collapsed || hasHidden)
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h }} data-person-id={person.id}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={!!selected}
        onClick={() => onSelect(person.id, !!ghost)}
        className={[
          'w-full h-full flex items-center gap-3 pl-3 pr-2.5 pb-1.5 text-left rounded-2xl border border-l-[6px] bg-surface shadow-sm transition-[box-shadow,transform]',
          'hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          border,
          selected ? 'ring-4 ring-primary/40 border-primary shadow-md' : 'border-border',
          pulse ? 'ring-4 ring-secondary animate-pulse' : '',
          person.is_me ? 'bg-primary-light' : '',
          ghost ? 'border-dashed opacity-70' : '',
          dimmed ? 'opacity-30' : '',
          person.is_deceased ? 'bg-stone-50 dark:bg-surface' : '',
        ].join(' ')}
      >
        <Avatar src={person.avatar_url} name={person.display_name} size="md" ring={person.is_me} className={person.is_deceased ? 'grayscale' : ''} />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-ink leading-snug line-clamp-2">{person.display_name}</span>
          {life && <span className="mt-0.5 block text-[13.5px] font-medium text-ink-soft truncate">{life}</span>}
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {person.is_me && <span className="text-[11px] font-bold px-2 rounded-full bg-primary text-white">Tôi</span>}
            {!person.is_me && relativeGen !== undefined && relativeGen !== 0 && genLabel(relativeGen, person.gender) && (
              <span className="text-[11px] font-semibold px-2 rounded-full bg-secondary-light/70 text-secondary-dark">{genLabel(relativeGen, person.gender)}</span>
            )}
            {spouse && <span className="text-[11px] font-semibold px-2 rounded-full bg-warm-100 text-ink-soft">Vợ/chồng</span>}
            {person.is_deceased && <span className="text-[11px] font-semibold px-2 rounded-full bg-stone-200 text-stone-700">Đã mất</span>}
            {!person.is_me && !spouse && !person.is_deceased && genderMark && <span aria-hidden="true" className="text-[11px] text-muted">{genderMark}</span>}
          </span>
        </span>
      </button>
      {!ghost && (hasChildren || hasHidden) && (
        <button
          type="button"
          aria-label={expanded ? 'Thu gọn con cháu' : `Mở rộng — còn ${childCount} người ẩn`}
          onClick={e => { e.stopPropagation(); onToggle(person.id) }}
          className="group absolute left-1/2 top-full -translate-x-1/2 -translate-y-[40%] h-11 px-1 flex items-center justify-center focus:outline-none"
        >
          {expanded ? (
            <span className="h-7 w-7 inline-flex items-center justify-center rounded-full border border-border bg-surface text-ink-soft text-sm font-bold shadow-sm group-hover:bg-primary-light group-hover:text-primary group-focus-visible:ring-2 group-focus-visible:ring-primary transition-colors">−</span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-primary border border-primary text-white text-[12px] font-bold shadow-sm group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-primary transition-colors whitespace-nowrap">
              +{childCount > 0 ? childCount : ''} <span className="font-medium opacity-80">người</span>
            </span>
          )}
        </button>
      )}
    </div>
  )
}

export const PersonCard = memo(PersonCardImpl)
