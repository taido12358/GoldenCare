import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { LazyImage } from '../../components/LazyImage'
import { PageLoader } from '../../components/Spinner'
import { VoiceReminderCard } from '../../components/VoiceReminderCard'
import { OnThisDayCard } from '../../components/OnThisDayCard'
import { OnboardingTour, hasSeenOnboardingTour } from '../../components/OnboardingTour'
import { Icon, IconName } from '../../components/Icon'
import { Avatar } from '../../components/Avatar'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { familyService } from '../../services/familyService'
import { memoryService, Memory } from '../../services/memoryService'
import { healthService, HealthRecord, TodayMedLog } from '../../services/healthService'
import { EVENT_TYPES, PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatBytes(bytes: number) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

export default function GrandchildHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily, members, setMembers } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [sub, setSub] = useState<Subscription | null>(null)
  const [latestMemory, setLatestMemory] = useState<Memory | null>(null)
  const [loading, setLoading] = useState(true)
  const [showTour, setShowTour] = useState(() => !hasSeenOnboardingTour())
  const [elderHealth, setElderHealth] = useState<HealthRecord | null>(null)
  // Bug thật: trước đây Promise.all([...]).catch(() => {}) nuốt im lặng lỗi của CẢ 4 API — nếu 1 API lỗi
  // (mạng chập chờn/500), trang vẫn render bình thường với dữ liệu rỗng/mặc định (vd "Gia đình (0)" dù
  // gia đình có thật nhiều thành viên), không có bất kỳ dấu hiệu nào cho người dùng biết là lỗi chứ không
  // phải rỗng thật. Track lỗi RIÊNG từng widget (Promise.allSettled) để mỗi phần tự hiện lỗi + nút thử lại,
  // 3 phần còn lại vẫn render bình thường — không kéo cả trang Home thành 1 màn lỗi vì 1 API phụ.
  const [errors, setErrors] = useState({events: false, sub: false, members: false, memory: false})

  const loadEvents = useCallback((familyId: string) => {
    setErrors(e => ({...e, events: false}))
    return calendarService.getUpcomingEvents(familyId, 14)
      .then(r => setEvents(r.data.data.events))
      .catch(() => setErrors(e => ({...e, events: true})))
  }, [])
  const loadSub = useCallback((familyId: string) => {
    setErrors(e => ({...e, sub: false}))
    return subscriptionService.getCurrentSubscription(familyId)
      .then(r => setSub(r.data.data))
      .catch(() => setErrors(e => ({...e, sub: true})))
  }, [])
  const loadMembers = useCallback((familyId: string) => {
    setErrors(e => ({...e, members: false}))
    return familyService.getMembers(familyId)
      .then(r => setMembers(r.data.data.members))
      .catch(() => setErrors(e => ({...e, members: true})))
  }, [setMembers])
  const loadLatestMemory = useCallback((familyId: string) => {
    setErrors(e => ({...e, memory: false}))
    return memoryService.getMemories(familyId, 1, 1)
      .then(r => setLatestMemory(r.data.data.memories[0] ?? null))
      .catch(() => setErrors(e => ({...e, memory: true})))
  }, [])

  // Tự vệ thêm ở tầng component (không chỉ dựa vào route guard `RequireNotElder` ở App.tsx) — Ông bà
  // không bao giờ được gọi API/thấy dữ liệu thanh toán & dung lượng, kể cả nếu route guard sau này
  // bị sửa/bỏ sót ở đâu đó.
  const isElder = user?.role === 'elder'

  useEffect(() => {
    if (!currentFamily || isElder) { setLoading(false); return }
    Promise.allSettled([
      loadEvents(currentFamily.id),
      loadSub(currentFamily.id),
      loadMembers(currentFamily.id),
      loadLatestMemory(currentFamily.id),
    ]).finally(() => setLoading(false))
  }, [currentFamily, isElder, loadEvents, loadSub, loadMembers, loadLatestMemory])

  // Người thân nổi bật ở panel bên phải — chỉ số sức khỏe hôm nay của 1 thành
  // viên vai trò "elder" trong gia đình (nếu có), dùng dữ liệu thật từ
  // healthService — không suy diễn/khớp cứng theo mock, ẩn hẳn panel nếu
  // không có elder hoặc chưa có bản ghi hôm nay.
  const elderMember = members.find(m => m.role === 'elder') ?? null
  const elderUserId = elderMember?.user_id
  useEffect(() => {
    if (isElder || !elderUserId) { setElderHealth(null); return }
    // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    healthService.getRecord(today, elderUserId)
      .then(r => setElderHealth(r.data.data))
      .catch(() => setElderHealth(null))
  }, [isElder, elderUserId])

  // "Nhiệm vụ hôm nay" — nhắc thuốc chưa uống của Ông/Bà ngay trên Dashboard, theo đề xuất ưu
  // tiên cao nhất từ đánh giá tính năng (dựa trên tham khảo Figma + nhu cầu gia đình nhiều thế
  // hệ): Con cháu THẤY ngay hôm nay còn việc gì cần nhắc mà không phải vào tận màn Quản lý thuốc.
  //
  // CHỈ HIỂN THỊ, không cho tích hoàn thành hộ — server chặn đúng (403 "Chỉ có thể cập nhật lịch
  // uống thuốc của chính mình", xem PUT /health/medications/logs/:id) vì lý do chính đáng: tránh
  // người khác tích khống "đã uống" thay Ông/Bà, làm sai lệch dữ liệu tuân thủ. Bản đầu tiên có
  // nút tích hoàn thành trực tiếp ở đây — phát hiện vi phạm đúng luật này khi test thật qua UI,
  // đã bỏ nút, chỉ còn xem để nhắc bằng lời/điện thoại.
  const [todayTasks, setTodayTasks] = useState<TodayMedLog[]>([])
  useEffect(() => {
    if (isElder || !elderUserId) { setTodayTasks([]); return }
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    healthService.getMedicationsToday(elderUserId, today)
      .then(r => setTodayTasks(r.data.data.logs))
      .catch(() => setTodayTasks([]))
  }, [isElder, elderUserId])

  const pendingTasks = todayTasks.filter(t => t.status === 'pending' || t.status === 'missed')

  if (isElder) return null

  if (loading) return <PageLoader />

  const planId = (currentFamily?.subscription_plan ?? 'free') as PlanId
  const plan = PLANS[planId] ?? PLANS.free
  const storagePercent = sub ? Math.round((sub.storage_used_bytes / sub.storage_limit_bytes) * 100) : 0

  const QUICK_ACTIONS: { label: string; icon: IconName; to: string }[] = [
    { label: 'Thêm kỷ niệm', icon: 'camera', to: '/memories/create' },
    { label: 'Gửi lời chúc', icon: 'mail-heart', to: '/greetings/send' },
    { label: 'Thêm sự kiện', icon: 'calendar', to: '/calendar/add' },
    { label: 'Quản lý thuốc', icon: 'pill', to: '/health/medications' },
  ]

  return (
    <>
      <OnboardingTour open={showTour} onDone={() => setShowTour(false)} />
      <div className="page-container space-y-8">
      {/* Greeting Banner */}
      <div className="header-wood relative overflow-hidden rounded-4xl p-6 md:p-8 text-white shadow-premium animate-fade-in">
        <div className="absolute inset-0 bg-gradient-to-r from-primary-dark via-primary to-primary-mid opacity-80" />
        {/* Glow effects inside banner */}
        <div className="absolute right-0 top-0 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
        <div className="absolute left-1/3 bottom-0 w-32 h-32 bg-secondary/20 rounded-full blur-xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary-light/90 mb-1">Chào ngày mới</p>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">Xin chào, {user?.name ?? 'bạn'} 👋</h1>
            <p className="text-sm font-medium text-primary-light mt-1.5 opacity-90">
              {currentFamily?.name} • {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}
            </p>
          </div>
          <div className="flex gap-2">
            <span className="px-3.5 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold border border-white/15">
              🌟 Thành viên
            </span>
            {planId !== 'free' && (
              <span className="px-3.5 py-1.5 bg-secondary text-white text-xs font-extrabold rounded-full shadow-sm">
                👑 Premium
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Quick actions — đặt ngay dưới banner (trước audio/"Ngày này năm xưa"): theo góp ý Gemini
          UI/UX, con cháu vào app thường có mục đích rõ ràng (thêm ảnh, nhắc thuốc, tạo sự kiện),
          nên đây phải là điểm chạm đầu tiên thay vì nằm sau các thẻ nội dung thụ động. */}
      <div>
        <h2 className="section-title">Thao tác nhanh</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.to}
              onClick={() => navigate(a.to)}
              className="group bg-wood-soft hover:bg-warm-50 rounded-4xl p-5 flex flex-col items-center gap-3.5 hover-lift border border-border/80 cursor-pointer text-center relative overflow-hidden"
            >
              {/* Subtle background decoration */}
              <div className="absolute -right-3 -bottom-3 w-12 h-12 bg-warm-50 group-hover:bg-primary-light/35 rounded-full transition-colors duration-300" />

              <div className="w-14 h-14 rounded-2xl bg-primary-light text-primary group-hover:bg-primary group-hover:text-white flex items-center justify-center transition-[background-color,color,transform] duration-300 group-hover:scale-110 group-hover:-rotate-3 shadow-sm">
                <Icon name={a.icon} size={24} />
              </div>
              <span className="text-sm font-bold text-ink-soft group-hover:text-ink transition-colors">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Nhắc bằng giọng nói hôm nay */}
      {currentFamily && <VoiceReminderCard familyId={currentFamily.id} />}

      {/* Ngày này năm xưa */}
      {currentFamily && <OnThisDayCard familyId={currentFamily.id} />}

      {/* Kỷ niệm mới nhất */}
      {latestMemory && (
        <button
          onClick={() => navigate(`/memories/${latestMemory.id}`)}
          className="group w-full flex items-center gap-5 bg-wood-soft rounded-4xl border border-border/70 p-4 shadow-card hover-lift text-left"
        >
          <LazyImage
            src={latestMemory.cover_photo_url}
            wrapperClassName="w-24 h-24 rounded-3xl flex-shrink-0"
            imgClassName="object-cover group-hover:scale-105 transition-transform duration-300"
            fallback={<div className="w-24 h-24 rounded-3xl bg-primary-light flex items-center justify-center text-3xl">📸</div>}
          />
          <div className="flex-1 min-w-0">
            <p className="eyebrow mb-1">Kỷ niệm mới nhất</p>
            <p className="font-extrabold text-ink text-base md:text-lg truncate group-hover:text-primary transition-colors">{latestMemory.title}</p>
            <p className="text-xs font-semibold text-muted mt-1">{new Date(latestMemory.event_date).toLocaleDateString('vi-VN')} · {latestMemory.photo_count} ảnh</p>
          </div>
          <span className="text-primary font-bold text-sm flex-shrink-0 pr-2">Xem →</span>
        </button>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Upcoming events (Col 1-2) */}
        <div className="md:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title mb-0">Sự kiện sắp tới</h2>
            <button onClick={() => navigate('/calendar/upcoming')} className="text-sm font-bold text-primary hover:text-primary-dark transition-colors">
              Xem tất cả →
            </button>
          </div>
          
          {errors.events ? (
            <WidgetError message="Không tải được sự kiện sắp tới." onRetry={() => currentFamily && loadEvents(currentFamily.id)} />
          ) : events.length === 0 ? (
            <Card padding="lg" variant="glass" className="text-center">
              <p className="text-sm font-medium text-muted py-6">Không có sự kiện sắp tới nào</p>
            </Card>
          ) : (
            <div className="grid gap-3.5">
              {events.slice(0, 4).map(ev => {
                const et = EVENT_TYPES[ev.event_type]
                return (
                  <Card 
                    key={ev.id} 
                    padding="sm" 
                    hoverLift 
                    className="flex items-center gap-4 bg-wood-soft hover:border-primary/20 border border-border/70"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-secondary-light/60 flex items-center justify-center text-2xl flex-shrink-0">
                      {et.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-ink truncate leading-snug">{ev.title}</p>
                      <p className="text-xs font-semibold text-muted mt-0.5">{et.label}</p>
                    </div>
                    <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                      {ev.days_until === 0 ? 'Hôm nay' : `Còn ${ev.days_until} ngày`}
                    </Badge>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* Right column sidebar */}
        <div className="space-y-6">
          {/* Người thân nổi bật — chỉ số sức khỏe hôm nay của 1 thành viên elder (nếu có) */}
          {elderMember && elderHealth && (
            <Card padding="md" className="bg-wood-soft space-y-5 animate-fade-in">
              <div className="flex items-center gap-3.5">
                <Avatar src={elderMember.avatar_url} name={elderMember.name} size="lg" ring />
                <div className="min-w-0">
                  <p className="font-extrabold text-ink text-base truncate">{elderMember.name}</p>
                  <p className="text-xs font-bold text-primary mt-0.5">Ông bà</p>
                </div>
              </div>
              {(elderHealth.height_cm || elderHealth.weight_kg) && (
                <div className="flex divide-x divide-border/70 rounded-2xl bg-warm-50 py-2.5">
                  {elderHealth.height_cm != null && (
                    <div className="flex-1 text-center px-1">
                      <p className="text-sm font-extrabold text-ink">{elderHealth.height_cm}cm</p>
                      <p className="text-[11px] font-semibold text-muted">Chiều cao</p>
                    </div>
                  )}
                  {elderHealth.weight_kg != null && (
                    <div className="flex-1 text-center px-1">
                      <p className="text-sm font-extrabold text-ink">{elderHealth.weight_kg}kg</p>
                      <p className="text-[11px] font-semibold text-muted">Cân nặng</p>
                    </div>
                  )}
                </div>
              )}
              <div className="space-y-3.5">
                <p className="eyebrow">Hôm nay</p>
                <HomeStatBar icon="footprints" label="Bước chân" value={elderHealth.steps} goal={elderHealth.step_goal} unit="" />
                <HomeStatBar icon="droplet" label="Uống nước" value={elderHealth.water_intake_ml} goal={elderHealth.water_goal_ml} unit="ml" />
              </div>
            </Card>
          )}

          {/* Nhiệm vụ hôm nay — CHỈ để Con cháu biết mà nhắc bằng lời/điện thoại, không có nút tích
              hoàn thành hộ (xem ghi chú ở khai báo pendingTasks phía trên). Bấm vào để đi thẳng
              tới màn Quản lý thuốc — nơi ĐÚNG người (Ông/Bà) mới tự đánh dấu đã uống được. */}
          {pendingTasks.length > 0 && (
            <div className="space-y-4">
              <h2 className="section-title mb-0">Nhiệm vụ hôm nay</h2>
              <Card padding="md" className="bg-wood-soft space-y-2.5">
                {pendingTasks.map(task => (
                  <button
                    type="button"
                    key={task.id}
                    onClick={() => navigate(`/health/medications?user_id=${elderUserId}`)}
                    className="w-full flex items-center gap-3 bg-warm-50 hover:bg-primary-light/40 rounded-2xl p-3 text-left transition-colors"
                  >
                    <span
                      className={`w-2 h-2 flex-shrink-0 rounded-full ${task.status === 'missed' ? 'bg-danger' : 'bg-warning'}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-ink truncate">{task.medication_name}</p>
                      <p className="text-xs font-semibold text-muted">
                        {task.scheduled_time}{task.dosage ? ` · ${task.dosage}` : ''}
                        {task.status === 'missed' && ' · Đã trễ giờ — nhắc Ông/Bà giúp nhé'}
                      </p>
                    </div>
                  </button>
                ))}
              </Card>
            </div>
          )}

          {/* Members */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="section-title mb-0">Gia đình {errors.members ? '(—)' : `(${members.length})`}</h2>
              <button onClick={() => navigate('/settings/members')} className="text-sm font-bold text-primary hover:text-primary-dark transition-colors">
                Quản lý
              </button>
            </div>
            {errors.members ? (
              <WidgetError message="Không tải được danh sách thành viên." onRetry={() => currentFamily && loadMembers(currentFamily.id)} />
            ) : (
              <Card padding="md" className="bg-wood-soft">
                <div className="flex flex-wrap gap-3.5">
                  {members.map(m => (
                    <div key={m.id} className="flex flex-col items-center gap-1.5 group cursor-pointer">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-primary/10 to-primary-mid/10 text-primary group-hover:scale-105 transition-transform duration-200 border border-primary/10 flex items-center justify-center font-bold text-sm">
                        {(m.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <p className="text-xs font-bold text-ink-soft truncate max-w-[56px] text-center">{m.name || 'Thành viên'}</p>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Storage usage */}
          <div className="space-y-4">
            <h2 className="section-title mb-0">Dung lượng lưu trữ</h2>
            {errors.sub ? (
              <WidgetError message="Không tải được thông tin gói/dung lượng." onRetry={() => currentFamily && loadSub(currentFamily.id)} />
            ) : (
            <Card padding="md" className="bg-wood-soft space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-extrabold text-ink text-sm">{plan.label}</p>
                  <p className="text-xs font-semibold text-muted mt-0.5">
                    {sub ? `${formatBytes(sub.storage_used_bytes)} / ${plan.storageGb} GB` : `0 / ${plan.storageGb} GB`}
                  </p>
                </div>
                <button
                  onClick={() => navigate('/subscription')}
                  className="text-xs font-extrabold text-primary hover:text-primary-dark transition-colors px-2.5 py-1 bg-primary-light rounded-lg"
                >
                  Nâng cấp
                </button>
              </div>
              <div>
                <div className="w-full bg-warm-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 w-full origin-left rounded-full transition-transform duration-500 ${
                      storagePercent > 80 ? 'bg-danger' : storagePercent > 50 ? 'bg-warning' : 'bg-primary'
                    }`}
                    style={{ transform: `scaleX(${Math.min(storagePercent, 100) / 100})` }}
                  />
                </div>
                <p className="text-xs font-semibold text-muted mt-2 text-right">{storagePercent}% đã sử dụng</p>
              </div>
            </Card>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  )
}

// Lỗi riêng 1 widget trên dashboard — KHÔNG thay cả trang Home bằng error state vì 1 API phụ lỗi
// (3 widget còn lại vẫn dùng được bình thường), chỉ báo đúng chỗ bị lỗi + cho thử lại đúng API đó.
function WidgetError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card padding="lg" variant="glass" className="text-center space-y-3">
      <p className="text-sm font-medium text-muted">⚠️ {message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>Thử lại</Button>
    </Card>
  )
}

function HomeStatBar({ icon, label, value, goal, unit }: { icon: IconName; label: string; value: number; goal: number; unit: string }) {
  const percent = goal > 0 ? Math.min(Math.round((value / goal) * 100), 100) : 0
  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
        <Icon name={icon} size={17} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs font-bold text-ink-soft">{label}</p>
          <p className="text-xs font-semibold text-muted">{value}{unit}/{goal}{unit}</p>
        </div>
        <div className="w-full bg-warm-100 rounded-full h-2 overflow-hidden">
          <div className="h-2 w-full origin-left rounded-full bg-primary transition-transform duration-500" style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
      </div>
    </div>
  )
}
