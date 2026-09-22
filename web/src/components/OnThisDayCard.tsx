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
    <Card padding="md" className="bg-secondary-light/40 border border-secondary/20 space-y-3.5">
      <div className="flex items-center gap-2">
        <Icon name="calendar" size={20} className="text-secondary-dark" />
        <h3 className="font-display font-bold text-secondary-dark text-lg">Ngày này năm xưa</h3>
      </div>
      <div className="flex gap-3.5 overflow-x-auto pb-1 -mx-1 px-1">
        {memories.map(m => (
          <button
            key={m.id}
            onClick={() => navigate(`/memories/${m.id}`)}
            className="group flex-shrink-0 w-32 text-left"
          >
            <LazyImage
              src={m.cover_photo_url}
              wrapperClassName="w-32 h-32 rounded-3xl shadow-card"
              imgClassName="object-cover group-hover:scale-105 transition-transform duration-300"
              fallback={<div className="w-32 h-32 rounded-3xl bg-secondary-light flex items-center justify-center"><Icon name="camera" size={28} className="text-secondary" /></div>}
            >
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[11px] font-bold backdrop-blur-sm">
                {yearsAgoLabel(m.years_ago)}
              </span>
            </LazyImage>
            <p className="mt-1.5 text-xs font-bold text-ink truncate group-hover:text-primary transition-colors">{m.title}</p>
          </button>
        ))}
      </div>
    </Card>
  )
}
