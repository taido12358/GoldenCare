import { useState } from 'react'
import { Card } from './Card'
import { Button } from './Button'
import { Icon } from './Icon'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/useAuthStore'
import { toast } from '../store/useToastStore'

/** Bật/tắt chia sẻ thông tin sức khỏe (thuốc, nước, lần mở ứng dụng cuối) với gia đình — ai cũng đổi được cho CHÍNH MÌNH. */
export function HealthSharingToggle() {
  const { user, setUser } = useAuthStore()
  const [busy, setBusy] = useState(false)
  if (!user) return null
  const on = user.share_health !== false

  const toggle = async () => {
    setBusy(true)
    try {
      const res = await authService.setHealthSharing(!on)
      setUser({ share_health: res.data.data.share_health, health_consent_at: res.data.data.health_consent_at })
      toast.success(res.data.data.share_health ? 'Đã bật chia sẻ với gia đình.' : 'Đã tắt chia sẻ. Gia đình sẽ không xem được thông tin sức khỏe của bạn.')
    } catch {
      toast.error('Chưa lưu được, vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding="lg" className="bg-surface border border-border/60 space-y-3">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="shield" size={22} /></span>
        <div className="min-w-0">
          <h3 className="text-base font-bold text-ink leading-tight">Chia sẻ sức khỏe với gia đình</h3>
          <p className="text-sm font-medium text-ink-soft">
            {on ? 'Gia đình thấy bạn đã uống thuốc/nước chưa và lần cuối bạn mở ứng dụng.' : 'Đang tắt — chỉ mình bạn xem được thông tin sức khỏe của bạn.'}
          </p>
        </div>
      </div>
      <Button onClick={toggle} loading={busy} variant={on ? 'outline' : 'primary'} className="w-full sm:w-auto">
        {on ? 'Tắt chia sẻ' : 'Bật chia sẻ'}
      </Button>
    </Card>
  )
}
