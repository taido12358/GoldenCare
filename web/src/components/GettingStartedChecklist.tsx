import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from './Icon'
import { toast } from '../store/useToastStore'
import { useAvatarUpload } from '../hooks/useAvatarUpload'
import { useFamilyStore } from '../store/useFamilyStore'
import { memoryService } from '../services/memoryService'
import { getFriendlyErrorMessage } from '../utils/errorMessage'

interface ChecklistState {
  hasAvatar: boolean    // đã có ảnh đại diện
  hasMembers: boolean   // true khi đã có ≥2 thành viên (không tính chính mình)
  hasMemory: boolean    // true khi đã có ít nhất 1 kỷ niệm
  hasEvent: boolean     // true khi đã có ít nhất 1 sự kiện sắp tới
  hasElder?: boolean    // true khi gia đình có ít nhất 1 người thân lớn tuổi
  hasMedication?: boolean // true khi người thân lớn tuổi đã có ít nhất 1 lịch nhắc thuốc
  /** Gọi khi người dùng bấm "Ẩn" — cha ẩn thẻ ngay, không cần tải lại trang. */
  onDismiss: () => void
}

const DISMISS_KEY = 'getting_started_dismissed_v1'

export function hasGettingStartedDismissed(): boolean {
  try { return localStorage.getItem(DISMISS_KEY) === '1' } catch { return false }
}

interface Item {
  done: boolean
  icon: IconName
  title: string
  desc: string
  cta: string
  onCta: () => void
  steps: string[]
  /** Gợi ý cụ thể nên làm gì / đăng gì. */
  ideas?: string[]
}

/**
 * "Bắt đầu cùng nhau" — hướng dẫn từng việc đầu tiên ở Trang chủ. Mỗi việc tự tick theo dữ liệu thật, có nút đi thẳng
 * tới chức năng, và bấm "Hướng dẫn" để xem từng bước (kèm gợi ý nên đăng ảnh gì). Tự ẩn khi xong hết hoặc khi bấm Ẩn.
 */
