import { useEffect } from 'react'
import { EnvelopeScene, SceneCard } from './scene/EnvelopeScene'
import { getTemplate, templateVars } from './templates'

/** Xem thử đúng như người nhận sẽ thấy (toàn màn hình, chạm phong thư để mở). */
export function PreviewOverlay({ card, onClose }: { card: SceneCard; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto animate-fade-in" role="dialog" aria-modal="true" aria-label="Xem thử thiệp" style={{ opacity: 0 }}>
      <div className="gm-scene" style={templateVars(getTemplate(card.template)) as React.CSSProperties}>
        <div className="relative z-10 mx-auto flex max-w-md items-center justify-between px-4 pt-5">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-white/70">Xem thử — người nhận sẽ thấy như thế này</p>
          <button
            type="button" onClick={onClose}
            className="rounded-full border border-white/40 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"
          >Đóng</button>
        </div>
        <div className="relative z-10 pb-16 pt-2">
          <EnvelopeScene card={card} />
        </div>
      </div>
    </div>
  )
}
