import { useEffect, useState } from 'react'
import { authService, AuthConfig } from '../services/authService'

// Cờ tính năng công khai (GET /auth/config) — tải một lần cho cả phiên rồi dùng chung.
let cached: AuthConfig | null = null
let inflight: Promise<AuthConfig | null> | null = null

function load(): Promise<AuthConfig | null> {
  if (cached) return Promise.resolve(cached)
  inflight ??= authService.getConfig()
    .then(r => { cached = r.data.data; return cached })
    .catch(() => null)
    .finally(() => { inflight = null })
  return inflight
}

/** Cờ tính năng của môi trường; null khi chưa tải xong hoặc lỗi mạng (coi như tắt). */
export function useAppConfig(): AuthConfig | null {
  const [cfg, setCfg] = useState<AuthConfig | null>(cached)
  useEffect(() => {
    let alive = true
    if (!cached) void load().then(c => { if (alive && c) setCfg(c) })
    return () => { alive = false }
  }, [])
  return cfg
}