export function GettingStartedChecklist({ hasAvatar, hasMembers, hasMemory, hasEvent, hasElder, hasMedication, onDismiss }: ChecklistState) {
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const { upload } = useAvatarUpload()
  const { currentFamily } = useFamilyStore()
  const [open, setOpen] = useState<number | null>(null)
  const [creatingMemory, setCreatingMemory] = useState(false)
  // Việc chăm sóc chỉ tính vào "xong hết" khi gia đình có người thân lớn tuổi
  const careRequired = hasElder === true
  const allDone = hasAvatar && hasMembers && hasMemory && hasEvent && (!careRequired || hasMedication)

  const [doneVisible, setDoneVisible] = useState(true)
  // Tự ẩn sau 4 giây khi tất cả xong
  useEffect(() => {
    if (!allDone || !doneVisible) return
    const t = setTimeout(() => { setDoneVisible(false); onDismiss() }, 4000)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDone])

  if (allDone) {
    if (!doneVisible) return null
    return (
      <div className="flex items-center gap-3 bg-success/10 border border-success/20 rounded-2xl px-4 py-3 animate-fade-in">
        <Icon name="check-circle" size={20} className="text-success flex-shrink-0" />
        <p className="flex-1 text-sm font-semibold text-success">Tuyệt vời! Gia đình bạn đã sẵn sàng.</p>
        <button onClick={() => { setDoneVisible(false); onDismiss() }} className="min-h-[44px] min-w-[44px] flex items-center justify-center text-success/70 hover:text-success rounded-xl">
          <Icon name="x" size={16} />
        </button>
      </div>
    )
  }

  const quickAddMemory = async () => {
    if (!currentFamily || creatingMemory) return
    setCreatingMemory(true)
    try {
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      const res = await memoryService.createMemory(currentFamily.id, {
        title: `Ảnh ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
        event_date: date,
        visibility_scope: 'family',
      })
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo, vui lòng thử lại.'))
      setCreatingMemory(false)
    }
  }

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, '1') } catch { /* private window */ }
    onDismiss()
  }

  const items: Item[] = [
    {
      done: hasAvatar,
      icon: 'camera',
      title: 'Thêm ảnh đại diện',
      desc: 'Để người thân nhận ra bạn ngay',
      cta: 'Chọn ảnh',
      onCta: () => fileRef.current?.click(),
      steps: ['Bấm “Chọn ảnh”', 'Chọn một tấm ảnh rõ mặt trong máy', 'Xong — ảnh hiện ngay ở góc phải và với cả nhà'],
    },
    {
      done: hasMembers,
      icon: 'user-plus',
      title: 'Mời người thân vào nhà',
      desc: 'Gửi mã mời qua Zalo hoặc tin nhắn',
      cta: 'Mời ngay',
      onCta: () => navigate('/family-group'),
      steps: ['Bấm "Mời ngay" bên dưới', 'Sao chép mã hoặc quét QR rồi gửi qua Zalo / tin nhắn', 'Người lớn tuổi chỉ cần quét mã QR là vào được, không cần mật khẩu'],
    },
    {
      done: hasMemory,
      icon: 'images',
      title: 'Đăng tấm ảnh đầu tiên',
      desc: 'Một khoảnh khắc gia đình gần đây',
      cta: 'Đăng ảnh',
      onCta: quickAddMemory,
      steps: ['Bấm “Đăng ảnh”', 'Đặt tên ngắn (ví dụ: “Cơm tối chủ nhật”) và chọn ngày', 'Thêm ảnh, rồi lưu — cả nhà sẽ thấy và thả tim'],
      ideas: ['Bữa cơm gia đình', 'Ảnh cũ ngày xưa (chụp lại ảnh giấy bằng điện thoại)', 'Chuyến đi hoặc dịp lễ Tết', 'Em bé lớn lên từng tháng', 'Góc nhà, vườn cây quen thuộc'],
    },
    {
      done: hasEvent,
      icon: 'calendar',
      title: 'Thêm một ngày đặc biệt',
      desc: 'Sinh nhật, ngày giỗ, kỷ niệm ngày cưới…',
      cta: 'Thêm ngày',
      onCta: () => navigate('/calendar/add'),
      steps: ['Bấm “Thêm ngày”', 'Gõ tên (ví dụ: “Sinh nhật mẹ”), chọn lặp lại hằng năm', 'Chọn nhắc trước mấy ngày — app sẽ báo bạn đúng lúc'],
    },
    ...(careRequired ? [{
      done: hasMedication ?? false,
      icon: 'bandaids' as IconName,
      title: 'Đặt lịch nhắc thuốc cho người thân',
      desc: 'Nhắc đúng giờ, không bỏ lỡ liều quan trọng',
      cta: 'Đặt lịch',
      onCta: () => navigate('/health/medications'),
      steps: ['Bấm “Đặt lịch”', 'Nhập tên thuốc và giờ uống', 'Người thân bấm “Đã uống” trên máy của họ, bạn sẽ thấy kết quả'],
    }] : []),
  ]

  const doneCount = items.filter(i => i.done).length

  return (
    <div className="bg-surface border border-border rounded-3xl p-5 md:p-6 space-y-3 animate-fade-in" data-tour="guide">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink leading-tight">Bắt đầu cùng nhau</h2>
        <button type="button" onClick={dismiss} className="text-xs font-semibold text-ink-soft hover:text-ink transition-colors flex-shrink-0 min-h-[36px] px-2 rounded-xl">
          Ẩn
        </button>
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-ink-soft">Đã xong {doneCount} trên {items.length} việc</span>
        <span className="font-bold text-primary-dark">{Math.round((doneCount / items.length) * 100)}%</span>
      </div>
      <div className="h-2 bg-primary-light rounded-full overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={doneCount} aria-label="Tiến độ bắt đầu">
        <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${(doneCount / items.length) * 100}%` }} />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async e => {
          const file = e.target.files?.[0]
          const ok = await upload(file)
          if (file) { if (ok) toast.success('Đã đổi ảnh đại diện'); else toast.error('Chưa đổi được ảnh, bạn thử ảnh khác nhé') }
          e.target.value = ''
        }}
      />

      <div className="space-y-1">
        {items.map((item, i) => {
          const expanded = open === i && !item.done
          return (
            <div key={item.title} className={`rounded-2xl transition-all duration-200 animate-slide-up ${expanded ? 'bg-bg' : ''}`} style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1 py-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${item.done ? 'bg-sage' : 'border-2 border-primary bg-surface'}`}>
                  {item.done && <Icon name="check" size={14} className="text-white" weight="bold" />}
                </div>
                <div className="flex-1 min-w-[9.5rem]">
                  <p className={`text-sm leading-tight ${item.done ? 'text-ink-soft' : 'font-semibold text-ink'}`}>{item.title}</p>
                </div>
                {!item.done && (
                  <div className="flex items-center gap-1 flex-shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : i)}
                      aria-expanded={expanded}
                      className="text-xs font-semibold text-ink-soft hover:text-primary px-2 py-2 rounded-lg"
                    >
                      Hướng dẫn
                    </button>
                    <button
                      type="button"
                      onClick={item.onCta}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary-dark hover:bg-primary-light rounded-full px-3 py-2 transition-colors"
                    >
                      {item.cta} <Icon name="chevron-right" size={16} />
                    </button>
                  </div>
                )}
              </div>
              {expanded && (
                <div className="px-4 pb-4 pt-1 space-y-3 animate-fade-in">
                  <ol className="space-y-1.5">
                    {item.steps.map((s, n) => (
                      <li key={s} className="flex gap-2.5 text-sm text-ink-soft leading-snug animate-slide-right" style={{ animationDelay: `${n * 40}ms`, opacity: 0 }}>
                        <span className="w-5 h-5 rounded-full bg-primary-light text-primary text-[11px] font-extrabold flex items-center justify-center flex-shrink-0 mt-px">{n + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                  {item.ideas && (
                    <div className="rounded-xl bg-warm-50 px-3.5 py-3">
                      <p className="text-xs font-bold text-ink mb-1.5">Gợi ý nên đăng</p>
                      <ul className="space-y-1">
                        {item.ideas.map(idea => (
                          <li key={idea} className="text-xs text-ink-soft flex gap-2"><span className="text-primary">•</span>{idea}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
