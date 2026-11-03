import { useEffect, useState, useSyncExternalStore } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { canPromptInstall, isIos, isStandalone, promptInstall, subscribeInstall } from '../utils/pwaInstall'

const DISMISS_KEY = 'gm-install-dismissed'

/**
 * Thẻ "Thêm ứng dụng ra màn hình chính" cho ông bà (Rule/05: chữ to, 1 nút, lời ấm áp).
 * Android/Chrome: nút cài thật. iPhone: hướng dẫn 2 bước. Ẩn khi đã cài hoặc ông bà chọn "Để sau".
 */
export function InstallCard() {
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false)
  const [dismissed, setDismissed] = useState(true)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    let d = false
    try { d = localStorage.getItem(DISMISS_KEY) === '1' } catch { /* bị chặn: coi như chưa từ chối */ }
    setDismissed(d)
  }, [])

  if (dismissed || isStandalone()) return null
  const ios = isIos()
  if (!ios && !canPrompt) return null // trình duyệt không hỗ trợ cài: không hiện thứ ông bà không làm được

  const later = () => {
    try { localStorage.setItem(DISMISS_KEY, '1') } catch { /* bỏ qua */ }
    setDismissed(true)
  }
  const install = async () => {
    setInstalling(true)
    try { if (await promptInstall()) later() } finally { setInstalling(false) }
  }

  return (
    <section aria-label="Thêm ứng dụng ra màn hình chính" className="rounded-3xl border border-border bg-primary-light p-5 space-y-3 animate-slide-up" style={{ opacity: 0 }}>
      <div className="flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-surface text-primary flex items-center justify-center flex-shrink-0">
          <Icon name="device-mobile-camera" size={26} />
        </span>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-ink">Để lần sau mở cho nhanh ạ</h2>
          <p className="text-lg text-ink-soft leading-relaxed">
            {ios
              ? 'Bác chạm vào nút Chia sẻ ở dưới màn hình, rồi chọn “Thêm vào Màn hình chính”.'
              : 'Thêm Golden Memories ra màn hình chính, chạm một cái là mở được liền.'}
          </p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        {!ios && <Button onClick={install} loading={installing} size="lg" className="flex-1 min-h-[56px] text-lg">Thêm ra màn hình chính</Button>}
        <Button onClick={later} variant="ghost" size="lg" className="flex-1 min-h-[56px] text-lg">Để sau</Button>
      </div>
    </section>
  )
}
