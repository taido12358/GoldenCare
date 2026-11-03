import { useNavigate } from 'react-router-dom'
import { Button } from './Button'
import { Icon, type IconName } from './Icon'

/**
 * 4 khối trạng thái dùng chung theo `01 · Components` — `State / Rỗng`, `State / Lỗi`,
 * `State / Rỗng — Ông bà`, `State / Lỗi — Ông bà`. Mọi màn dùng lại 4 khối này, không tự vẽ riêng.
 *
 * Quy tắc thiết kế (progress.md, "Tình trạng 4 trạng thái"):
 * - Rỗng: KHÔNG dùng màu đỏ, KHÔNG dùng chữ "lỗi"; luôn gợi ý một hành động cụ thể.
 * - Lỗi: LUÔN có nút "Thử lại", không hiện mã lỗi kỹ thuật.
 * - Bản ông bà: chữ ≥ 24px (ràng buộc ii — thiết kế ghi ≥ 22px nhưng hợp đồng là 18pt = 24px), nút cao ≥ 64px, câu chữ chỉ việc cụ thể, luôn có lối về trang chính.
 */

interface StateEmptyProps {
  title?: string
  message?: string
  icon?: IconName
  /** Nhãn nút hành động; bỏ trống `onAction` thì không hiện nút. */
  actionLabel?: string
  onAction?: () => void
  className?: string
}

interface StateErrorProps {
  title?: string
  message?: string
  icon?: IconName
  onRetry: () => void
  retrying?: boolean
  className?: string
}

function StateShell({ elder, icon, title, message, className = '', children }: {
  elder: boolean
  icon: IconName
  title: string
  message?: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div
      className={`bg-surface border border-border rounded-3xl text-center flex flex-col items-center animate-fade-in ${elder ? 'px-8 py-12 gap-5' : 'px-6 py-10 gap-3'} ${className}`}
    >
      <span className={`inline-flex items-center justify-center rounded-full bg-primary-light text-ink animate-bounce-in ${elder ? 'h-12 min-w-[96px] px-6' : 'h-10 min-w-[80px] px-5'}`} style={{ opacity: 0 }}>
        <Icon name={icon} size={elder ? 32 : 26} />
      </span>
      <h3 className={`font-display font-extrabold text-ink leading-tight animate-slide-up ${elder ? 'text-[28px]' : 'text-lg'}`} style={{ animationDelay: '80ms', opacity: 0 }}>{title}</h3>
      {message && (
        <p className={`text-ink-soft max-w-md leading-snug ${elder ? 'text-2xl' : 'text-[15px]'}`}>{message}</p>
      )}
      {children}
    </div>
  )
}

/** Rỗng — bản con cháu/phụ huynh. */
export function StateEmpty({
  title = 'Chưa có gì ở đây',
  message = 'Khi có dữ liệu, nội dung sẽ hiện ở chỗ này.',
  icon = 'image',
  actionLabel = 'Bắt đầu',
  onAction,
  className,
}: StateEmptyProps) {
  return (
    <StateShell elder={false} icon={icon} title={title} message={message} className={className}>
      {onAction && <Button onClick={onAction} className="mt-1">{actionLabel}</Button>}
    </StateShell>
  )
}

/** Lỗi — bản con cháu/phụ huynh. Luôn có nút "Thử lại". */
export function StateError({
  title = 'Chưa tải được',
  message = 'Có thể mạng đang chập chờn. Bấm Thử lại, nếu vẫn không được thì mở lại sau ít phút.',
  icon = 'warning',
  onRetry,
  retrying,
  className,
}: StateErrorProps) {
  return (
    <StateShell elder={false} icon={icon} title={title} message={message} className={className}>
      <Button onClick={onRetry} loading={retrying} className="mt-1">Thử lại</Button>
    </StateShell>
  )
}

/** Rỗng — bản ông bà. Mặc định nút đưa về trang chính của ông bà. */
export function StateEmptyElder({
  title = 'Chưa có gì ở đây',
  message = 'Khi con cháu gửi, nội dung sẽ hiện ở đây.',
  icon = 'image',
  actionLabel = 'Về trang chính',
  onAction,
  className,
}: StateEmptyProps) {
  const navigate = useNavigate()
  return (
    <StateShell elder icon={icon} title={title} message={message} className={className}>
      <Button
        size="lg"
        onClick={onAction ?? (() => navigate('/elder-home'))}
        className="min-h-[64px] px-10 !text-2xl mt-1"
      >
        {actionLabel}
      </Button>
    </StateShell>
  )
}

/** Lỗi — bản ông bà. Luôn có nút "Thử lại" cỡ lớn. */
export function StateErrorElder({
  title = 'Chưa xem được',
  message = 'Bác bấm nút Thử lại giúp con nhé. Nếu vẫn chưa được, bác gọi cho con cháu.',
  icon = 'warning',
  onRetry,
  retrying,
  className,
}: StateErrorProps) {
  return (
    <StateShell elder icon={icon} title={title} message={message} className={className}>
      <Button
        size="lg"
        onClick={onRetry}
        loading={retrying}
        className="min-h-[64px] px-10 !text-2xl mt-1"
      >
        Thử lại
      </Button>
    </StateShell>
  )
}
