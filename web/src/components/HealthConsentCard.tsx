import { useState } from 'react'
import { Button } from './Button'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/useAuthStore'
import { toast } from '../store/useToastStore'

/**
 * Hỏi ông bà MỘT lần (chưa từng trả lời: health_consent_at = null) có cho con cháu biết ông bà đã uống thuốc, uống nước…
 * hay không (ADR-0010). Thiết kế "Xin chia sẻ sức khoẻ" ở Trang chủ Ông bà: nền kem, chữ ≥ 24px, nút 64px.
 * Ông bà không có Tab Cài đặt (ràng buộc i) nên câu chữ KHÔNG nhắc "đổi ý trong Cài đặt" — đổi ý thì nói với con cháu.
 */
export function HealthConsentCard() {
  const { user, setUser } = useAuthStore()
  const [busy, setBusy] = useState<boolean | null>(null)
  if (!user || user.health_consent_at) return null

  const xung = user.gender === 'female' ? 'bà' : user.gender === 'male' ? 'ông' : 'bác'

  const answer = async (share: boolean) => {
    setBusy(share)
    try {
      const res = await authService.setHealthSharing(share)
      setUser({ share_health: res.data.data.share_health, health_consent_at: res.data.data.health_consent_at })
      toast.success(share ? `Cảm ơn ${xung}. Con cháu sẽ yên tâm hơn ạ.` : 'Con đã ghi nhận. Con cháu sẽ không xem được thông tin này.')
    } catch {
      toast.error(`Chưa lưu được. ${xung.charAt(0).toUpperCase() + xung.slice(1)} thử lại giúp con nhé.`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Chia sẻ sức khoẻ với con cháu" className="bg-warm-50 rounded-3xl border border-primary/40 px-6 md:px-8 py-7 space-y-4 animate-scale-in" style={{ opacity: 0 }}>
      <h2 className="font-display text-2xl font-extrabold text-ink leading-snug">
        {xung.charAt(0).toUpperCase() + xung.slice(1)} có muốn con cháu xem tình hình sức khoẻ của {xung} không?
      </h2>
      <p className="text-2xl text-ink-soft leading-relaxed">
        Nếu {xung} đồng ý, các con sẽ thấy {xung} đã uống thuốc và uống nước chưa. {xung.charAt(0).toUpperCase() + xung.slice(1)} có thể đổi ý bất cứ lúc nào — {xung} chỉ cần nói với con cháu.
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button onClick={() => answer(true)} loading={busy === true} disabled={busy !== null} size="lg" className="flex-1 min-h-[64px] !text-2xl">Đồng ý chia sẻ</Button>
        <Button onClick={() => answer(false)} loading={busy === false} disabled={busy !== null} variant="outline" size="lg" className="flex-1 min-h-[64px] !text-2xl">Chưa, để sau</Button>
      </div>
    </section>
  )
}
