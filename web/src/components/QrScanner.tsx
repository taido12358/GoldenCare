import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Icon } from './Icon'

interface QrScannerProps {
  onScan: (text: string) => void
  onClose: () => void
}

export function QrScanner({ onScan, onClose }: QrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number>(0)
  const [error, setError] = useState('')
  const [scanning, setScanning] = useState(false)

  useEffect(() => {
    let alive = true

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {/* autoplay blocked, user will interact */})
          setScanning(true)
        }
      } catch {
        setError('Không thể truy cập camera. Vui lòng cho phép quyền camera và thử lại.')
      }
    }

    void startCamera()

    return () => {
      alive = false
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [])

  useEffect(() => {
    if (!scanning) return
    const tick = () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        rafRef.current = requestAnimationFrame(tick)
        return
      }
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) { rafRef.current = requestAnimationFrame(tick); return }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' })
      if (code?.data) {
        onScan(code.data)
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [scanning, onScan])

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center">
      <div className="relative w-full max-w-sm">
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 z-10">
          <p className="text-white text-sm font-bold">Quét mã QR</p>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-black/50 flex items-center justify-center text-white"
            aria-label="Đóng"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Camera feed */}
        <video
          ref={videoRef}
          className="w-full rounded-2xl"
          playsInline
          muted
          style={{ display: error ? 'none' : 'block' }}
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Scanning overlay */}
        {scanning && !error && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-56 h-56 border-2 border-white/80 rounded-2xl relative">
              <span className="absolute -top-px -left-px w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-2xl" />
              <span className="absolute -top-px -right-px w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-2xl" />
              <span className="absolute -bottom-px -left-px w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-2xl" />
              <span className="absolute -bottom-px -right-px w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-2xl" />
            </div>
          </div>
        )}

        {error && (
          <div className="p-6 text-center">
            <p className="text-white text-sm font-semibold mb-4">{error}</p>
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-surface text-ink font-bold rounded-2xl text-sm"
            >
              Quay lại
            </button>
          </div>
        )}

        {!error && (
          <p className="text-center text-white/70 text-xs font-medium mt-4 px-4">
            Đưa mã QR vào khung để tự động nhận dạng
          </p>
        )}
      </div>
    </div>
  )
}
