import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'

interface ChecklistState {
  hasMembers: boolean   // true khi đã có ≥2 thành viên (không tính chính mình)
  hasMemory: boolean    // true khi đã có ít nhất 1 kỷ niệm
  hasEvent: boolean     // true khi đã có ít nhất 1 sự kiện sắp tới
}

const DISMISS_KEY = 'getting_started_dismissed_v1'

export function hasGettingStartedDismissed(): boolean {
  try { return localStorage.getItem(DISMISS_KEY) === '1' } catch { return false }
}

/**
 * Checklist "3 việc đầu tiên nên làm" — hiện ở trang chủ Con cháu khi gia đình
 * mới tạo chưa có thành viên/kỷ niệm/sự kiện. Tự ẩn khi cả 3 việc hoàn thành
 * hoặc khi người dùng bấm bỏ qua (cờ localStorage).
 *
 * Mỗi mục tick theo dữ liệu thật từ API (không cần thao tác thêm), có nút CTA
 * dẫn thẳng đến đúng tính năng.
 */
export function GettingStartedChecklist({ hasMembers, hasMemory, hasEvent }: ChecklistState) {
  const navigate = useNavigate()
  const allDone = hasMembers && hasMemory && hasEvent

  if (allDone) return null

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, '1') } catch { /* private window */ }
    // force re-render bằng cách reload — component cha sẽ re-check hasGettingStartedDismissed()
    window.location.reload()
  }

  const items = [
    {
      done: hasMembers,
      icon: 'user-plus' as const,
      title: 'Mời người thân vào gia đình',
      desc: 'Chia sẻ mã mời qua Zalo hoặc SMS để kết nối',
      cta: 'Mời ngay',
      onCta: () => navigate('/family-group'),
    },
    {
      done: hasMemory,
      icon: 'images' as const,
      title: 'Đăng kỷ niệm đầu tiên',
      desc: 'Một bức ảnh gia đình hoặc khoảnh khắc gần đây',
      cta: 'Thêm ảnh',
      onCta: () => navigate('/memories/create'),
    },
    {
      done: hasEvent,
      icon: 'calendar' as const,
      title: 'Thêm ngày giỗ hoặc sinh nhật',
      desc: 'Để không bao giờ quên ngày quan trọng của gia đình',
      cta: 'Thêm ngay',
      onCta: () => navigate('/calendar/add'),
    },
  ]

  const doneCount = items.filter(i => i.done).length

  return (
    <div className="bg-primary-light/40 border border-primary/20 rounded-3xl p-5 md:p-6 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink leading-tight">
            🚀 Bắt đầu với 3 bước đầu tiên
          </h2>
          <p className="text-xs font-medium text-ink-soft mt-1">
            {doneCount}/3 hoàn thành
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="text-xs font-semibold text-ink-faint hover:text-ink-soft transition-colors flex-shrink-0 mt-0.5"
        >
          Bỏ qua
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-primary/20 rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${(doneCount / 3) * 100}%` }}
        />
      </div>

      <div className="space-y-3">
        {items.map((item, i) => (
          <div
            key={i}
            className={`flex items-center gap-3 p-3 rounded-2xl transition-colors ${
              item.done ? 'bg-success-light/60 opacity-70' : 'bg-surface shadow-card/50'
            }`}
          >
            {/* Checkbox */}
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                item.done ? 'bg-success' : 'border-2 border-border bg-surface'
              }`}
            >
              {item.done && <Icon name="check" size={13} className="text-white" weight="bold" />}
            </div>

            {/* Text */}
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold leading-tight ${item.done ? 'text-ink-faint line-through' : 'text-ink'}`}>
                {item.title}
              </p>
              {!item.done && (
                <p className="text-xs font-medium text-ink-soft mt-0.5 leading-snug">{item.desc}</p>
              )}
            </div>

            {/* CTA */}
            {!item.done && (
              <button
                type="button"
                onClick={item.onCta}
                className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-dark transition-colors flex-shrink-0"
              >
                {item.cta} <Icon name="arrow-right" size={13} weight="bold" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
