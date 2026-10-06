/**
 * Hàng đợi nhận dạng giọng nói chạy nền trong tiến trình (đồng thời 1 — tiết kiệm RAM/chi phí, tránh dồn ứng).
 * Trạng thái bền nằm trong DB (memory_audio.transcript_status); hàng đợi chỉ ở RAM nên khi khởi động lại các
 * dòng 'pending' được đánh dấu 'failed' (recoverPendingTranscriptions) để người dùng bấm thử lại.
 *
 * Quy tắc ghi đè: chữ 'manual' không bao giờ bị AI ghi đè; chữ khác chỉ bị thay khi `force` (người dùng yêu cầu).
 */
import fs from 'fs'
import { query, queryOne } from '../../config/db'
import { AUDIO_EXTENSIONS } from '../../config/uploadTypes'
import { localUploadFromUrl } from '../../utils/uploadedFile'
import { logger } from '../../utils/logger'
import { OpenRouterError } from './openrouter'
import { estimateSttUsd, sttModel, transcribeLocalFile } from './transcribe'
import { recordAiUsage } from './usage'

export interface TranscriptionJob { audioId: string; familyId: string; userId: string; force: boolean }

const queue: TranscriptionJob[] = []
let running = false
let idleWaiters: Array<() => void> = []

export function enqueueTranscription(job: TranscriptionJob): void {
  queue.push(job)
  void pump()
}

/** Chờ hàng đợi rỗng (dùng trong test). */
export function drainTranscriptionQueue(): Promise<void> {
  if (!running && queue.length === 0) return Promise.resolve()
  return new Promise(resolve => idleWaiters.push(resolve))
}

async function pump(): Promise<void> {
  if (running) return
  running = true
  try {
    while (queue.length > 0) {
      const job = queue.shift() as TranscriptionJob
      try { await runJob(job) } catch (e) { logger.error('[AI STT] job lỗi không mong đợi', (e as Error).message) }
    }
  } finally {
    running = false
    const waiters = idleWaiters
    idleWaiters = []
    waiters.forEach(w => w())
  }
}

function friendlyError(e: unknown): string {
  if (e instanceof OpenRouterError) {
    if (e.status === 429) return 'Dịch vụ AI đang bận, hãy thử lại sau ít phút.'
    if (e.message.includes('thời gian chờ')) return 'Xử lý quá lâu, hãy thử lại.'
    if (e.message.includes('Không nhận dạng')) return 'Không nhận dạng được giọng nói trong bản ghi này.'
  }
  return 'Chưa tạo được văn bản, hãy thử lại sau.'
}

async function markFailed(audioId: string, message: string): Promise<void> {
  await query("UPDATE memory_audio SET transcript_status='failed', transcript_error=? WHERE id=? AND transcript_status='pending'", [message, audioId])
}

async function runJob(job: TranscriptionJob): Promise<void> {
  const row = await queryOne<{ audio_url: string; duration_sec: number }>(
    'SELECT audio_url, duration_sec FROM memory_audio WHERE id=? AND family_id=?', [job.audioId, job.familyId])
  if (!row) return
  const file = localUploadFromUrl(row.audio_url)
  if (!file || !AUDIO_EXTENSIONS.has(file.ext) || !fs.existsSync(file.fullPath)) {
    await markFailed(job.audioId, 'Không tìm thấy file âm thanh.')
    return
  }
  const units = Number(row.duration_sec) || 0
  try {
    const r = await transcribeLocalFile(file)
    const res = await query(
      `UPDATE memory_audio SET transcript=?, transcript_source='ai', transcript_status='done', transcript_model=?, transcript_error=NULL
       WHERE id=? AND family_id=? AND transcript_source <> 'manual' AND (? = 1 OR transcript IS NULL OR transcript = '')`,
      [r.text, r.model, job.audioId, job.familyId, job.force ? 1 : 0],
    ) as unknown as { affectedRows: number }
    if (!res.affectedRows) {
      // Trong lúc chờ, người dùng đã tự nhập/sửa chữ → giữ nguyên chữ của họ.
      await query("UPDATE memory_audio SET transcript_status='none' WHERE id=? AND transcript_status='pending'", [job.audioId])
    }
    await recordAiUsage({ familyId: job.familyId, userId: job.userId, feature: 'stt', model: r.model, status: 'ok', units: r.seconds ?? units, costUsd: r.costUsd, estimateUsd: estimateSttUsd(r.seconds ?? units) })
  } catch (e) {
    logger.warn('[AI STT] thất bại', (e as Error).message)
    await markFailed(job.audioId, friendlyError(e))
    await recordAiUsage({ familyId: job.familyId, userId: job.userId, feature: 'stt', model: sttModel(), status: 'error', units, costUsd: 0 })
  }
}

/** Gọi 1 lần khi khởi động: hàng đợi RAM đã mất → các dòng 'pending' chuyển 'failed' để thử lại. */
export async function recoverPendingTranscriptions(): Promise<void> {
  try {
    await query("UPDATE memory_audio SET transcript_status='failed', transcript_error='Bị gián đoạn, hãy thử lại.' WHERE transcript_status='pending'")
  } catch (e) {
    logger.warn('[AI STT] không khôi phục được trạng thái pending', (e as Error).message)
  }
}
