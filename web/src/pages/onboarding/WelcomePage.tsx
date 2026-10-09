import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import type { IconName } from '../../components/iconData'
import { Logo } from '../../components/Logo'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { homePathFor, markWelcomeSeen } from '../../utils/welcome'

interface Slide {
  icon: IconName
  title: (name: string, family: string) => string
  body: string
  tip: string
}

const SLIDES: Slide[] = [
  {
    icon: 'home',
    title: (name, family) => `Chào ${name}! Mừng bạn về ${family}`,
    body: 'Đây là nơi cả nhà cùng giữ lại những điều đáng nhớ và luôn gần nhau, dù ở xa.',
    tip: 'Chỉ mất vài phút để bắt đầu.',
  },
  {
    icon: 'camera',
    title: () => 'Giữ lại từng khoảnh khắc',
    body: 'Đăng ảnh bữa cơm, chuyến đi, ảnh cũ ngày xưa hay lời kể của người thân. Cả nhà cùng xem và thả tim.',
    tip: 'Ảnh sẽ tự xếp theo ngày trên lịch.',
  },
  {
    icon: 'calendar',
    title: () => 'Không quên ngày quan trọng',
    body: 'Sinh nhật, ngày giỗ, 8/3, 20/10… Chỉ cần ghi tên ngày đó, app sẽ nhắc trước cho bạn.',
    tip: 'Hỗ trợ cả lịch âm và dương.',
  },
  {
    icon: 'user-plus',
    title: () => 'Mời người thân vào nhà',
    body: 'Gửi mã mời hoặc cho người thân quét mã QR. Người lớn tuổi chỉ cần quét là vào được, không cần mật khẩu.',
    tip: 'Bạn có thể mời sau cũng được.',
  },
]

function firstName(full: string | null | undefined) {
  const parts = (full ?? '').trim().split(/\s+/).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : 'bạn'
}

export default function WelcomePage() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)

  const slide = SLIDES[step]
  const last = step === SLIDES.length - 1

  const finish = () => {
    markWelcomeSeen(user?.id)
    navigate(homePathFor(user), { replace: true })
  }
  const go = (next: number) => { setDir(next > step ? 1 : -1); setStep(next) }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light via-surface to-secondary-light flex flex-col relative overflow-hidden">
      {!reduce && (
        <>
          <motion.div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-primary/15 blur-3xl"
            animate={{ x: [0, 30, 0], y: [0, 20, 0] }} transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }} />
          <motion.div className="absolute -bottom-24 -right-16 w-96 h-96 rounded-full bg-secondary/20 blur-3xl"
            animate={{ x: [0, -30, 0], y: [0, -20, 0] }} transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }} />
        </>
      )}

      <header className="relative z-10 flex items-center justify-between px-5 py-4 max-w-2xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
          <span className="font-display font-bold text-ink">Golden Memories</span>
        </div>
        {!last && (
          <button type="button" onClick={finish} className="text-sm font-semibold text-ink-soft hover:text-primary px-3 py-2 rounded-xl">
            Bỏ qua
          </button>
        )}
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-5 pb-6">
        <div className="w-full max-w-md text-center">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div
              key={step}
              custom={dir}
              initial={reduce ? false : { opacity: 0, x: 40 * dir }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 * dir }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              aria-live="polite"
            >
              <motion.div
                className="mx-auto mb-7 w-28 h-28 rounded-[2rem] bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/30"
                initial={reduce ? false : { scale: 0.6, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 220, damping: 14 }}
              >
                <Icon name={slide.icon} size={56} />
              </motion.div>
              <h1 className="font-display text-2xl md:text-3xl font-extrabold text-ink leading-snug tracking-tight mb-3">
                {slide.title(firstName(user?.name), currentFamily?.name ?? 'gia đình của bạn')}
              </h1>
              <p className="text-base font-medium text-ink-soft leading-relaxed mb-4">{slide.body}</p>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary-light/70 rounded-full px-3 py-1.5">
                <Icon name="sparkle" size={14} /> {slide.tip}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-center gap-2 mt-8" role="tablist" aria-label="Các bước giới thiệu">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`Bước ${i + 1}`}
                onClick={() => go(i)}
                className={`h-2.5 rounded-full transition-all duration-300 ${i === step ? 'w-8 bg-primary' : 'w-2.5 bg-border hover:bg-ink-faint'}`}
              />
            ))}
          </div>

          <div className="flex gap-3 mt-8">
            {step > 0 && (
              <Button variant="ghost" size="lg" onClick={() => go(step - 1)} className="flex-1">Quay lại</Button>
            )}
            <Button size="lg" onClick={() => (last ? finish() : go(step + 1))} className="flex-[2]">
              {last ? 'Vào trang chủ' : 'Tiếp theo'}
            </Button>
          </div>
        </div>
      </main>
    </div>
  )
}
