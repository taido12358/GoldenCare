import { useEffect, useRef, useState } from 'react'
import { formatDuration } from '../utils/audioRecorder'

interface AudioPlayerBarProps {
  src: string
  /** Độ dài đã biết từ API — dùng khi trình duyệt chưa đọc được metadata (preload="none"). */
  durationSec?: number
  /** Bản ông bà: nút phát 64px, chữ 24px. */
  big?: boolean
}

/**
 * Thanh nghe lời kể theo thiết kế "Chi tiết kỷ niệm" → <Trình phát>: nền hồng nhạt bo tròn, nút phát tròn cam,
 * thanh tiến độ kéo được, giờ "đang nghe / tổng". Thay cho `<audio controls>` mặc định (mỗi trình duyệt một kiểu).
 */
export function AudioPlayerBar({ src, durationSec = 0, big }: AudioPlayerBarProps) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [total, setTotal] = useState(durationSec)

  useEffect(() => { setTotal(durationSec) }, [durationSec])

  const toggle = () => {
    const el = ref.current
    if (!el) return
    if (el.paused) el.play().catch(() => setPlaying(false))
    else el.pause()
  }

  const seek = (value: number) => {
    const el = ref.current
    if (!el) return
    el.currentTime = value
    setCurrent(value)
  }

  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0

  return (
    <div className={`flex items-center rounded-2xl bg-warm-50 animate-slide-up ${big ? 'gap-4 p-3' : 'gap-3 px-3 py-2.5'}`} style={{ opacity: 0 }}>
      <audio
        ref={ref}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrent(0) }}
        onTimeUpdate={e => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={e => { if (Number.isFinite(e.currentTarget.duration)) setTotal(e.currentTarget.duration) }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Tạm dừng' : 'Nghe lời kể'}
        className={`flex-shrink-0 inline-flex items-center justify-center rounded-full bg-primary text-on-primary hover:bg-primary-dark active:scale-95 transition ${big ? 'h-16 w-16' : 'h-10 w-10'} btn-3d [--lip:rgb(var(--color-primary-lip))]`}
      >
        <svg width={big ? 24 : 14} height={big ? 24 : 14} viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          {playing
            ? <><rect x="2.5" y="1.5" width="3" height="11" rx="1" /><rect x="8.5" y="1.5" width="3" height="11" rx="1" /></>
            : <path d="M3.5 1.8v10.4a.8.8 0 0 0 1.2.7l8.3-5.2a.8.8 0 0 0 0-1.4L4.7 1.1a.8.8 0 0 0-1.2.7Z" />}
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={total || 0}
        step={0.1}
        value={current}
        onChange={e => seek(Number(e.target.value))}
        disabled={!total}
        aria-label="Vị trí đang nghe"
        className="flex-1 min-w-0 h-1.5 cursor-pointer appearance-none rounded-full accent-primary"
        style={{ background: `linear-gradient(to right, rgb(var(--color-primary)) ${pct}%, rgb(var(--color-warm-200)) ${pct}%)` }}
      />
      <span className={`flex-shrink-0 tabular-nums font-semibold text-ink-soft ${big ? 'text-2xl' : 'text-xs'}`}>
        {formatDuration(current)} / {formatDuration(total)}
      </span>
    </div>
  )
}
