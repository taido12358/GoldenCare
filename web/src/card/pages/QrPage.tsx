import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import qrcode from 'qrcode-generator'
import { Button } from '../legacy/Button'
import { Spinner } from '../../components/Spinner'
import { cardApi, cardLink, MyCard } from '../api'
import { CardShell } from '../CardShell'
import { getTemplate } from '../templates'
import { TemplateGlyph } from '../scene/TemplateGlyph'

/** Mã QR (SVG) sinh ngay trên trình duyệt; mức sửa lỗi H để chừa chỗ đặt logo ở giữa vẫn quét được. */
function QrSvg({ value, size = 232 }: { value: string; size?: number }) {
  const { count, path } = useMemo(() => {
    const qr = qrcode(0, 'H')
    qr.addData(value)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
    return { count: n, path: d }
  }, [value])
  const margin = 3
  const box = count + margin * 2
  return (
    <div className="relative rounded-2xl bg-white p-1" style={{ width: size, height: size }}>
      <svg viewBox={`${-margin} ${-margin} ${box} ${box}`} width="100%" height="100%" role="img" aria-label="Mã QR mở thiệp" shapeRendering="crispEdges">
        <path d={path} fill="#1a1a1a" />
      </svg>
      <span className="absolute left-1/2 top-1/2 flex h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white shadow ring-2 ring-white">
        <img src="/gm-logo.png" alt="" className="w-[78%]" />
      </span>
    </div>
  )
}

export default function QrPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const passed = location.state as { recipient?: string; template?: MyCard['template'] } | null
  const [info, setInfo] = useState<{ recipient: string; template: MyCard['template'] } | null>(
    passed?.recipient && passed.template ? { recipient: passed.recipient, template: passed.template } : null,
  )
  const [missing, setMissing] = useState(false)
  const [copied, setCopied] = useState(false)
  const link = cardLink(id)

  // Mở thẳng trang này (không đi từ form tạo) → lấy thông tin từ danh sách "của tôi" (không làm tăng lượt xem).
  useEffect(() => {
    if (info) return
    let off = false
    cardApi.myCards().then(list => {
      if (off) return
      const found = list.find(c => c.id === id)
      if (found) setInfo({ recipient: found.recipient_name, template: found.template }); else setMissing(true)
    }).catch(() => { if (!off) setMissing(true) })
    return () => { off = true }
  }, [id, info])

  const copy = async () => {
    try { await navigator.clipboard.writeText(link) } catch {
      const ta = document.createElement('textarea'); ta.value = link; document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy') } catch { /* bỏ qua */ }
      ta.remove()
    }
    setCopied(true); window.setTimeout(() => setCopied(false), 2000)
  }
  const share = async () => {
    try { await navigator.share({ title: 'Một tấm thiệp dành cho bạn', text: 'Có người gửi bạn một tấm thiệp yêu thương 💌', url: link }) }
    catch { /* người dùng huỷ */ }
  }

  if (missing) {
    return (
      <CardShell>
        <p className="mt-10 text-center text-sm text-ink-soft">Không tìm thấy thiệp này trong tài khoản của bạn.</p>
        <Link to="/thiep-cua-toi" className="mt-4 block text-center text-sm font-semibold text-primary">← Thiệp của tôi</Link>
      </CardShell>
    )
  }

  const tpl = getTemplate(info?.template)
  return (
    <CardShell>
      <div className="mt-3 flex flex-col items-center text-center animate-fade-in">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: `linear-gradient(135deg,${tpl.env[0]}66,${tpl.env[1]}44)` }}>
          {info ? <TemplateGlyph id={tpl.id} color={tpl.accent} size={34} /> : <Spinner />}
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-ink animate-slide-down" style={{ animationDelay: '40ms', opacity: 0 }}>Thiệp đã sẵn sàng!</h1>
        <p className="mt-1 text-sm text-ink-soft animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>
          {info ? <>Gửi cho <strong className="text-ink">{info.recipient}</strong> bằng mã QR hoặc đường link bên dưới.</> : 'Đang tải…'}
        </p>

        <div className="mt-5 rounded-3xl border border-border bg-white p-4 shadow-[0_18px_40px_-20px_rgba(226,92,49,.35)] animate-scale-in" style={{ animationDelay: '80ms', opacity: 0 }}>
          <QrSvg value={link} />
          <p className="mt-2 text-[11px] text-ink-faint">Mở máy ảnh điện thoại và quét để xem thiệp</p>
        </div>

        <button
          type="button" onClick={copy}
          className="mt-4 w-full break-all rounded-xl border border-dashed border-primary-mid bg-white/80 px-3 py-2.5 text-xs text-ink-soft transition hover:border-primary"
          aria-label="Sao chép đường link"
        >{link}</button>

        <div className="mt-3 grid w-full grid-cols-2 gap-3">
          <Button variant="outline" onClick={copy}>{copied ? 'Đã sao chép ✓' : 'Sao chép link'}</Button>
          {typeof navigator !== 'undefined' && 'share' in navigator
            ? <Button onClick={share}>Chia sẻ</Button>
            : <Link to={`/v/${id}`} className="contents"><Button>Mở thiệp</Button></Link>}
        </div>
        <div className="mt-4 flex w-full flex-col gap-2">
          <Link to={`/v/${id}`} className="text-sm font-semibold text-primary">Xem thiệp như người nhận →</Link>
          <Link to="/tao-thiep" className="text-sm font-semibold text-ink-soft hover:text-primary">Tạo thiệp khác</Link>
          <Link to="/thiep-cua-toi" className="text-sm font-semibold text-ink-soft hover:text-primary">Thiệp của tôi</Link>
        </div>
      </div>
    </CardShell>
  )
}
