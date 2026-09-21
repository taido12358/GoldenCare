import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { PairQr } from './PairQr'
import { toast } from '../store/useToastStore'

interface PairingShareProps {
  url: string
  expiresAt: string
  elderName: string
}

/** Hiển thị QR + link đăng nhập cho ông bà: sao chép, chia sẻ (Zalo…), hướng dẫn 3 bước. */
export function PairingShare({ url, expiresAt, elderName }: PairingShareProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const hours = Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 3_600_000))

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Không sao chép được. Hãy nhấn giữ vào liên kết để chép.')
    }
  }

  const share = async () => {
    try {
      await navigator.share({ title: 'Golden Memories', text: `Mở liên kết này trên điện thoại của ${elderName} để vào Golden Memories:`, url })
    } catch { /* người dùng đóng hộp chia sẻ — không phải lỗi */ }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface p-5">
        <PairQr value={url} />
        <p className="text-sm font-semibold text-ink-soft text-center">
          Cho {elderName} quét mã này bằng camera điện thoại
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <Button onClick={copy} variant="outline" className="flex-1">
          <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
        </Button>
        {canShare && (
          <Button onClick={share} className="flex-1">
            <Icon name="share" size={16} /> Gửi qua Zalo / tin nhắn
          </Button>
        )}
      </div>

      <ol className="space-y-2 text-sm text-ink-soft font-medium list-decimal pl-5">
        <li>Mở camera trên điện thoại của {elderName} và quét mã, hoặc mở liên kết đã gửi.</li>
        <li>Chạm <b>Vào Golden Memories</b> — không cần mật khẩu hay email.</li>
        <li>Làm theo hướng dẫn để thêm ứng dụng ra màn hình chính.</li>
      </ol>

      <p className="text-xs font-medium text-muted flex items-start gap-1.5">
        <Icon name="lock" size={14} className="mt-0.5 flex-shrink-0" />
        <span>Mã chỉ dùng được <b>một lần</b> và hết hạn sau khoảng {hours} giờ. Đừng đăng lên nơi công khai. Nếu mã hết hạn hoặc đổi điện thoại, bạn có thể tạo lại ở trang Thành viên.</span>
      </p>
    </div>
  )
}
