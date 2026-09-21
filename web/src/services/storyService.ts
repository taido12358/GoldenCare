import axios from 'axios'
import { memoryService } from './memoryService'
import { putToPresignedUrl } from './uploadService'
import { baseMime, extensionForMime } from '../utils/audioRecorder'
import type { RecordedStory } from '../components/VoiceRecorder'

/**
 * Lưu một bản ghi âm "Kể chuyện" vào kỷ niệm có sẵn: xin presigned URL (đuôi theo định dạng thu) → PUT file →
 * ghi metadata (kèm văn bản). Ném Error có thông điệp tiếng Việt thân thiện (hết dung lượng, mất mạng…).
 */
export async function saveStoryAudio(familyId: string, memoryId: string, story: RecordedStory): Promise<void> {
  try {
    const type = baseMime(story.mimeType)
    const pre = await memoryService.getPresignedUrl({
      family_id: familyId,
      file_name: `story${extensionForMime(story.mimeType)}`,
      file_size_bytes: story.blob.size,
      content_type: type,
    })
    await putToPresignedUrl(pre.data.data.upload_url, story.blob, type)
    await memoryService.addAudio(familyId, memoryId, {
      audio_url: pre.data.data.public_url,
      duration_sec: story.durationSec,
      file_size_bytes: story.blob.size,
      ...(story.transcript ? { transcript: story.transcript } : {}),
    })
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 413) throw new Error('Đã hết dung lượng lưu trữ của gia đình. Con cháu có thể nâng cấp gói để lưu thêm.')
    if (axios.isAxiosError(err) && err.response?.status === 429) throw new Error('Thao tác quá nhanh, ông bà thử lại sau ít phút nhé.')
    if (axios.isAxiosError(err) && err.response?.data && typeof (err.response.data as { error?: string }).error === 'string') throw new Error((err.response.data as { error: string }).error)
    throw new Error('Chưa lưu được câu chuyện. Ông bà kiểm tra mạng rồi thử lại nhé.')
  }
}
