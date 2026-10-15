import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { familyService, type FamilyMember } from '../../services/familyService'
import { healthService, type TodayData } from '../../services/healthService'
import { greetingService, type MutualGreeting } from '../../services/greetingService'
import { memoryService, type Memory } from '../../services/memoryService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'

const ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  admin: { label: 'Quản trị', color: 'blue' },
  member: { label: 'Thành viên', color: 'green' },
  elder: { label: 'Người thân lớn tuổi', color: 'yellow' },
}

function Stat({ icon, label, value, warn }: { icon: 'pill' | 'droplet' | 'footprints' | 'clock'; label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-primary-light/50 px-4 py-3">
      <span className={warn ? 'text-danger' : 'text-primary'}><Icon name={icon} size={22} /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-soft">{label}</p>
        <p className={`text-sm font-bold leading-snug ${warn ? 'text-danger' : 'text-ink'}`}>{value}</p>
      </div>
    </div>
  )
}

/**
 * Hồ sơ thành viên — điểm giao giữa các tính năng vốn tách rời (Sức khỏe/Lời chúc/Kỷ niệm) cho
 * ĐÚNG 1 người, thay vì mỗi tính năng tự đứng riêng. Theo góp ý ChatGPT khi tham khảo hướng nâng cấp
 * tổng thể web (2026-09-23): thiếu "điểm liên kết" theo từng người là lý do chính khiến sản phẩm
 * cảm giác rời rạc dù từng tính năng hoạt động ổn — xem docs/project/ui-ux-upgrade-plan.md.
 * Chỉ xem được thành viên CÙNG nhánh đang xem (đúng giới hạn đã chốt ở ADR-0014 — không mở cross-nhánh).
 * Không cần endpoint "get 1 thành viên" riêng — tái dùng GET /families/:fid/members đã có (danh sách
 * 1 nhánh luôn nhỏ, không tốn kém hơn so với query riêng).
 */
