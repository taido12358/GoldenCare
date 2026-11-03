import { useEffect, useRef, useState } from 'react'
import { cardApi } from './api'

const GIS_SRC = 'https://accounts.google.com/gsi/client'


let loading: Promise<void> | null = null
function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = GIS_SRC; s.async = true; s.defer = true
      s.onload = () => resolve()
      s.onerror = () => { loading = null; reject(new Error('gis')) }
      document.head.appendChild(s)
    })
  }
  return loading
}

/** Nút "Tiếp tục với Google". Client ID lấy từ /auth/config nên không phụ thuộc biến build. */
export function GoogleButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const cb = useRef(onCredential)
  cb.current = onCredential
  const [state, setState] = useState<'loading' | 'ready' | 'none'>('loading')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const cfg = await cardApi.authConfig()
        const clientId = cfg.google_client_id || (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)
        if (!clientId) { if (!cancelled) setState('none'); return }
        await loadGis()
        if (cancelled || !box.current || !window.google) return
        window.google.accounts.id.initialize({ client_id: clientId, callback: r => cb.current(r.credential) })
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'vi',
          width: String(Math.min(box.current.offsetWidth || 320, 360)),
        })
        setState('ready')
      } catch {
        if (!cancelled) setState('none')
      }
    })()
    return () => { cancelled = true }
  }, [])

  if (state === 'none') return null
  return <div ref={box} className="flex min-h-[44px] justify-center animate-fade-in" style={{ opacity: 0 }} aria-busy={state === 'loading'} />
}
