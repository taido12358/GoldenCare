import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from './Card'
import { Icon } from './Icon'
import { LazyImage } from './LazyImage'
import { memoryService, OnThisDayMemory } from '../services/memoryService'

interface Props {
  familyId: string
}

function yearsAgoLabel(n: number): string {
  if (n === 1) return '1 năm trước'
  return `${n} năm trước`
}

/**
 * Thẻ "Ngày này năm xưa" — kỷ niệm cùng ngày-tháng hôm nay ở các năm trước, gợi lại
 * bất ngờ thay vì phải tự lục Timeline. Xem docs/project/ui-ux-upgrade-plan.md mục 5
 * (P0) + mục 4.2. Chỉ hiện cho Con cháu (Trang chủ/Timeline) — không gắn vào Ông bà,
 * giữ đúng Rule 05 "không thêm hero/animation rườm rà vào trang elder".
 */
export function OnThisDayCard({ familyId }: Props) {
  const navigate = useNavigate()
  const [memories, setMemories] = useState<OnThisDayMemory[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    memoryService.getOnThisDay(familyId)
      .then(r => { if (alive) setMemories(r.data.data.memories) })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [familyId])

  if (loading || memories.length === 0) return null

  return (
    <Card padding="md" className="bg-secondary-light border border-secondary space-y-3.5 !shadow-none animate-scale-in" style={{ opacity: 0 }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold text-secondary-dark">Ngày này năm xưa</h2>
        <button type="button" onClick={() => navigate('/photos')} className="text-sm font-bold text-primary-dark hover:underline">Xem tất cả kỷ niệm</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {memories.slice(0, 3).map((m, i) => (
          <button
            key={m.id}
            onClick={() => navigate(`/memories/${m.id}`)}
            className="group text-left min-w-0 animate-scale-in hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
            style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}
          >
            <LazyImage
              src={m.cover_photo_url}
              wrapperClassName="w-full aspect-[2/1] rounded-3xl"
              imgClassName="object-cover group-hover:scale-105 transition-transform duration-300"
              fallback={<div className="w-full aspect-[2/1] rounded-3xl bg-surface flex items-center justify-center"><Icon name="camera" size={28} className="text-secondary" /></div>}
            >
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[11px] font-bold backdrop-blur-sm">
                {yearsAgoLabel(m.years_ago)}
              </span>
            </LazyImage>
            <p className="mt-1.5 text-sm font-bold text-secondary-dark truncate group-hover:underline">{m.title}</p>
          </button>
        ))}
      </div>
    </Card>
  )
}
