import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from './Card'
import { Button } from './Button'
import { Icon } from './Icon'
import { digestService } from '../services/digestService'
import { toast } from '../store/useToastStore'

/** Bật/tắt nhận "Bản tin tuần" cho CHÍNH MÌNH (mặc định bật). Chỉ con cháu — ông bà không có mục này. */
export function DigestToggle() {
  const navigate = useNavigate()
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    digestService.getSettings().then(r => { if (alive) setOn(r.data.data.digest_opt_in) }).catch(() => {})
    return () => { alive = false }
  }, [])

  if (on === null) return null

  const toggle = async () => {
    setBusy(true)
    try {
      const res = await digestService.setOptIn(!on)
      setOn(res.data.data.digest_opt_in)
      toast.success(res.data.data.digest_opt_in ? 'Đã bật nhận bản tin tuần.' : 'Đã tắt nhận bản tin tuần.')
    } catch {
      toast.error('Chưa lưu được, vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding="lg" className="bg-surface border border-border/60 space-y-3">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="file-text" size={22} /></span>
        <div className="min-w-0">
          <h3 className="text-base font-bold text-ink leading-tight">Bản tin tuần</h3>
          <p className="text-sm font-medium text-ink-soft">
            {on ? 'Mỗi Chủ Nhật bạn nhận tóm tắt tình hình người thân (chỉ khi người thân đồng ý chia sẻ sức khỏe).' : 'Đang tắt — bạn sẽ không nhận bản tin tuần.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={toggle} loading={busy} variant={on ? 'outline' : 'primary'}>{on ? 'Tắt bản tin tuần' : 'Bật bản tin tuần'}</Button>
        <Button variant="ghost" onClick={() => navigate('/digest')}>Xem các bản tin</Button>
      </div>
    </Card>
  )
}
