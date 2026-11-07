import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal } from './Modal'
import { Button } from './Button'

/** Kích thước viewport và ảnh đầu ra (px). */
const CROP_SIZE = 300

interface Props {
  /** Object URL của ảnh gốc (tạo bởi URL.createObjectURL). */
  src: string
  onConfirm: (blob: Blob) => void
  onClose: () => void
}

/**
 * Crop ảnh đại diện — vuông 300×300, tự cắt tròn khi hiển thị.
 * - Kéo để di chuyển ảnh; cuộn hoặc chụm hai ngón để zoom.
 * - Giữ ảnh luôn phủ kín vòng tròn crop (không để lộ nền).
 */
export function ImageCropModal({ src, onConfirm, onClose }: Props) {
  const imgRef = useRef<HTMLImageElement>(null)
  // tx/ty = offset góc trên-trái của ảnh tính từ góc trên-trái viewport (screen px)
  const [tx, setTx] = useState(0)
  const [ty, setTy] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)

  const drag = useRef<{ sx: number; sy: number; stx: number; sty: number } | null>(null)
  const pinch = useRef<{ dist: number; sz: number } | null>(null)

  // Scale tối thiểu để ảnh luôn phủ kín CROP_SIZE × CROP_SIZE
  const minZoom = useCallback((): number => {
    const img = imgRef.current
    if (!img) return 1
    return Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight)
  }, [])

  // Clamp tx/ty để ảnh không lộ nền
  const clamp = useCallback((ntx: number, nty: number, nz: number): { tx: number; ty: number } => {
    const img = imgRef.current
    if (!img) return { tx: ntx, ty: nty }
    const iw = img.naturalWidth * nz
    const ih = img.naturalHeight * nz
    return {
      tx: Math.min(0, Math.max(CROP_SIZE - iw, ntx)),
      ty: Math.min(0, Math.max(CROP_SIZE - ih, nty)),
    }
  }, [])

  // Khởi tạo: scale vừa đủ, căn giữa
  const init = useCallback(() => {
    const img = imgRef.current
    if (!img) return
    const mz = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight)
    const initTx = (CROP_SIZE - img.naturalWidth * mz) / 2
    const initTy = (CROP_SIZE - img.naturalHeight * mz) / 2
    setZoom(mz); setTx(initTx); setTy(initTy); setLoaded(true)
  }, [])

  // ── Mouse ────────────────────────────────────────────────────────────────
  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    drag.current = { sx: e.clientX, sy: e.clientY, stx: tx, sty: ty }
  }
  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!drag.current) return
    const { tx: ct, ty: cty } = clamp(drag.current.stx + e.clientX - drag.current.sx, drag.current.sty + e.clientY - drag.current.sy, zoom)
    setTx(ct); setTy(cty)
  }, [zoom, clamp])
  const stopDrag = useCallback(() => { drag.current = null }, [])
  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', stopDrag)
    return () => { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', stopDrag) }
  }, [onMouseMove, stopDrag])

  // ── Scroll zoom ──────────────────────────────────────────────────────────
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.12 : 0.9
    const nz = Math.max(minZoom(), Math.min(5, zoom * factor))
    // zoom từ tâm viewport
    const cx = CROP_SIZE / 2; const cy = CROP_SIZE / 2
    const { tx: ct, ty: cty } = clamp(cx - (cx - tx) * (nz / zoom), cy - (cy - ty) * (nz / zoom), nz)
    setZoom(nz); setTx(ct); setTy(cty)
  }

  // ── Touch ────────────────────────────────────────────────────────────────
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      drag.current = { sx: e.touches[0].clientX, sy: e.touches[0].clientY, stx: tx, sty: ty }
      pinch.current = null
    } else if (e.touches.length === 2) {
      drag.current = null
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      pinch.current = { dist: Math.hypot(dx, dy), sz: zoom }
    }
  }
  const onTouchMove = (e: React.TouchEvent) => {
    e.preventDefault()
    if (e.touches.length === 1 && drag.current) {
      const { tx: ct, ty: cty } = clamp(drag.current.stx + e.touches[0].clientX - drag.current.sx, drag.current.sty + e.touches[0].clientY - drag.current.sy, zoom)
      setTx(ct); setTy(cty)
    } else if (e.touches.length === 2 && pinch.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      const nz = Math.max(minZoom(), Math.min(5, pinch.current.sz * (dist / pinch.current.dist)))
      const cx = CROP_SIZE / 2; const cy = CROP_SIZE / 2
      const { tx: ct, ty: cty } = clamp(cx - (cx - tx) * (nz / zoom), cy - (cy - ty) * (nz / zoom), nz)
      setZoom(nz); setTx(ct); setTy(cty)
    }
  }
  const onTouchEnd = () => { drag.current = null; pinch.current = null }

  // ── Xuất ảnh ─────────────────────────────────────────────────────────────
  const confirm = () => {
    const img = imgRef.current
    if (!img || !loaded) return
    setBusy(true)
    const canvas = document.createElement('canvas')
    canvas.width = CROP_SIZE; canvas.height = CROP_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) { setBusy(false); return }
    // Vùng nguồn trong toạ độ ảnh gốc (naturalWidth × naturalHeight)
    const sx = -tx / zoom
    const sy = -ty / zoom
    const sw = CROP_SIZE / zoom
    const sh = CROP_SIZE / zoom
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, CROP_SIZE, CROP_SIZE)
    canvas.toBlob(blob => {
      setBusy(false)
      if (blob) onConfirm(blob)
    }, 'image/jpeg', 0.92)
  }

  const r = CROP_SIZE / 2 // bán kính

  return (
    <Modal open onClose={onClose} title="Điều chỉnh ảnh" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-ink-soft text-center">Kéo để di chuyển · cuộn / chụm để zoom</p>

        {/* Viewport crop */}
        <div
          className="relative overflow-hidden mx-auto touch-none select-none cursor-grab active:cursor-grabbing bg-ink/10"
          style={{ width: CROP_SIZE, height: CROP_SIZE, borderRadius: '50%', maxWidth: '100%' }}
          onMouseDown={onMouseDown}
          onWheel={onWheel}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {/* Ảnh */}
          <img
            ref={imgRef}
            src={src}
            onLoad={init}
            draggable={false}
            className="absolute top-0 left-0 select-none max-w-none"
            style={{
              transform: `translate(${tx}px,${ty}px) scale(${zoom})`,
              transformOrigin: '0 0',
              opacity: loaded ? 1 : 0,
              transition: loaded ? 'none' : 'opacity 0.2s',
              width: imgRef.current?.naturalWidth,
            }}
            alt=""
          />
          {/* Guide vòng tròn */}
          <svg className="absolute inset-0 pointer-events-none z-10" width={CROP_SIZE} height={CROP_SIZE}>
            <circle cx={r} cy={r} r={r - 1} fill="none" stroke="white" strokeWidth="2" strokeOpacity="0.8" strokeDasharray="6 4" />
          </svg>
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <Button variant="ghost" onClick={onClose}>Huỷ</Button>
          <Button onClick={confirm} loading={busy} disabled={!loaded}>Xác nhận</Button>
        </div>
      </div>
    </Modal>
  )
}
