import { memo } from 'react'
import { Avatar } from '../Avatar'
import { lifeSpan, TreePerson } from '../../services/familyTreeService'

interface PersonCardProps {
  person: TreePerson
  x: number; y: number; w: number; h: number
  selected?: boolean
  /** thẻ mờ: người đã có thẻ thật ở nơi khác trên cây */
  ghost?: boolean
  /** vợ/chồng đứng cạnh (không phải dòng dõi) */
  spouse?: boolean
  dimmed?: boolean
  hasChildren?: boolean
  hasHidden?: boolean
  collapsed?: boolean
  onSelect: (id: string, ghost: boolean) => void
  onToggle: (id: string) => void
}

const GENDER_LABEL: Record<string, string> = { male: 'Nam', female: 'Nữ' }

/**
 * Thẻ người trên cây. Không phụ thuộc màu để phân biệt: giới tính có chữ (♂ Nam / ♀ Nữ), người đã mất có dấu † và chữ "đã mất",
 * người của tôi có huy hiệu "Tôi". Là <button> để dùng được bằng bàn phím + đọc được bằng trình đọc màn hình.
 */
function PersonCardImpl({ person, x, y, w, h, selected, ghost, spouse, dimmed, hasChildren, hasHidden, collapsed, onSelect, onToggle }: PersonCardProps) {
  const span = lifeSpan(person)
  const genderMark = person.gender === 'male' ? '♂' : person.gender === 'female' ? '♀' : ''
  const border = person.gender === 'male' ? 'border-l-sky-500' : person.gender === 'female' ? 'border-l-rose-400' : 'border-l-stone-400'
  const label = [person.display_name, GENDER_LABEL[person.gender], span, person.is_deceased ? 'đã mất' : '', person.is_me ? 'là bạn' : '', ghost ? 'xuất hiện lần nữa, bấm để tới thẻ chính' : ''].filter(Boolean).join(', ')
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h }} data-person-id={person.id}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={!!selected}
        onClick={() => onSelect(person.id, !!ghost)}
        className={[
          'w-full h-full flex items-center gap-2.5 pl-2.5 pr-2 text-left rounded-xl border border-l-4 bg-surface shadow-sm transition-shadow',
          'hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          border,
          selected ? 'ring-2 ring-primary border-primary' : 'border-border',
          person.is_me ? 'bg-primary-light' : '',
          ghost ? 'border-dashed opacity-70' : '',
          dimmed ? 'opacity-30' : '',
          person.is_deceased ? 'bg-stone-50 dark:bg-surface' : '',
        ].join(' ')}
      >
        <Avatar src={person.avatar_url} name={person.display_name} size="md" ring={person.is_me} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold text-ink leading-tight line-clamp-2">{person.display_name}</span>
          <span className="mt-0.5 block text-[11px] text-muted truncate">
            {genderMark && <span aria-hidden="true" className="mr-1">{genderMark}</span>}
            {person.is_deceased && <span aria-hidden="true" className="mr-1">†</span>}
            {span || (GENDER_LABEL[person.gender] ?? '')}
          </span>
          {(person.is_me || spouse) && (
            <span className="mt-0.5 inline-block text-[10px] font-semibold px-1.5 rounded-full bg-primary text-white">
              {person.is_me ? 'Tôi' : 'Vợ/chồng'}
            </span>
          )}
        </span>
      </button>
      {!ghost && (hasChildren || hasHidden) && (
        <button
          type="button"
          aria-label={collapsed || hasHidden ? 'Mở rộng con cháu' : 'Thu gọn con cháu'}
          onClick={e => { e.stopPropagation(); onToggle(person.id) }}
          className="absolute left-1/2 -bottom-3 -translate-x-1/2 w-6 h-6 rounded-full bg-surface border border-border text-xs font-bold text-ink-soft shadow-sm hover:bg-primary-light hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {collapsed || hasHidden ? '+' : '−'}
        </button>
      )}
    </div>
  )
}

export const PersonCard = memo(PersonCardImpl)
