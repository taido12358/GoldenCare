import { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

type Tone = 'teal' | 'gold' | 'sky' | 'rose'

interface PageHeaderProps {
  title: string
  subtitle?: string
  eyebrow?: string
  icon?: ReactNode
  variant?: 'hero' | 'plain'
  tone?: Tone
  backTo?: string
  backLabel?: string
  actions?: ReactNode
}

const tones: Record<Tone, string> = {
  teal: 'from-primary-dark via-primary to-primary-mid',
  gold: 'from-secondary-dark via-secondary to-amber-500',
  sky:  'from-info-dark via-info to-info-mid',
  rose: 'from-rose-600 via-danger to-pink-500',
}
// Độ đục lớp gradient phủ lên ảnh gỗ — đủ để giữ mã màu từng trang, vẫn hở vân gỗ.
const TONE_OVERLAY_OPACITY = 'opacity-80'

export function PageHeader({
  title, subtitle, eyebrow, icon,
  variant = 'plain', tone = 'teal',
  backTo, backLabel = 'Quay lại', actions,
}: PageHeaderProps) {
  const navigate = useNavigate()

  const back = backTo ? (
    <button
      onClick={() => navigate(backTo)}
      className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink transition-colors group"
    >
      <span className="transition-transform group-hover:-translate-x-0.5">←</span> {backLabel}
    </button>
  ) : null

  if (variant === 'hero') {
    return (
      <div className="space-y-4">
        {back}
        <div className="bg-figma-gradient relative overflow-hidden rounded-4xl p-6 md:p-8 text-white shadow-premium animate-fade-in">
          <div className={`absolute inset-0 bg-gradient-to-r ${tones[tone]} ${TONE_OVERLAY_OPACITY}`} />
          <div className="absolute right-0 top-0 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute left-1/3 bottom-0 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {icon && (
                <div className="relative w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/15 flex items-center justify-center text-3xl flex-shrink-0 shadow-sm">
                  {icon}
                  <span className="absolute -top-1.5 -right-1.5 text-secondary text-xs drop-shadow-sm animate-pulse-subtle">✨</span>
                </div>
              )}
              <div>
                {eyebrow && <p className="text-xs font-bold uppercase tracking-wider text-white/80 mb-1">{eyebrow}</p>}
                <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">{title}</h1>
                {subtitle && <p className="text-sm font-medium text-white/90 mt-1.5">{subtitle}</p>}
              </div>
            </div>
            {actions && <div className="flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {back}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {icon && (
            <div className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center text-2xl flex-shrink-0">
              {icon}
            </div>
          )}
          <div>
            {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
            <h1 className="font-display text-2xl md:text-3xl font-bold text-ink tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm font-semibold text-muted mt-1">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
      </div>
    </div>
  )
}
