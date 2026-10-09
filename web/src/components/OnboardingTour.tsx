import { useState } from 'react'
import { useMountTransition } from '../hooks/useMountTransition'

const SEEN_KEY = 'onboarding_tour_seen_v1'

/** Đã xem tour giới thiệu lần đầu chưa — gọi trước khi mount `OnboardingTour`. */
export function hasSeenOnboardingTour(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    // Trình duyệt chặn localStorage (chế độ ẩn danh nghiêm ngặt...) — coi như chưa xem,
    // không chặn người dùng dùng app chỉ vì không lưu được cờ này.
    return true
  }
}

interface Step {
  icon: string
  title: string
  description: string
}

const STEPS: Step[] = [
  {
    icon: '👋',
    title: 'Chào mừng đến với Golden Memories',
    description: 'Nơi cả gia đình cùng lưu giữ kỷ niệm, nhắc nhau ngày giỗ và gửi yêu thương mỗi ngày.',
  },
  {
    icon: '📸',
    title: 'Dòng thời gian kỷ niệm',
    description: 'Chụp và lưu ảnh gia đình theo từng sự kiện — ai cũng xem lại được, mọi lúc.',
  },
  {
    icon: '📅',
    title: 'Lịch Âm thông minh',
    description: 'Tự động nhớ ngày giỗ, lễ Tết theo Âm lịch và nhắc trước để không bao giờ bỏ lỡ.',
  },
  {
    icon: '💌',
    title: 'Lời chúc & Sức khỏe',
    description: 'Gửi lời chúc, thả tim cho người thân, và theo dõi bước chân, uống thuốc mỗi ngày.',
  },
]

/**
 * Tour giới thiệu 4 tính năng lõi khi mở web lần đầu — chỉ hiện 1 lần (cờ localStorage,
 * riêng theo trình duyệt), chỉ dùng ở giao diện Con cháu (Ông bà có `ElderHomePage` tối
 * giản riêng, không cần thêm overlay). Xem docs/project/ui-ux-upgrade-plan.md mục 6
 * Giai đoạn D, mục 12 "Onboarding tour".
 *
 * `open` do cha điều khiển và LUÔN render component này (không bọc `{open && <...>}`) —
 * `useMountTransition` mới là cái quyết định lúc nào thật sự gỡ khỏi DOM, để kịp chạy
 * animation đóng (fade-out/scale-out) thay vì tour biến mất đột ngột khi bấm "Bỏ qua".
 */
export function OnboardingTour({ open, onDone }: { open: boolean; onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const step = STEPS[index]
  const isLast = index === STEPS.length - 1
  const { shouldRender, isExiting } = useMountTransition(open, 180)

  const finish = () => {
    try { localStorage.setItem(SEEN_KEY, '1') } catch { /* xem ghi chú ở hasSeenOnboardingTour */ }
    onDone()
  }

  if (!shouldRender) return null

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
      <div className={`absolute inset-0 bg-ink/50 backdrop-blur-sm ${isExiting ? 'animate-fade-out' : 'animate-fade-in'}`} />
      <div className={`relative w-full max-w-md bg-surface rounded-4xl shadow-lg overflow-hidden ${isExiting ? 'animate-scale-out' : 'animate-scale-in'}`}>
        <button
          onClick={finish}
          className="absolute top-4 right-4 text-sm font-bold text-ink-faint hover:text-ink-soft transition-colors"
        >
          Bỏ qua
        </button>

        <div className="flex flex-col items-center text-center px-8 pt-16 pb-8">
          <div className="w-28 h-28 rounded-full bg-primary-light flex items-center justify-center text-6xl mb-6">
            {step.icon}
          </div>
          <h2 className="font-display text-xl font-bold text-ink mb-2">{step.title}</h2>
          <p className="text-sm text-ink-soft leading-relaxed">{step.description}</p>
        </div>

        <div className="flex items-center justify-center gap-2 pb-6">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-primary' : 'w-2 bg-warm-200'}`}
            />
          ))}
        </div>

        <button
          onClick={() => (isLast ? finish() : setIndex((i) => i + 1))}
          className="w-full bg-gradient-to-r from-primary to-primary-mid text-white font-bold py-4 hover:brightness-105 transition-[filter,transform] active:scale-[0.99]"
        >
          {isLast ? 'Bắt đầu' : 'Tiếp theo'}
        </button>
      </div>
    </div>
  )
}
