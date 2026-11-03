import { useEffect, useRef, useState } from 'react'

const GIS_SRC = 'https://accounts.google.com/gsi/client'
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

// Kiểu tối thiểu cho Google Identity Services (script bên ngoài, không có gói @types).
interface GoogleAccountsId {
  initialize: (config: { client_id: string; callback: (resp: { credential: string }) => void }) => void
  renderButton: (parent: HTMLElement, options: Record<string, string>) => void
}
declare global {
  interface Window { google?: { accounts: { id: GoogleAccountsId } } }
}

let scriptPromise: Promise<void> | null = null
function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = GIS_SRC
      script.async = true
      script.defer = true
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('Không tải được Google Identity Services'))
      document.head.appendChild(script)
    })
  }
  return scriptPromise
}

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void
}

/** Nút "Đăng nhập bằng Google" — dùng Google Identity Services (ID token), không phải Gmail API. */
export function GoogleSignInButton({ onCredential }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!CLIENT_ID) { setError(true); return }
    let cancelled = false
    loadGisScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: resp => onCredential(resp.credential),
        })
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'pill',
          width: '336', text: 'continue_with', logo_alignment: 'center',
        })
      })
      .catch(() => setError(true))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!CLIENT_ID) return null // Chưa cấu hình VITE_GOOGLE_CLIENT_ID — ẩn nút thay vì hiện lỗi cho người dùng cuối.
  if (error) return <p className="text-xs text-center text-ink-faint">Không tải được đăng nhập Google. Thử lại sau.</p>

  return <div ref={containerRef} className="flex justify-center animate-fade-in" style={{ opacity: 0 }} />
}
