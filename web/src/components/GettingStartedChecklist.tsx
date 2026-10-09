import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'

interface ChecklistState {
  hasMembers: boolean   // true khi đã có ≥2 thành viên (không tính chính mình)
  hasMemory: boolean    // true khi đã có ít nhất 1 kỷ niệm
  hasEvent: boolean     // true khi đã có ít nhất 1 sự kiện sắp tới
  hasElder?: boolean    // true khi gia đình có ít nhất 1 thành viên vai Ông bà
  hasMedication?: boolean // true khi ông/bà đã có ít nhất 1 lịch nhắc thuốc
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
export function GettingStartedChecklist({ hasMembers, hasMemory, hasEvent, hasElder, hasMedication }: ChecklistState) {
  const navigate = useNavigate()
  // Bước 4 (chăm sóc) chỉ tính vào allDone khi gia đình có ông bà — nếu không có thì bỏ qua
  const careRequired = hasElder === true
  const allDone = hasMembers && hasMemory && hasEvent && (!careRequired || hasMedication)

  if (allDone) return null

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, '1') } catch { /* private window */ }
    // force re-render bằng cách reload — component cha sẽ re-check hasGettingStartedDismissed()
    window.location.reload()
  }

  const baseItems = [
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
  // Bước 4 chỉ hiện khi gia đình có thành viên ông bà — liên kết Luồng Chăm sóc vào hành trình người mới
  const careItem = careRequired ? [{
    done: hasMedication ?? false,
    icon: 'bandaids' as const,
    title: 'Thêm lịch nhắc thuốc cho người thân',
    desc: 'Nhắc giờ uống thuốc mỗi ngày — không bao giờ bỏ lỡ liều quan trọng',
    cta: 'Thiết lập ngay',
    onCta: () => navigate('/health/medications'),
  }] : []
  const items = [...baseItems, ...careItem]

  const doneCount = items.filter(i => i.done).length

  return (
    <div className="bg-primary-light/40 border border-primary/20 rounded-3xl p-5 md:p-6 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink leading-tight">
            🚀 Bắt đầu với {items.length} bước đầu tiên
          </h2>
          <p className="text-xs font-medium text-ink-soft mt-1">
            {doneCount}/{items.length} hoàn thành
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0 mt-0.5">
          <button
            type="button"
            onClick={() => navigate('/getting-started')}
            className="text-xs font-bold text-primary hover:text-primary-dark transition-colors"
          >
            Wizard →
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="text-xs font-semibold text-ink-faint hover:text-ink-soft transition-colors"
          >
            Ẩn
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-primary/20 rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${(doneCount / items.length) * 100}%` }}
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
