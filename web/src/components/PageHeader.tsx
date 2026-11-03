import { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { HeaderBanner } from './HeaderBanner'

// `tone` giữ lại để tương thích với các trang cũ; ảnh bìa nay lấy từ lựa chọn của người dùng (xem HeaderBanner).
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
  /** Hiện nút máy ảnh "Đổi ảnh bìa" trên banner (dùng ở Trang chủ). */
  editableCover?: boolean
}

/**
 * Tiêu đề trang: banner ảnh bìa của người dùng. `hero` = banner cao (trang chính), `plain` = thanh thấp (trang con).
 * Nút ở `actions` ở dạng `plain` được đặt trong khung kính sáng để các nút kiểu nền sáng vẫn đọc được trên ảnh.
 */
export function PageHeader({
  title, subtitle, eyebrow, icon,
  variant = 'plain',
  backTo, backLabel = 'Quay lại', actions, editableCover = false,
}: PageHeaderProps) {
  const navigate = useNavigate()
  const hero = variant === 'hero'

  const back = backTo ? (
    <button
      onClick={() => navigate(backTo)}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink transition-colors group"
    >
      <Icon name="arrow-left" size={16} weight="bold" className="transition-transform group-hover:-translate-x-0.5" /> {backLabel}
    </button>
  ) : null

  return (
    <div className="space-y-4 animate-slide-down" style={{ opacity: 0 }}>
      {back}
      <HeaderBanner size={hero ? 'hero' : 'compact'} editable={editableCover}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {icon && (
              <div className={`${hero ? 'w-14 h-14' : 'w-11 h-11'} rounded-[10px] flex items-center justify-center flex-shrink-0 text-3xl bg-white/20 text-white animate-bounce-in`} style={{ animationDelay: '60ms', opacity: 0 }}>
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {eyebrow && <p className="text-sm font-medium uppercase tracking-[0.18em] text-white/90 mb-1.5">{eyebrow}</p>}
              <h1 className={`${hero ? 'text-2xl md:text-[34px] tracking-[-0.06em]' : 'text-xl md:text-2xl tracking-tight'} leading-tight font-display font-extrabold`}>{title}</h1>
              {subtitle && <p className={`${hero ? 'text-sm mt-2.5' : 'text-[13px] mt-1'} font-medium text-white/90`}>{subtitle}</p>}
            </div>
          </div>
          {actions && (
            <div className={`flex flex-wrap gap-2 flex-shrink-0 ${hero ? '' : 'bg-white/90 rounded-2xl p-1.5 backdrop-blur text-ink'}`}>{actions}</div>
          )}
        </div>
      </HeaderBanner>
    </div>
  )
}
