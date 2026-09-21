import { createHash, randomBytes } from 'crypto'
import { v4 as uuid } from 'uuid'
import { query } from '../config/db'

// Link đăng nhập cho ông bà: 32 byte ngẫu nhiên (CSPRNG), dùng MỘT lần, hết hạn sau PAIR_TTL_HOURS.
// DB chỉ lưu SHA-256 của token — lộ bảng pairing_tokens (backup, SQL injection…) không làm lộ link dùng được.
export const PAIR_TTL_HOURS = 24
/** Phiên của ông bà sống lâu (máy riêng của ông bà, không muốn bắt đăng nhập lại) — con cháu có thể thu hồi. */
export const PAIRED_SESSION_DAYS = 365

export function hashPairToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Link ghép ông bà. Token nằm ở URL fragment (#t=…) để KHÔNG lọt vào log nginx hay header Referer. */
export function buildPairUrl(token: string): string {
  const base = (process.env.WEB_BASE_URL || 'http://localhost:5175').replace(/\/+$/, '')
  return `${base}/pair#t=${token}`
}

/** Thu hồi mọi link chưa dùng của ông bà rồi cấp link mới. Token gốc chỉ trả về đúng lần này. */
export async function issuePairing(params: { familyId: string; elderUserId: string; createdBy: string }): Promise<{ url: string; expires_at: string }> {
  await query('DELETE FROM pairing_tokens WHERE elder_user_id=? AND used_at IS NULL', [params.elderUserId])
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + PAIR_TTL_HOURS * 3600_000)
  await query(
    'INSERT INTO pairing_tokens (id, family_id, elder_user_id, created_by, token_hash, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    [uuid(), params.familyId, params.elderUserId, params.createdBy, hashPairToken(token), expires],
  )
  return { url: buildPairUrl(token), expires_at: expires.toISOString() }
}
