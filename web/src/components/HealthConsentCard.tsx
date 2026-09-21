import { useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/useAuthStore'
import { toast } from '../store/useToastStore'

/**
 * Hỏi ông bà MỘT lần (chưa từng trả lời: health_consent_at = null) có cho con cháu biết ông bà đã uống thuốc, uống nước…
 * hay không (ADR-0010). Chữ to, hai nút rõ ràng, lời lẽ ấm áp; trả lời xong thì thẻ biến mất. Đổi ý được ở Cài đặt.
 */
export function HealthConsentCard() {
  const { user, setUser } = useAuthStore()
  const [busy, setBusy] = useState<boolean | null>(null)
  if (!user || user.health_consent_at) return null

  const answer = async (share: boolean) => {
    setBusy(share)
    try {
      const res = await authService.setHealthSharing(share)
      setUser({ share_health: res.data.data.share_health, health_consent_at: res.data.data.health_consent_at })
      toast.success(share ? 'Cảm ơn ông bà. Con cháu sẽ yên tâm hơn ạ.' : 'Con đã ghi nhận. Con cháu sẽ không xem được thông tin này.')
    } catch {
      toast.error('Chưa lưu được. Ông bà thử lại giúp con nhé.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Chia sẻ với con cháu" className="bg-surface rounded-3xl border border-border p-6 space-y-4">
      <div className="flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="users" size={26} /></span>
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-ink leading-tight">Cho con cháu yên tâm nhé?</h2>
          <p className="text-xl text-ink-soft leading-relaxed">
            Con cháu sẽ biết ông bà đã uống thuốc, uống nước chưa, và lần cuối ông bà mở ứng dụng. Ông bà đổi ý lúc nào cũng được.
          </p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button onClick={() => answer(true)} loading={busy === true} disabled={busy !== null} size="lg" className="flex-1 min-h-[64px] text-xl !bg-success hover:!brightness-110">Đồng ý</Button>
        <Button onClick={() => answer(false)} loading={busy === false} disabled={busy !== null} variant="outline" size="lg" className="flex-1 min-h-[64px] text-xl">Không, cảm ơn</Button>
      </div>
    </section>
  )
}
