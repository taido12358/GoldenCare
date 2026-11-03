import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from './Avatar'
import { familyService, EngagementMember } from '../services/familyService'

interface Props {
  familyId: string
}

function statusText(m: EngagementMember): string {
  const parts: string[] = []
  if (m.days_since_active === null) parts.push('chưa từng mở app')
  else if (m.days_since_active > 14) parts.push(`${m.days_since_active} ngày chưa mở app`)
  if (m.days_since_greeting === null) parts.push('chưa gửi lời chúc nào')
  else if (m.days_since_greeting > 30) parts.push(`${m.days_since_greeting} ngày chưa gửi lời chúc`)
  return parts.join(' · ') || 'Lâu rồi chưa thấy hoạt động'
}

/**
 * Thẻ "Nhắc gắn kết" — chỉ admin gia đình thấy, nhắc nhẹ (không phán xét) những
 * thành viên lâu chưa mở app/gửi lời chúc. Tự ẩn nếu không ai cần nhắc. Xem
 * docs/project/ui-ux-upgrade-plan.md mục 6 Giai đoạn D, mục 13.
 */
export function EngagementInsightCard({ familyId }: Props) {
  const [members, setMembers] = useState<EngagementMember[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    familyService.getEngagementInsight(familyId)
      .then(r => { if (alive) setMembers(r.data.data.members.filter(m => m.needs_attention)) })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [familyId])

  if (loading || members.length === 0) return null

  // Thiết kế "Nhắc gắn kết gia đình" (Trang chủ Con cháu): thẻ xanh nhạt, mỗi người một nút "Gửi lời chúc".
  return (
    <section className="bg-sage-light border border-sage rounded-3xl p-5 md:p-6 space-y-3 animate-slide-up" style={{ opacity: 0 }}>
      <h2 className="font-display text-lg font-extrabold text-sage-dark">Nhắc gắn kết gia đình</h2>
      <p className="text-sm text-sage-dark">Lâu rồi chưa thấy các thành viên này ghé thăm hoặc gửi lời chúc. Chỉ quản trị gia đình nhìn thấy mục này.</p>
      <ul className="space-y-3">
        {members.map((m, i) => (
          <li key={m.user_id} className="flex items-center gap-3 animate-slide-right" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
            <Avatar src={m.avatar_url} name={m.name} size="md" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-ink truncate">{m.name ?? 'Thành viên'}</p>
              <p className="text-xs text-ink-soft truncate">{statusText(m)}</p>
            </div>
            <Link to={`/greetings/send?to=${m.user_id}`} className="flex-shrink-0 px-4 py-2 rounded-full border-2 border-primary bg-surface text-xs font-bold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
              Gửi lời chúc
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