export default function MemberProfilePage() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const me = useAuthStore(s => s.user)
  const isSelf = userId === me?.id

  const [member, setMember] = useState<FamilyMember | null>(null)
  const [today, setToday] = useState<TodayData | null>(null)
  const [healthSharingOff, setHealthSharingOff] = useState(false)
  const [greetings, setGreetings] = useState<MutualGreeting[]>([])
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  const load = useCallback(async () => {
    if (!currentFamily || !userId) { setLoading(false); return }
    setNotFound(false)
    try {
      const membersRes = await familyService.getMembers(currentFamily.id)
      const found = membersRes.data.data.members.find(m => m.user_id === userId)
      if (!found) { setNotFound(true); setLoading(false); return }
      setMember(found)

      const tasks: Promise<void>[] = [
        healthService.getToday(currentFamily.id, userId).then(r => setToday(r.data.data)).catch(err => {
          const off = axios.isAxiosError(err) && err.response?.status === 403 && (err.response.data as { code?: string } | undefined)?.code === 'HEALTH_SHARING_OFF'
          setHealthSharingOff(off)
        }),
        memoryService.getMemoriesByUploader(currentFamily.id, userId).then(r => setMemories(r.data.data.memories)).catch(() => {}),
      ]
      if (!isSelf) {
        tasks.push(greetingService.getMutualGreetings(currentFamily.id, userId).then(r => setGreetings(r.data.data.greetings)).catch(() => {}))
      }
      await Promise.all(tasks)
    } catch {
      setNotFound(true)
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFamily, userId, isSelf])

  useEffect(() => { void load() }, [load])

  if (loading) return <PageLoader />

  if (notFound || !member) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState icon={<Icon name="warning" size={36} className="text-warning" />} title="Không tìm thấy thành viên" message="Người này có thể đã rời khỏi gia đình." action={<Button onClick={() => navigate('/family-group')} variant="outline">Về trang Dòng họ</Button>} />
      </div>
    )
  }

  const meds = today?.medications
  const phone = member.contact_phone

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-3xl">
      <PageHeader
        icon={<Icon name="user" size={22} />}
        title={member.name}
        subtitle={isSelf ? 'Hồ sơ của bạn' : 'Hồ sơ thành viên'}
        backTo="/family-group"
      />

      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar src={member.avatar_url} name={member.name} size="lg" className="ring-2 ring-primary/10" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-ink truncate">{member.name}</h2>
              {isSelf && <span className="text-xs font-bold text-muted">(bạn)</span>}
            </div>
            <Badge color={ROLE_LABELS[member.role]?.color ?? 'gray'}>{ROLE_LABELS[member.role]?.label ?? member.role}</Badge>
          </div>
        </div>

        {!isSelf && (
          <div className="flex flex-col sm:flex-row gap-2.5">
            {phone ? (
              <a href={`tel:${phone}`} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-[16px] bg-primary text-white hover:bg-primary-dark shadow-md flex-1">
                <Icon name="phone" size={16} /> Gọi {member.name}
              </a>
            ) : null}
            <Button variant="outline" className="flex-1" onClick={() => navigate(`/greetings/send?to=${member.user_id}`)}>
              <Icon name="mail-heart" size={16} /> Gửi lời chúc
            </Button>
          </div>
        )}
      </Card>

      {/* Sức khỏe hôm nay — tái dùng đúng dữ liệu/quyền của GET /families/:fid/members/:uid/today,
          không tự suy diễn quyền riêng ở đây (tránh lệch với ElderCarePage/GroupEldersTodayPage). */}
      <Card padding="lg" className="space-y-4">
        <h3 className="text-base font-extrabold text-ink flex items-center gap-2"><Icon name="heart-pulse" size={18} /> Sức khỏe hôm nay</h3>
        {healthSharingOff ? (
          <p className="text-sm font-medium text-ink-soft">{member.name} đã tắt chia sẻ thông tin sức khỏe với gia đình.</p>
        ) : today && meds ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Stat
              icon="pill" label="Thuốc hôm nay"
              value={meds.total === 0 ? 'Chưa có lịch thuốc' : `${meds.taken}/${meds.total} liều đã uống${meds.missed > 0 ? ` · bỏ lỡ ${meds.missed}` : ''}`}
              warn={meds.missed > 0}
            />
            <Stat
              icon="clock" label="Liều kế tiếp"
              // Bug thật: trước đây không có liều nào "đang chờ" (next=null) luôn hiện "Đã uống đủ" —
              // kể cả khi có liều đã bị đánh dấu "bỏ lỡ" (missed), sai hoàn toàn ý nghĩa nhãn này.
              value={meds.next ? `${meds.next.scheduled_time} · ${meds.next.medication_name}${meds.next.is_overdue ? ' (quá giờ)' : ''}` : (meds.missed > 0 ? 'Có liều bị bỏ lỡ' : (meds.total > 0 ? 'Đã uống đủ' : '—'))}
              warn={!!meds.next?.is_overdue || (!meds.next && meds.missed > 0)}
            />
            <Stat icon="droplet" label="Uống nước" value={`${today.water.ml}/${today.water.goal_ml} ml`} />
            {today.steps && <Stat icon="footprints" label="Bước chân" value={`${today.steps.steps.toLocaleString('vi-VN')}/${today.steps.goal.toLocaleString('vi-VN')}`} />}
          </div>
        ) : (
          <p className="text-sm font-medium text-ink-soft">Chưa có dữ liệu sức khỏe hôm nay.</p>
        )}
      </Card>

      {/* Lời chúc qua lại — chỉ khi xem hồ sơ người khác (không có ý nghĩa với chính mình). */}
      {!isSelf && (
        <Card padding="lg" className="space-y-3">
          <h3 className="text-base font-extrabold text-ink flex items-center gap-2"><Icon name="mail-heart" size={18} /> Lời chúc qua lại</h3>
          {greetings.length === 0 ? (
            <p className="text-sm font-medium text-ink-soft">Chưa có lời chúc nào giữa 2 người.</p>
          ) : (
            <div className="space-y-2.5">
              {greetings.slice(0, 5).map(g => (
                <div key={g.id} className="flex items-start gap-3 rounded-2xl bg-warm-50 px-4 py-3">
                  <Avatar src={g.sender.avatar_url} name={g.sender.name} size="sm" className="flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-muted mb-1">
                      <span className="text-ink">{g.sender_id === member.user_id ? member.name : 'Bạn'}</span> gửi
                      {g.occasion && <span className="ml-1 text-primary">· {g.occasion}</span>}
                      <span className="ml-1.5">{new Date(g.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                    </p>
                    <p className="text-sm font-medium text-ink-soft line-clamp-2">{g.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Kỷ niệm do người này đăng — không phải "kỷ niệm có mặt người này" (chưa có gắn thẻ theo
          người trong ảnh, ngoài phạm vi bản này) — ghi rõ nhãn để không gây hiểu nhầm. */}
      <Card padding="lg" className="space-y-3">
        <h3 className="text-base font-extrabold text-ink flex items-center gap-2"><Icon name="calendar-heart" size={18} /> Kỷ niệm đã đăng</h3>
        {memories.length === 0 ? (
          <p className="text-sm font-medium text-ink-soft">{member.name} chưa đăng kỷ niệm nào.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {memories.map(m => (
              <button key={m.id} onClick={() => navigate(`/memories/${m.id}`)} className="text-left rounded-2xl overflow-hidden bg-warm-50 hover-lift">
                <div className="aspect-square bg-warm-100 flex items-center justify-center overflow-hidden">
                  {m.cover_photo_url ? <img src={m.cover_photo_url} alt="" className="w-full h-full object-cover" /> : <Icon name="camera" size={24} />}
                </div>
                <p className="text-xs font-semibold text-ink-soft px-2.5 py-2 truncate">{m.title}</p>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
