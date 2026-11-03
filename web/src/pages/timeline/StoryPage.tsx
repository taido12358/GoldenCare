import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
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
        const res = await memoryService.createMemory(currentFamily.id, { title: `Câu chuyện của ${user?.name?.trim() || 'người thân'} ngày ${day}`, event_date: localDate() })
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

  // Thiết kế `05 · Timeline & Kỷ niệm` → "Câu chuyện". Ông bà: một cột, chữ ≥ 24px, không banner (ràng buộc ii).
  if (isElder) {
    return (
      <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8 md:py-11 space-y-6">
        <h1 className="font-display text-[34px] md:text-[40px] font-extrabold text-ink leading-tight">Kể chuyện cho con cháu nghe</h1>
        <p className="text-2xl text-ink-soft leading-relaxed">
          Bác cứ kể tự nhiên — về ngày xưa, về quê nhà, về một món ăn ngon, hay một kỷ niệm bác nhớ nhất. Con cháu sẽ nghe lại và giữ làm kỷ niệm.
        </p>
        <VoiceRecorder onSave={onSave} saving={saving} large />
      </div>
    )
  }

  const ideas = ['Ngày xưa ông bà gặp nhau thế nào?', 'Món ăn ngày Tết của quê nhà', 'Chuyện về ngôi nhà cũ', 'Một người bạn thân thời trẻ']

  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white animate-fade-in">
        <p className="text-sm font-bold uppercase tracking-[0.1em]">Kể chuyện</p>
        <h1 className="mt-1 font-display text-[28px] md:text-[36px] font-extrabold leading-tight animate-slide-down" style={{ animationDelay: '60ms', opacity: 0 }}>Giữ lại giọng của ông bà</h1>
        <p className="mt-1 text-base text-white/90">Ghi âm một câu chuyện, ứng dụng tự chuyển thành chữ để con cháu đọc lại sau này.</p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <section aria-label="Ghi âm" className="bg-surface border border-border rounded-3xl p-5 md:p-6 animate-scale-in" style={{ animationDelay: '100ms', opacity: 0 }}>
          <VoiceRecorder onSave={onSave} saving={saving} large={false} />
        </section>
        <div className="space-y-5">
          <section className="bg-surface border border-border rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-ink">Gợi ý để kể</h2>
            <ul className="space-y-2 text-sm text-ink-soft">
              {ideas.map((t, i) => (
                <li key={t} className="flex items-start gap-2 animate-slide-right" style={{ animationDelay: `${i * 45}ms`, opacity: 0 }}><Icon name="chat-circle" size={18} className="text-primary-dark flex-shrink-0 mt-0.5" /> {t}</li>
              ))}
            </ul>
          </section>
          <section className="bg-primary-light rounded-3xl p-5 space-y-2 animate-slide-up" style={{ animationDelay: '200ms', opacity: 0 }}>
            <h2 className="font-display text-lg font-extrabold text-ink">Sau khi lưu</h2>
            <p className="text-sm text-ink">Câu chuyện thành một kỷ niệm mới của gia đình. Chữ do máy nhận dạng có thể sai — bạn sửa lại được trong trang kỷ niệm.</p>
            <button type="button" onClick={() => navigate('/photos')} className="text-sm font-bold text-primary-dark hover:underline hover:-translate-y-0.5 transition-all duration-200 inline-block">Xem các kỷ niệm đã có</button>
          </section>
        </div>
      </div>
    </div>
  )
}
