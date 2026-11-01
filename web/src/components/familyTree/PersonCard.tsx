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
  /** quan hệ với người xem — chỉ những quan hệ đọc trực tiếp được từ dữ liệu (cha mẹ, con, vợ chồng, anh chị em) */
  relation?: TreeRelation
  onSelect: (id: string, ghost: boolean) => void
  onToggle: (id: string) => void
}

export type TreeRelation = 'Bố' | 'Mẹ' | 'Con' | 'Vợ/chồng' | 'Anh chị em'

const GENDER_LABEL: Record<string, string> = { male: 'Nam', female: 'Nữ' }

/**
 * Thẻ người trên cây (docs/design/cay-gia-pha.md mục 3): tên đầy đủ (tối đa 2 dòng), "1950 – nay · 76 tuổi" / "1930 – 2005 · thọ 75".
 * Giới tính: viền trái theo token `tree.*` + `aria-label` (không còn ♂/♀ trên hàng nhãn); đã mất: nền `tree.deceased` + nhãn "Đã mất".
 * Hàng nhãn tối đa 2, ưu tiên: Tôi → Đã mất → quan hệ → Vợ/chồng. Là <button> để dùng được bằng bàn phím + trình đọc màn hình.
 */
function PersonCardImpl({ person, x, y, w, h, selected, pulse, ghost, spouse, dimmed, hasChildren, childCount = 0, hasHidden, collapsed, relation, onSelect, onToggle }: PersonCardProps) {
  const life = lifeText(person)
  const border = person.gender === 'male' ? 'border-l-tree-male' : person.gender === 'female' ? 'border-l-tree-female' : 'border-l-tree-unknown'
  const label = [person.display_name, GENDER_LABEL[person.gender], life, relation ? `quan hệ: ${relation}` : '', person.is_deceased ? 'đã mất' : '', person.is_me ? 'là bạn' : '', ghost ? 'xuất hiện lần nữa, bấm để tới thẻ chính' : ''].filter(Boolean).join(', ')
  const tags: { text: string; cls: string }[] = []
  if (person.is_me) tags.push({ text: 'Tôi', cls: 'bg-primary text-on-primary' })
  if (person.is_deceased) tags.push({ text: 'Đã mất', cls: 'bg-tree-deceased text-ink-soft border border-border' })
  if (relation && !person.is_me) tags.push({ text: relation, cls: 'bg-secondary-light text-secondary-dark' })
  if (spouse && relation !== 'Vợ/chồng') tags.push({ text: 'Vợ/chồng', cls: 'bg-warm-100 text-ink-soft' })
  const expanded = !(collapsed || hasHidden)
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h }} data-person-id={person.id}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={!!selected}
        onClick={() => onSelect(person.id, !!ghost)}
        className={[
          'w-full h-full flex items-center gap-[11px] pl-3 pr-2.5 py-[11px] text-left rounded-[17px] border border-l-[6px] shadow-sm transition-[box-shadow,transform]',
          'hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          border,
          selected ? 'ring-4 ring-primary/40 border-primary shadow-md' : 'border-border',
          pulse ? 'ring-4 ring-secondary animate-pulse' : '',
          person.is_me ? 'bg-primary-light' : person.is_deceased ? 'bg-tree-deceased' : 'bg-surface',
          ghost ? 'border-dashed opacity-70' : '',
          dimmed ? 'opacity-30' : '',
        ].join(' ')}
      >
        <Avatar src={person.avatar_url} name={person.display_name} size="md" ring={person.is_me} className={person.is_deceased ? 'grayscale' : ''} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] leading-[1.28] font-extrabold text-ink line-clamp-2">{person.display_name}</span>
          {life && <span className="mt-0.5 block text-[12.5px] font-semibold text-ink-soft truncate">{life}</span>}
          {tags.length > 0 && (
            <span aria-hidden="true" className="mt-1 flex items-center gap-1 h-[18px] overflow-hidden">
              {tags.slice(0, 2).map(t => <span key={t.text} className={`text-[10.5px] font-extrabold leading-[18px] px-2 rounded-full whitespace-nowrap ${t.cls}`}>{t.text}</span>)}
            </span>
          )}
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
            <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-primary border border-primary text-on-primary text-[12px] font-bold shadow-sm group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-primary transition-colors whitespace-nowrap">
              +{childCount > 0 ? childCount : ''} <span className="font-medium opacity-80">người</span>
            </span>
          )}
        </button>
      )}
    </div>
  )
}

export const PersonCard = memo(PersonCardImpl)
