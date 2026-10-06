import { AddRelativeMode } from '../../services/familyTreeService'
import { RELATIVE_LABEL } from './AddRelativeModal'

interface AddRelativeMenuProps {
  onPick: (mode: AddRelativeMode) => void
  /** không có cha/mẹ trong cây → "Anh/Chị/Em" cần thêm cha/mẹ trước */
  hasParents: boolean
  className?: string
}

const MODES: AddRelativeMode[] = ['add-parent', 'add-child', 'add-spouse', 'add-sibling']

/** Hàng nút “+ Cha/Mẹ · + Con · + Vợ/Chồng · + Anh/Chị/Em” — thêm người thân nhanh theo ngữ cảnh. */
export function AddRelativeMenu({ onPick, hasParents, className = '' }: AddRelativeMenuProps) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`} role="group" aria-label="Thêm người thân">
      {MODES.map(m => {
        const disabled = m === 'add-sibling' && !hasParents
        return (
          <button
            key={m}
            type="button"
            disabled={disabled}
            title={disabled ? 'Hãy thêm cha/mẹ trước, rồi mới thêm anh/chị/em' : undefined}
            onClick={() => onPick(m)}
            className="inline-flex items-center gap-1 rounded-xl border border-primary/40 bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-light disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span aria-hidden="true">+</span> {RELATIVE_LABEL[m]}
          </button>
        )
      })}
    </div>
  )
}
