import { useState } from 'react'
import { Icon } from './Icon'
import { healthService } from '../services/healthService'
import { toast } from '../store/useToastStore'

type Status = 'healthy' | 'tired' | 'call_me'

/**
 * "Hôm nay … thấy trong người thế nào?" của ông bà — dùng ở Trang chủ Ông bà và "Sức khoẻ của tôi".
 * 3 nút cao 88px, chữ 24px (ràng buộc ii). Gửi báo cho con cháu qua POST …/check-in.
 */
export function ElderCheckIn({ familyId, xung, className = '' }: { familyId: string; xung: string; className?: string }) {
  const [checkingIn, setCheckingIn] = useState(false)
  const [checkedInStatus, setCheckedInStatus] = useState<Status | null>(null)
  const Xung = xung.charAt(0).toUpperCase() + xung.slice(1)

  const doCheckIn = async (status: Status) => {
    if (checkingIn) return
    setCheckingIn(true)
    try {
      const res = await healthService.checkIn(familyId, undefined, status)
      setCheckedInStatus(status)
      const recipients = res.data?.data?.recipients ?? 0
      if (recipients > 0) {
        const msg = status === 'call_me' ? `Đã báo con cháu: ${Xung} muốn được gọi!` : status === 'tired' ? `Đã báo con cháu: ${Xung} hơi mệt.` : `Đã báo con cháu: ${Xung} đang khỏe!`
        toast.success(msg)
      } else {
        toast.success(`Đã lưu trạng thái. Chưa có con cháu đăng ký nhận thông báo — ${xung} gọi điện trực tiếp nhé.`)
      }
    } catch {
      toast.error(`Chưa gửi được. ${Xung} thử lại nhé.`)
    } finally {
      setCheckingIn(false)
    }
  }

  return (
    <div className={`bg-surface border border-border px-6 py-6 space-y-4 animate-scale-in ${className || 'rounded-3xl'}`} style={{ opacity: 0 }}>
      {checkedInStatus ? (
        <div className="flex items-center gap-4">
          <Icon name="check-circle" size={32} className="text-sage flex-shrink-0" />
          <p className="flex-1 text-2xl font-bold text-ink leading-snug">
            {checkedInStatus === 'call_me' ? 'Đã báo: muốn được gọi lại' : checkedInStatus === 'tired' ? 'Đã báo: hơi mệt' : 'Đã báo: đang khoẻ'}
            <span className="block font-normal text-ink-soft">Con cháu đã nhận được rồi ạ.</span>
          </p>
          <button type="button" onClick={() => setCheckedInStatus(null)} className="min-h-[64px] px-4 text-2xl font-bold text-primary-dark">Đổi</button>
        </div>
      ) : (
        <>
          <p className="text-2xl font-bold text-ink">Hôm nay {xung} thấy trong người thế nào?</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button onClick={() => doCheckIn('healthy')} disabled={checkingIn} className="min-h-[88px] rounded-3xl bg-sage-light text-sage-dark flex flex-col items-center justify-center gap-1 text-2xl font-extrabold disabled:opacity-60 animate-scale-in hover:-translate-y-1 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '60ms', opacity: 0 }}>
              <Icon name="check-circle" size={28} /> Tôi khoẻ
            </button>
            <button onClick={() => doCheckIn('tired')} disabled={checkingIn} className="min-h-[88px] rounded-3xl bg-secondary-light text-secondary-dark flex flex-col items-center justify-center gap-1 text-2xl font-extrabold disabled:opacity-60 animate-scale-in hover:-translate-y-1 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '110ms', opacity: 0 }}>
              <Icon name="clock" size={28} /> Hơi mệt
            </button>
            <button onClick={() => doCheckIn('call_me')} disabled={checkingIn} className="min-h-[88px] rounded-3xl bg-danger-light text-danger flex flex-col items-center justify-center gap-1 text-2xl font-extrabold disabled:opacity-60 animate-scale-in hover:-translate-y-1 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '160ms', opacity: 0 }}>
              <Icon name="phone" size={28} /> Gọi cho tôi
            </button>
          </div>
        </>
      )}
    </div>
  )
}
