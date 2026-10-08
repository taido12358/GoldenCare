import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { VoiceRecorder, type RecordedStory } from '../../components/VoiceRecorder'
import { memoryService } from '../../services/memoryService'
import { saveStoryAudio } from '../../services/storyService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

const localDate = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * "Kể chuyện" — một việc, một trang (Rule/05): ông bà bấm kể → dừng → lưu; hệ thống tự tạo kỷ niệm
 * "Câu chuyện của [tên] ngày …" rồi gắn bản ghi âm vào. Ai trong gia đình cũng dùng được (con cháu có thể ghi âm hộ ông bà).
 */
export default function StoryPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [saving, setSaving] = useState(false)
  // Nếu tạo kỷ niệm xong mà tải âm thanh lỗi, lần "Lưu" kế tiếp dùng lại kỷ niệm đó (không tạo trùng)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const isElder = user?.role === 'elder'

  const onSave = async (story: RecordedStory) => {
    if (!currentFamily || saving) return
    setSaving(true)
    try {
      let mid = createdId
      if (!mid) {
        const day = new Date().toLocaleDateString('vi-VN')
        const res = await memoryService.createMemory(currentFamily.id, { title: `Câu chuyện của ${user?.name?.trim() || 'ông bà'} ngày ${day}`, event_date: localDate() })
        mid = res.data.data.memory.id
        setCreatedId(mid)
      }
      await saveStoryAudio(currentFamily.id, mid, story)
      toast.success('Đã lưu câu chuyện. Cả nhà sẽ nghe lại được.')
      navigate(`/memories/${mid}`, { replace: true })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : getFriendlyErrorMessage(err, 'Chưa lưu được câu chuyện, vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`${isElder ? 'max-w-2xl' : 'page-container max-w-2xl'} mx-auto px-5 py-8 space-y-6 animate-fade-in`}>
      <PageHeader
        icon={<Icon name="microphone" size={22} />}
        title="Kể chuyện"
        subtitle={isElder ? 'Ông bà cứ kể tự nhiên, con cháu sẽ nghe lại và giữ làm kỷ niệm' : 'Ghi âm lời kể của ông bà để cả nhà cùng giữ gìn'}
        backTo={isElder ? '/elder-home' : '/memories'}
      />
      {isElder && (
        <p className="text-xl text-ink-soft leading-relaxed">
          Ông bà có thể kể về ngày xưa, về quê nhà, về một món ăn ngon, hay một kỷ niệm ông bà nhớ nhất.
        </p>
      )}
      <VoiceRecorder onSave={onSave} saving={saving} large={isElder} />
    </div>
  )
}
