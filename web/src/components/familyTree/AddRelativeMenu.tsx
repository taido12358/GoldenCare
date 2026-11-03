import { useState } from 'react'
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
  const [hint, setHint] = useState(false)
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Thêm người thân">
        {MODES.map((m, i) => (
          <button
            key={m}
            type="button"
            onClick={() => { if (m === 'add-sibling' && !hasParents) { setHint(true); return } setHint(false); onPick(m) }}
            className="inline-flex items-center gap-1 min-h-[44px] rounded-xl border border-primary/40 bg-surface px-3.5 text-sm font-semibold text-primary hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in"
            style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}
          >
            <span aria-hidden="true">+</span> {RELATIVE_LABEL[m]}
          </button>
        ))}
      </div>
      {hint && <p role="status" className="mt-2 text-sm font-medium text-secondary bg-secondary-light rounded-xl px-3 py-2">Muốn thêm anh chị em, bạn thêm cha hoặc mẹ của người này trước nhé.</p>}
    </div>
  )
}
