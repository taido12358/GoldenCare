import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

interface PairQrProps {
  /** Nội dung mã hoá (link ghép ông bà). Sinh QR ngay trong trình duyệt — link KHÔNG gửi cho dịch vụ bên thứ ba. */
  value: string
  size?: number
  label?: string
}

/**
 * Mã QR dạng SVG. Nền trắng + module đen là bắt buộc để điện thoại quét được ổn định (không dùng màu
 * thương hiệu); dùng class `fill-*` của Tailwind thay vì hex cứng.
 */
export function PairQr({ value, size = 224, label = 'Mã QR đăng nhập cho người thân' }: PairQrProps) {
  const { count, path } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
      }
    }
    return { count: n, path: d }
  }, [value])

  const margin = 3 // vùng trống tối thiểu quanh mã (quiet zone)
  const box = count + margin * 2
  return (
    <svg
      viewBox={`${-margin} ${-margin} ${box} ${box}`}
      width={size}
      height={size}
      className="animate-scale-in"
      style={{ opacity: 0 }}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="rounded-2xl bg-white"
    >
      <rect x={-margin} y={-margin} width={box} height={box} className="fill-white" />
      <path d={path} className="fill-black" />
    </svg>
  )
}
