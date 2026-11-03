import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from './Icon'

/**
 * Đầu trang con theo thiết kế (vd `08 · Sức khoẻ` → Bước chân / Uống nước / Quản lý thuốc / BMI):
 * link "Quay lại …" (13px ExtraBold) → hàng tiêu đề: ô icon bo 16px nền primary-light + chữ.
 */
export function SubPageHeader({ backTo, backLabel, icon, title, subtitle, actions }: {
  backTo: string
  backLabel: string
  icon: IconName
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="space-y-3 animate-slide-down" style={{ opacity: 0 }}>
      <Link to={backTo} className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline">
        <Icon name="arrow-left" size={18} /> {backLabel}
      </Link>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light text-primary-dark flex-shrink-0"><Icon name={icon} size={24} /></span>
          <div className="min-w-0">
            <h1 className="font-display text-[26px] md:text-[30px] font-extrabold text-ink leading-tight">{title}</h1>
            {subtitle && <p className="text-sm text-ink-soft">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
      </div>
    </div>
  )
}
