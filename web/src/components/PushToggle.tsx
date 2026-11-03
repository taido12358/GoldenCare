import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { disablePush, enablePush, getPushState, type PushState } from '../utils/webPushClient'
import { toast } from '../store/useToastStore'

const HINT: Partial<Record<PushState, string>> = {
  'unsupported': 'Trình duyệt này chưa hỗ trợ thông báo đẩy. Bạn vẫn xem được thông báo ở biểu tượng chuông trong ứng dụng.',
  'ios-needs-install': 'Trên iPhone, hãy thêm Golden Memories ra Màn hình chính (Chia sẻ → Thêm vào MH chính) rồi mở lại từ đó để bật thông báo.',
  'server-off': 'Thông báo đẩy chưa được bật trên máy chủ. Bạn vẫn xem được thông báo ở biểu tượng chuông.',
  'denied': 'Bạn đã chặn thông báo trong trình duyệt. Hãy cho phép lại trong phần cài đặt của trang web rồi thử lại.',
}

/** Bật/tắt nhận thông báo đẩy (ông bà uống thuốc, bỏ lỡ liều…) trên thiết bị này. Chỉ cho con cháu. */
export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { getPushState().then(setState).catch(() => setState('unsupported')) }, [])
  if (state === null) return null

  const toggle = async () => {
    setBusy(true)
    try {
      const next = state === 'on' ? await disablePush() : await enablePush()
      setState(next)
      if (next === 'on') toast.success('Đã bật thông báo trên thiết bị này.')
    } catch {
      toast.error('Không bật được thông báo, vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  const canToggle = state === 'on' || state === 'off'
  return (
    <div className="py-4 space-y-3 animate-slide-up" style={{ opacity: 0 }}>
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0"><Icon name="bell" size={22} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-ink leading-tight">Thông báo trên thiết bị này</h3>
          <p className="text-sm font-medium text-ink-soft mt-0.5">Nhận tin khi người thân uống thuốc, bỏ lỡ liều hoặc lâu chưa mở ứng dụng.</p>
        </div>
        {canToggle && (
          <button
            onClick={toggle}
            disabled={busy}
            role="switch"
            aria-checked={state === 'on'}
            aria-label={state === 'on' ? 'Tắt thông báo' : 'Bật thông báo'}
            className={`relative flex-shrink-0 w-12 h-[26px] rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${state === 'on' ? 'bg-primary' : 'bg-border'} ${busy ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <span
              className="absolute left-[0px] top-[0.5px] w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200"
              style={{ transform: `translateX(${state === 'on' ? 25 : 0}px)` }}
            />
          </button>
        )}
      </div>
      {HINT[state] && <p className="text-sm font-medium text-ink-soft bg-primary-light/60 rounded-xl px-3.5 py-2.5">{HINT[state]}</p>}
    </div>
  )
}
