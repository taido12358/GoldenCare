import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { useAuthStore } from '../store/useAuthStore'
import { PLANS } from '../config/constants'
import type { PlanId } from '../config/constants'

interface Props {
  feature: string       // tên tính năng bị khoá, vd "Theo dõi bước chân"
  minPlan: PlanId       // gói tối thiểu cần, vd 'basic'
  compact?: boolean     // true = hiện nhỏ gọn (1 dòng), false = card đầy đủ
}

export function UpgradePrompt({ feature, minPlan, compact = false }: Props) {
  const navigate = useNavigate()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const plan = PLANS[minPlan]

  // Ông bà không bao giờ thấy gói/nâng cấp (ràng buộc i) — chặn ngay tại component dùng chung.
  if (isElder) return null

  if (compact) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-warm-50 border border-border/60 rounded-xl text-sm">
        <Icon name="lock" size={14} className="text-primary flex-shrink-0" />
        <span className="text-ink-soft font-medium flex-1">{feature} — yêu cầu gói <strong className="text-primary">{plan.label}</strong></span>
        <button
          onClick={() => navigate('/subscription')}
          className="text-xs font-bold text-primary whitespace-nowrap"
        >
          Nâng cấp
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 py-10 px-6 text-center bg-warm-50 border border-border/40 rounded-3xl animate-scale-in" style={{ opacity: 0 }}>
      <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center animate-bounce-in" style={{ animationDelay: '60ms', opacity: 0 }}>
        <Icon name="lock" size={24} className="text-primary" />
      </div>
      <div>
        <p className="font-extrabold text-ink text-base mb-1">{feature}</p>
        <p className="text-sm font-medium text-muted">
          Tính năng này yêu cầu gói <strong className="text-primary">{plan.label}</strong> trở lên.
        </p>
      </div>
      <button
        onClick={() => navigate('/subscription')}
        className="px-6 py-2.5 bg-primary text-white rounded-full text-sm font-bold shadow-sm active:scale-95 transition-transform"
      >
        Nâng cấp lên {plan.label}
      </button>
    </div>
  )
}
