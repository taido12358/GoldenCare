import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { healthService, type GroupElderToday } from '../../services/healthService'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'

function Stat({ icon, label, value, warn }: { icon: 'pill' | 'droplet' | 'footprints' | 'clock'; label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-primary-light/50 px-4 py-3 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
      <span className={warn ? 'text-danger' : 'text-primary'}><Icon name={icon} size={22} /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-soft">{label}</p>
        <p className={`text-sm font-bold leading-snug ${warn ? 'text-danger' : 'text-ink'}`}>{value}</p>
      </div>
    </div>
  )
}

/**
 * "Ông bà cả họ hôm nay thế nào" (ADR-0012) — tổng hợp mọi ông bà trong dòng họ người xem được phép
 * xem, gồm CẢ nhánh của chính mình (không chỉ nhánh khác — 1 màn duy nhất, khớp ElderCarePage.tsx
 * cho nhánh mình nhưng đây là góc nhìn cả dòng họ). Ông bà nhánh khác chỉ xuất hiện nếu đã chủ động
 * bật "Cả dòng họ" ở Cài đặt (HealthSharingToggle.tsx).
 */
export default function GroupEldersTodayPage() {
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily } = useFamilyStore()
  const { user } = useAuthStore()
  const isElder = user?.role === 'elder'
  const groupId = currentFamily?.family_group_id
  const [elders, setElders] = useState<GroupElderToday[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async (gid: string) => {
    setError(false)
    try {
      const res = await healthService.getGroupEldersToday(gid)
      setElders(res.data.data.elders)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  // Cache currentFamily (persist) có thể còn từ trước khi ADR-0011 deploy, thiếu family_group_id —
  // cùng lỗi thật đã vá ở FamilyGroupPage.tsx, phát hiện lúc verify với tài khoản production thật.
  // Tự chữa: gọi lại GET /families/:id lấy field mới trước khi gọi API tổng hợp.
  const init = useCallback(async () => {
    if (!currentFamily) { setLoading(false); return }
    if (currentFamily.family_group_id) { void load(currentFamily.family_group_id); return }
    setLoading(true)
    try {
      const r = await familyService.getDetail(currentFamily.id)
      setCurrentFamily({ ...currentFamily, ...r.data.data.family })
      if (r.data.data.family.family_group_id) void load(r.data.data.family.family_group_id)
      else { setError(true); setLoading(false) }
    } catch {
      setError(true); setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFamily?.id, currentFamily?.family_group_id, load])

  useEffect(() => { void init() }, [init])

  if (loading) return <PageLoader />

  // Màn này chỉ dành cho Con cháu — dù không phải màn thanh toán, vẫn giữ tinh thần "màn Ông bà tối
  // giản, không nhiều tầng" (Rule/05-ux-ong-ba.md). Nav (FamilyGroupPage.tsx) đã ẩn liên kết, đây là
  // lớp phòng thủ thêm nếu Ông bà vào thẳng URL.
  if (isElder) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState icon={<Icon name="lock" size={36} className="text-muted" />} title="Màn này dành cho Con cháu" message="Người thân có thể xem thông tin sức khỏe của chính mình ở trang chủ." action={<Button onClick={() => navigate('/elder-home')} variant="outline">Về trang chủ</Button>} />
      </div>
    )
  }

  if (!groupId || error) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState icon={<Icon name="warning" size={36} className="text-warning" />} title="Không tải được thông tin" message="Có lỗi xảy ra, vui lòng thử lại." action={<Button onClick={() => { setLoading(true); void init() }} variant="outline">Thử lại</Button>} />
      </div>
    )
  }

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-3xl">
      <PageHeader
        icon={<Icon name="heart-pulse" size={22} />}
        title="Người thân cả họ hôm nay thế nào"
        subtitle="Gồm mọi người thân đã đồng ý chia sẻ — nhánh mình và nhánh khác cùng dòng họ"
        backTo="/family-group"
      />

      {elders.length === 0 && (
        <EmptyState
          icon={<Icon name="user-circle" size={36} className="text-primary" />}
          title="Chưa có người thân nào chia sẻ"
          message="Người thân nhánh khác cần tự bật &quot;Cả dòng họ&quot; ở Cài đặt để xuất hiện ở đây."
        />
      )}

      {elders.map((elder, i) => {
        const meds = elder.medications
        return (
          <Card key={`${elder.family_id}-${elder.person.id}`} padding="lg" className="bg-surface border border-border/60 space-y-4 animate-slide-up" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-ink truncate">{elder.person.name ?? 'Người thân'}</h2>
              <Badge color="gray">{elder.family_name}</Badge>
            </div>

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
              <Stat icon="droplet" label="Uống nước" value={`${elder.water.ml}/${elder.water.goal_ml} ml`} />
              {elder.steps && <Stat icon="footprints" label="Bước chân" value={`${elder.steps.steps.toLocaleString('vi-VN')}/${elder.steps.goal.toLocaleString('vi-VN')}`} />}
            </div>

            <Button variant="outline" className="w-full sm:w-auto" onClick={() => navigate(`/greetings/send?to=${elder.person.id}`)}>
              <Icon name="mail-heart" size={16} /> Gửi lời chúc
            </Button>
          </Card>
        )
      })}
    </div>
  )
}
