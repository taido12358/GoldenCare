import { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'

// `tone` giữ lại để tương thích với các trang cũ; thiết kế Figma chỉ có MỘT nhận diện cam nên mọi
// tone đều dùng cùng gradient cam → cam 20% của banner.
type Tone = 'teal' | 'gold' | 'sky' | 'rose'

interface PageHeaderProps {
  title: string
  subtitle?: string
  eyebrow?: ReactNode
  icon?: ReactNode
  variant?: 'hero' | 'plain'
  tone?: Tone
  backTo?: string
  backLabel?: string
  actions?: ReactNode
}

export function PageHeader({
  title, subtitle, eyebrow, icon,
  variant = 'plain',
  backTo, backLabel = 'Quay lại', actions,
}: PageHeaderProps) {
  const navigate = useNavigate()

  const back = backTo ? (
    <button
      onClick={() => navigate(backTo)}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink transition-colors group"
    >
      <Icon name="arrow-left" size={16} weight="bold" className="transition-transform group-hover:-translate-x-0.5" /> {backLabel}
    </button>
  ) : null

  const iconBox = (hero: boolean) => icon && (
    <div className={`w-14 h-14 rounded-[10px] flex items-center justify-center flex-shrink-0 text-3xl ${hero ? 'bg-white/20 text-white' : 'bg-primary-light text-primary'}`}>
      {icon}
    </div>
  )

  // Banner (Figma "Chào ngày mới"): gradient cam → cam 20%, bo 23px, đổ bóng nhỏ, chữ trắng.
  if (variant === 'hero') {
    return (
      <div className="space-y-4">
        {back}
        <div className="bg-figma-gradient rounded-3xl shadow-md text-white px-6 md:px-[37px] py-7 md:py-[31px] animate-fade-in">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {iconBox(true)}
              <div>
                {eyebrow && <p className="text-sm md:text-base font-medium uppercase tracking-[0.18em] text-white/90 mb-2">{eyebrow}</p>}
                <h1 className="text-2xl md:text-[34px] leading-tight font-semibold tracking-[-0.06em]">{title}</h1>
                {subtitle && <p className="text-sm font-medium text-white/90 mt-2.5">{subtitle}</p>}
              </div>
            </div>
            {actions && <div className="flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
          </div>
        </div>
      </div>
    )
  }

  // Tiêu đề trang (Figma): chữ cam SemiBold ~26px.
  return (
    <div className="space-y-4">
      {back}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {iconBox(false)}
          <div>
            {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
            <h1 className="text-2xl md:text-[26px] leading-tight font-semibold text-primary tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm font-medium text-muted mt-1">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
      </div>
    </div>
  )
}
