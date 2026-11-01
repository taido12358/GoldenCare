/**
 * Loại file được phép upload (presigned PUT). Chỉ đuôi file thật sự cần — không nhận .svg/.html (stored XSS khi
 * phục vụ lại qua express.static). Ghi âm "Kể chuyện" (ADR-0010): webm/opus (Chrome/Android/Firefox), m4a/mp4 (Safari/iPhone), ogg.
 */
export const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif'])
export const AUDIO_EXTENSIONS = new Set(['.webm', '.m4a', '.ogg'])

export const IMAGE_CONTENT_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
export const AUDIO_CONTENT_TYPES = ['audio/webm', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/ogg']

export type UploadKind = 'image' | 'audio'

export function kindOfExtension(ext: string): UploadKind | null {
  const e = ext.toLowerCase()
  if (IMAGE_EXTENSIONS.has(e)) return 'image'
  if (AUDIO_EXTENSIONS.has(e)) return 'audio'
  return null
}

/** Bỏ tham số của Content-Type ("audio/webm;codecs=opus" → "audio/webm"), chữ thường. */
export function baseContentType(header: string | undefined): string {
  return (header || '').split(';')[0].trim().toLowerCase()
}

/** Content-Type có hợp với loại file (theo đuôi) không — ảnh chỉ nhận image/*, ghi âm chỉ nhận audio/* đã liệt kê. */
export function contentTypeMatchesKind(contentType: string, kind: UploadKind): boolean {
  return (kind === 'image' ? IMAGE_CONTENT_TYPES : AUDIO_CONTENT_TYPES).includes(contentType)
}

export const MAX_AUDIO_SECONDS = 10 * 60
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
