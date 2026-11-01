import { ReactNode } from 'react'
import { Icon } from './Icon'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  message?: string
  action?: ReactNode
  className?: string
}

/**
 * Khối "chưa có gì" theo `01 · Components`: thẻ trắng viền mảnh, icon trong viên kem, tiêu đề Baloo,
 * câu gợi ý và (tuỳ chọn) một nút hành động. Không dùng màu đỏ, không dùng chữ "lỗi".
 * Màn mới nên dùng `StateEmpty` / `StateEmptyElder` (StateBlocks.tsx); component này giữ props cũ cho
 * các nơi đang dùng.
 */
export function EmptyState({ icon, title, message, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`text-center py-10 px-6 bg-surface border border-border rounded-3xl animate-fade-in ${className}`}>
      <div className="inline-flex h-10 min-w-[64px] px-4 mb-4 rounded-full bg-primary-light text-ink items-center justify-center text-2xl leading-none">
        {icon ?? <Icon name="image" size={24} />}
      </div>
      <h3 className="text-lg font-extrabold text-ink mb-1.5 leading-tight">{title}</h3>
      {message && <p className="text-sm font-medium text-ink-soft mb-5 max-w-sm mx-auto leading-relaxed">{message}</p>}
      {action}
    </div>
  )
}
