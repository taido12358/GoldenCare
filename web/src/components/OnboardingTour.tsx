import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'

// Bản v2: giao diện đã đổi nhiều (ảnh bìa, thẻ người dùng, menu mới) nên mọi người xem lại một lần.
const SEEN_KEY = 'onboarding_tour_seen_v2'

/** Đã xem hướng dẫn "chỉ vào từng chỗ" lần đầu chưa — gọi trước khi mount `OnboardingTour`. */
export function hasSeenOnboardingTour(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    // Trình duyệt chặn localStorage (chế độ ẩn danh nghiêm ngặt...) — coi như đã xem,
    // không chặn người dùng dùng app chỉ vì không lưu được cờ này.
    return true
  }
}

interface Step {
  /** Giá trị của thuộc tính `data-tour` trên phần tử cần chỉ. */
  target: string
  title: string
  text: string
}

const STEPS: Step[] = [
  { target: 'cover', title: 'Ảnh bìa của bạn', text: 'Đây là ảnh bìa hiện ở đầu mọi trang. Bấm vào nút máy ảnh để đổi sang ảnh kỷ niệm của cả nhà hoặc ảnh có sẵn.' },
  { target: 'nav', title: 'Menu chính', text: 'Lịch những ngày đặc biệt, Ảnh của cả nhà, Lời chúc để trò chuyện, và cây Gia đình đều ở đây.' },
  { target: 'quick', title: 'Làm nhanh', text: 'Bấm một ô để đăng ảnh, gửi lời chúc, thêm ngày đặc biệt hoặc đặt lịch thuốc — chỉ vài giây.' },
  { target: 'user', title: 'Thẻ của bạn', text: 'Bấm vào ảnh đại diện để đổi ảnh. Cài đặt và đăng xuất cũng ở đây.' },
  { target: 'guide', title: 'Bắt đầu cùng nhau', text: 'Làm từng việc nhỏ này là đủ để cả nhà bắt đầu. Bấm “Hướng dẫn” ở mỗi việc để xem từng bước.' },
]

interface Rect { top: number; left: number; width: number; height: number }

/** Phần tử đầu tiên đang hiển thị thật (bỏ qua bản bị ẩn ở breakpoint khác). */
function findTarget(name: string): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`))
  return nodes.find(n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 }) ?? null
}

/**
 * Hướng dẫn lần đầu ở Trang chủ: làm tối nền và chỉ vào từng chỗ (ảnh bìa, menu, làm nhanh, thẻ người dùng,
 * danh sách việc đầu tiên) kèm một câu giải thích. Chỉ hiện 1 lần (cờ localStorage). Bước nào không có trên
 * màn hình hiện tại (vd thẻ người dùng ẩn ở màn hình hẹp) thì tự bỏ qua.
 */
export function OnboardingTour({ open, onDone }: { open: boolean; onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })
  const [steps, setSteps] = useState<Step[]>(STEPS)

  // Chỉ giữ những bước có đích chỉ thật sự nhìn thấy được.
  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => {
      const visible = STEPS.filter(s => findTarget(s.target))
      setSteps(visible.length > 0 ? visible : STEPS.slice(0, 1))
      setIndex(0)
    }, 350)
    return () => window.clearTimeout(t)
  }, [open])

  const step = steps[Math.min(index, steps.length - 1)]

  const measure = useCallback(() => {
    setVp({ w: window.innerWidth, h: window.innerHeight })
    const el = step ? findTarget(step.target) : null
    if (!el) { setRect(null); return }
    const r = el.getBoundingClientRect()
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
  }, [step])

  useLayoutEffect(() => {
    if (!open || !step) return
    const el = findTarget(step.target)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    measure()
    const t1 = window.setTimeout(measure, 120)
    const t2 = window.setTimeout(measure, 450) // sau khi cuộn mượt xong
    window.addEventListener('resize', measure)
    document.addEventListener('scroll', measure, true)
    return () => {
      window.clearTimeout(t1); window.clearTimeout(t2)
      window.removeEventListener('resize', measure)
      document.removeEventListener('scroll', measure, true)
    }
  }, [open, step, measure])

  if (!open || !step) return null

  const isLast = index >= steps.length - 1
  const finish = () => {
    try { localStorage.setItem(SEEN_KEY, '1') } catch { /* xem ghi chú ở hasSeenOnboardingTour */ }
    onDone()
  }

  const PAD = 8
  const CARD_W = Math.min(360, vp.w - 32)
  // Chiều cao tối đa của hộp (tiêu đề + 3–4 dòng chữ + hàng nút) — dùng để ép hộp luôn nằm trọn trong màn hình
  const CARD_H = 220
  const clampTop = (t: number): number => Math.max(16, Math.min(vp.h - CARD_H - 16, t))
  let cardStyle: React.CSSProperties
  if (rect) {
    const spaceBelow = vp.h - (rect.top + rect.height)
    const placeBelow = spaceBelow > CARD_H + 24 || spaceBelow > rect.top
    const left = Math.max(16, Math.min(vp.w - CARD_W - 16, rect.left + rect.width / 2 - CARD_W / 2))
    cardStyle = {
      top: clampTop(placeBelow ? rect.top + rect.height + PAD + 12 : rect.top - PAD - 12 - CARD_H),
      left, width: CARD_W,
    }
    // Đích quá lớn che hết màn hình (vd banner cao): đặt thẻ ở đáy màn hình cho chắc.
    if (rect.height > vp.h * 0.7) cardStyle = { top: clampTop(vp.h), left: (vp.w - CARD_W) / 2, width: CARD_W }
  } else {
    cardStyle = { top: '50%', left: (vp.w - CARD_W) / 2, width: CARD_W, transform: 'translateY(-50%)' }
  }

  // Đưa ra document.body để không bị thanh bên phải/trái vẽ đè (xem ghi chú ở Modal.tsx)
  return createPortal(
    <div className="fixed inset-0 z-[300]" role="dialog" aria-modal="true" aria-label="Hướng dẫn làm quen">
      <div className="absolute inset-0" onClick={e => e.stopPropagation()} />
      {rect ? (
        <div
          aria-hidden
          className="absolute rounded-2xl pointer-events-none transition-all duration-300"
          style={{
            top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(30,15,8,0.62), 0 0 0 3px rgba(255,255,255,0.9)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-ink/60" />
      )}
      <div className="absolute bg-surface rounded-3xl shadow-lg p-5 animate-fade-in" style={cardStyle}>
        <div className="flex items-start justify-between gap-3 mb-1.5">
          <h2 className="font-display text-lg font-bold text-ink leading-snug">{step.title}</h2>
          <span className="text-xs font-bold text-ink-faint flex-shrink-0 mt-1">{Math.min(index + 1, steps.length)}/{steps.length}</span>
        </div>
        <p className="text-sm text-ink-soft leading-relaxed">{step.text}</p>
        <div className="flex items-center justify-between gap-2 mt-4">
          <button onClick={finish} className="text-sm font-semibold text-ink-faint hover:text-ink-soft px-2 py-2.5">Bỏ qua</button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button onClick={() => setIndex(i => i - 1)} className="text-sm font-semibold text-ink-soft hover:text-primary px-3 py-2.5 rounded-xl">Quay lại</button>
            )}
            <button
              onClick={() => (isLast ? finish() : setIndex(i => i + 1))}
              className="inline-flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white text-sm font-bold px-5 py-2.5 rounded-xl transition-colors"
            >
              {isLast ? 'Đã hiểu' : 'Tiếp theo'} {!isLast && <Icon name="arrow-right" size={14} weight="bold" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
