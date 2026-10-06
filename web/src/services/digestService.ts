import api from './api'

export interface DigestElderWeek {
  alias: string
  name: string
  meds: { taken: number; missed: number; skipped: number; pct: number | null }
  checkins: { healthy: number; tired: number; call_me: number; total: number }
  active_days: number
}
export interface DigestStats {
  week_start: string
  week_end: string
  elders: DigestElderWeek[]
  memories_added: number
  greetings_sent: number
  upcoming: Array<{ title: string; date: string }>
}
export interface WeeklyDigest {
  id: string
  week_start: string
  stats: DigestStats
  text: string
  /** 'ai' = AI diễn đạt (đã kiểm tra số liệu); 'template' = văn bản mẫu không AI. */
  source: 'ai' | 'template'
  created_at: string
}

export const digestService = {
  list: (fid: string, limit = 8) =>
    api.get<{ success: boolean; data: { digests: WeeklyDigest[] } }>(`/families/${fid}/digests`, { params: { limit } }),
  getSettings: () =>
    api.get<{ success: boolean; data: { digest_opt_in: boolean } }>('/digest/settings'),
  setOptIn: (digest_opt_in: boolean) =>
    api.put<{ success: boolean; data: { digest_opt_in: boolean } }>('/digest/settings', { digest_opt_in }),
}
