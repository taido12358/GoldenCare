import { useEffect, useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { aiService, AiSettings } from '../services/aiService'
import { useFamilyStore } from '../store/useFamilyStore'
import { toast } from '../store/useToastStore'

/**
 * Bật/tắt tính năng AI cho CẢ GIA ĐÌNH (chỉ quản trị gia đình đổi được). Là sự đồng ý để nội dung của
 * gia đình được xử lý bởi dịch vụ AI bên ngoài (OpenRouter + nhà cung cấp model). Chỉ hiện khi hệ thống đã
 * cấu hình AI; không bao giờ hiện cho ông bà (xem SettingsPage). Xem docs/project/ai-integration-plan.md.
 */
export function AiSettingsCard() {
  const { currentFamily } = useFamilyStore()
  const [settings, setSettings] = useState<AiSettings | null>(null)
  const [busy, setBusy] = useState(false)
  const fid = currentFamily?.id

  useEffect(() => {
    if (!fid) return
    let alive = true
    aiService.getSettings(fid).then(r => { if (alive) setSettings(r.data.data) }).catch(() => { if (alive) setSettings(null) })
    return () => { alive = false }
  }, [fid])

  if (!fid || !settings || !settings.available) return null
  const on = settings.ai_enabled

  const toggle = async () => {
    setBusy(true)
    try {
      const res = await aiService.setEnabled(fid, !on)
      setSettings({ ...settings, ai_enabled: res.data.data.ai_enabled })
      toast.success(res.data.data.ai_enabled ? 'Đã bật tính năng AI cho cả gia đình.' : 'Đã tắt tính năng AI.')
    } catch {
      toast.error('Chưa lưu được, vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="py-4 space-y-3 animate-slide-up" style={{ opacity: 0 }}>
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0 animate-bounce-in" style={{ animationDelay: '60ms', opacity: 0 }}><Icon name="sparkles" size={22} /></span>
        <div className="min-w-0">
          <h3 className="text-base font-bold text-ink leading-tight">Tính năng AI (thử nghiệm)</h3>
          <p className="text-sm font-medium text-ink-soft">
            {on ? 'Đang bật cho cả gia đình.' : 'Đang tắt — không có nội dung nào của gia đình được gửi tới dịch vụ AI.'}
          </p>
        </div>
      </div>
      <p className="text-sm text-ink-soft leading-relaxed">
        Khi bật, một số tính năng (gợi ý mô tả ảnh, soạn nháp lời chúc, quét đơn thuốc, bản tin tuần) sẽ gửi
        nội dung cần xử lý — như ảnh kỷ niệm hoặc số liệu tổng hợp — tới dịch vụ AI bên ngoài. Bản ghi âm "Kể chuyện"
        không được gửi ra ngoài — chữ được nhận dạng ngay trên trình duyệt. Kết quả chỉ là gợi ý, luôn có thể chỉnh sửa
        và không tự lưu hay tự gửi.
      </p>
      {settings.can_manage ? (
        <Button onClick={toggle} loading={busy} variant={on ? 'outline' : 'primary'} className="w-full sm:w-auto">
          {on ? 'Tắt AI cho gia đình' : 'Bật AI cho gia đình'}
        </Button>
      ) : (
        <p className="text-xs font-semibold text-muted">Chỉ quản trị gia đình mới thay đổi được mục này.</p>
      )}
    </div>
  )
}
