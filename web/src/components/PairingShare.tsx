import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { PairQr } from './PairQr'
import { toast } from '../store/useToastStore'

/** "còn khoảng 24 giờ" / "còn khoảng 7 ngày" — theo hạn thật server trả về (`expires_at`), không theo số ghi trong thiết kế. */
export function pairingValidity(expiresAt: string): string {
  const hours = Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 3_600_000))
  return hours >= 48 ? `${Math.round(hours / 24)} ngày` : `${hours} giờ`
}

/** Bỏ `https://` cho gọn khi hiện đường dẫn trong viên kem (link đầy đủ vẫn được sao chép/chia sẻ). */
export function shortPairUrl(url: string): string {
  return url.replace(/^https?:\/\//, '')
}

/** Sao chép / chia sẻ link ghép cặp — dùng chung cho thẻ "Thêm ông bà" và màn cấp lại mã. */
export function usePairingActions(url: string | null, elderName: string) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Không sao chép được. Hãy nhấn giữ vào liên kết để chép.')
    }
  }

  // Máy không có hộp chia sẻ (đa số máy tính) thì sao chép để dán vào Zalo.
  const share = async () => {
    if (!url) return
    if (typeof navigator.share !== 'function') { await copy(); toast.success('Đã sao chép liên kết — dán vào Zalo hoặc tin nhắn.'); return }
    try {
      await navigator.share({ title: 'Golden Memories', text: `Mở liên kết này trên điện thoại của ${elderName} để vào Golden Memories:`, url })
    } catch { /* người dùng đóng hộp chia sẻ — không phải lỗi */ }
  }

  return { copied, copy, share }
}

interface PairingShareProps {
  url: string
  expiresAt: string
  elderName: string
}

/**
 * Thiết kế `03 · Xác thực & Onboarding` → "Ghép cặp ông bà — QR / đường dẫn": khung QR viền đào, viên đường dẫn có nút
 * sao chép, dòng hạn dùng, "Hướng dẫn cho ông bà" 3 bước, 2 nút "Gửi qua Zalo" · "In mã ra giấy".
 */
export function PairingShare({ url, expiresAt, elderName }: PairingShareProps) {
  const { copied, copy, share } = usePairingActions(url, elderName)
  const qrWrap = useRef<HTMLDivElement>(null)

  // In riêng mã QR (không in cả trang): mở cửa sổ chỉ có mã + tên + đường dẫn rồi gọi lệnh in.
  const print = () => {
    const svg = qrWrap.current?.querySelector('svg')?.outerHTML
    const w = svg ? window.open('', '_blank', 'width=480,height=640') : null
    if (!w || !svg) { toast.error('Trình duyệt chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.'); return }
    const doc = w.document
    doc.title = `Mã đăng nhập cho ${elderName}`
    const box = doc.createElement('div')
    box.style.cssText = 'font-family:sans-serif;text-align:center;padding:24px'
    box.innerHTML = svg
    const name = doc.createElement('p')
    name.style.cssText = 'font-size:20px;font-weight:700;margin:16px 0 4px'
    name.textContent = `Mã đăng nhập Golden Memories cho ${elderName}`
    const link = doc.createElement('p')
    link.style.cssText = 'font-size:14px;word-break:break-all'
    link.textContent = url
    box.append(name, link)
    doc.body.appendChild(box)
    w.focus()
    w.print()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-primary-mid bg-surface p-5 md:p-6 animate-scale-in" style={{ opacity: 0 }}>
        <div ref={qrWrap}><PairQr value={url} size={189} label={`Mã QR đăng nhập cho ${elderName}`} /></div>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}
          className="inline-flex max-w-full items-center gap-2 rounded-full bg-warm-50 py-2 pl-4 pr-3 text-base font-bold text-ink hover:bg-warm-100 transition-colors"
        >
          <span className="truncate">{shortPairUrl(url)}</span>
          <Icon name={copied ? 'check' : 'copy'} size={18} className="flex-shrink-0 text-primary-dark" />
        </button>
        <p className="flex items-center justify-center gap-1 text-center text-xs font-semibold text-secondary">
          <Icon name="clock" size={15} className="flex-shrink-0" />
          Mã hết hạn sau {pairingValidity(expiresAt)} · Tạo lại bất cứ lúc nào
        </p>
      </div>

      <PairingSteps />

      <div className="flex flex-col sm:flex-row gap-2">
        <Button variant="outline" onClick={share} className="flex-1">Gửi qua Zalo</Button>
        <Button variant="outline" onClick={print} className="flex-1">In mã ra giấy</Button>
      </div>
    </div>
  )
}

const STEPS = ['Mở camera trên điện thoại của ông bà', 'Hướng vào mã này cho tới khi hiện đường dẫn', 'Bấm vào đường dẫn — vào thẳng trang chính']

/** "Hướng dẫn cho ông bà" — 3 bước có số tròn nền kem. `compact`: bản nhỏ trong cột QR của "Thêm ông bà". */
export function PairingSteps({ compact }: { compact?: boolean }) {
  return (
    <div className="space-y-2">
      {!compact && <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-ink-soft">Hướng dẫn cho ông bà</p>}
      <ol className="space-y-2">
        {(compact ? ['Mở camera trên điện thoại của ông bà', 'Hướng vào mã QR, bấm vào đường dẫn hiện ra', 'Xong — ông bà vào thẳng ứng dụng, không cần mật khẩu'] : STEPS).map((s, i) => (
          <li key={s} className={`animate-slide-right ${compact ? 'flex gap-2 items-start' : 'flex gap-3 items-center'}`} style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
            <span className={`flex flex-shrink-0 items-center justify-center rounded-full bg-primary-light font-bold text-primary-dark ${compact ? 'h-[22px] w-[22px] text-[11px]' : 'h-5 w-7 text-sm'}`}>{i + 1}</span>
            <span className={compact ? 'text-xs leading-[18px] text-ink-faint' : 'text-sm text-ink'}>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
